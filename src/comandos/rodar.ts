import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import type { Pedido } from "../agente/pedido.ts";
import { lerPastaDeComprovantes } from "../tratamento/leitores/comprovantes.ts";
import { lerCadastro } from "../tratamento/leitores/cadastro.ts";
import { lerPastaDePedidos } from "../tratamento/leitores/pedidos.ts";
import { escreverCsv, lerCsv } from "../tratamento/arquivos/csv.ts";
import { provedoresDoAmbiente } from "../agente/ia/provedor.ts";
import { DEPENDENCIAS_REAIS } from "../agente/ia/cliente.ts";
import { AgenteDeIa, CacheEmPasta, COLUNAS_DO_REGISTRO, linhaDoRegistroEmTexto, type Degrau } from "../agente/ia/agente-ia.ts";
import { agruparPagamentos, indexarPagamentos } from "../agente/busca.ts";
import { extrairPedido } from "../agente/extracao.ts";
import { decidir } from "../agente/decisao.ts";
import { camposDaResposta, combinarExtracao, escolherResposta, precisaDeIa } from "../agente/ia.ts";
import { COLUNAS_PREDICAO, linhaDePredicao } from "../agente/predicao.ts";
import { JANELA_DE_ANOS, pastaDaBase } from "./configuracao.ts";

/**
 * Roda o lote: lê a base, decide cada pedido e grava os resultados. Sem regra de negócio aqui:
 * só liga leitores, domínio, IA e gravação.
 *
 *   npm run rodar                         todos os pedidos, com IA
 *   npm run rodar -- --sem-ia             só regras e texto-modelo (sem chamada de modelo)
 *   npm run rodar -- --ids PED-1,PED-2 --rotulo teste   rodada pequena, gravada em resultados/testes/teste/
 *   npm run rodar -- ... --forcar-falha deepseek         teste da cascata: o DeepSeek conta como fora do ar
 */
const { values: opcoes } = parseArgs({
  options: {
    "sem-ia": { type: "boolean", default: false },
    ids: { type: "string" },
    rotulo: { type: "string", default: "amostra" },
    "teto-usd": { type: "string", default: "2" },
    "forcar-falha": { type: "string" },
    concorrencia: { type: "string", default: "8" },
  },
});

const inicio = performance.now();
const base = pastaDaBase();
const cadastro = lerCadastro(readFileSync(join(base, "centros_de_custo.xlsx")));
const { comprovantes, defeitos } = lerPastaDeComprovantes(join(base, "comprovantes"), JANELA_DE_ANOS);
const indice = indexarPagamentos(agruparPagamentos(comprovantes));
const todos = lerPastaDePedidos(join(base, "pedidos"));
const idsDoTreino = new Set(lerCsv(readFileSync(join(base, "treino", "respostas_treino.csv"), "utf8")).map((l) => l["id_pedido"] ?? ""));
const idsPedidos = opcoes.ids ? new Set(opcoes.ids.split(",").map((s) => s.trim()).filter(Boolean)) : null;
const pedidos = idsPedidos ? todos.filter((p) => idsPedidos.has(p.id)) : todos;

const agente = opcoes["sem-ia"] ? null : criarAgente();

const degraus = new Map<string, number>();
const contar = (chave: string): void => void degraus.set(chave, (degraus.get(chave) ?? 0) + 1);
let feitos = 0;

const linhas = await emParalelo(pedidos, Number(opcoes.concorrencia), async (pedido: Pedido) => {
  let extraido = extrairPedido(pedido.texto, pedido.data, cadastro.fornecedores);
  if (precisaDeIa(extraido)) {
    if (agente) {
      const { extracao, degrau } = await agente.extrair(pedido.id, pedido.texto);
      contar(`extração: ${degrau}`);
      if (extracao) extraido = combinarExtracao(extraido, extracao, pedido.data, cadastro.fornecedores);
    } else contar("extração: sem IA (escala)");
  }
  const decisao = decidir(pedido, extraido, cadastro, indice);
  let degrauDoRascunho: Degrau = "texto-modelo";
  let rascunho: string | null = null;
  if (agente) ({ texto: rascunho, degrau: degrauDoRascunho } = await agente.redigir(pedido.id, camposDaResposta(decisao)));
  contar(`rascunho: ${degrauDoRascunho}`);
  if (++feitos % 500 === 0) console.log(`  ${feitos} de ${pedidos.length} pedidos`);
  return { pedido, decisao, linha: linhaDePredicao(pedido, decisao, escolherResposta(rascunho, decisao)) };
});

// Gravação na ordem da lista de pedidos, que o leitor entrega ordenada por id, e não na ordem em
// que as chamadas terminam: emParalelo guarda cada resultado na posição do seu pedido.
const pasta = idsPedidos ? join("resultados", "testes", opcoes.rotulo) : "resultados";
mkdirSync(pasta, { recursive: true });
const gravar = (nome: string, selecionadas: typeof linhas): void =>
  writeFileSync(join(pasta, nome), escreverCsv(COLUNAS_PREDICAO, selecionadas.map((r) => r.linha)), "utf8");
if (idsPedidos) gravar("predicoes.csv", linhas);
else {
  gravar("predicoes.csv", linhas.filter((r) => !idsDoTreino.has(r.pedido.id))); // os 7.800 avaliados
  gravar("predicoes-treino.csv", linhas.filter((r) => idsDoTreino.has(r.pedido.id))); // os 200, para medir (D14)
}
if (agente) writeFileSync(join(pasta, "registro-ia.csv"), escreverCsv(COLUNAS_DO_REGISTRO, agente.registro.map(linhaDoRegistroEmTexto)), "utf8");

const porAcao = new Map<string, number>();
for (const r of linhas) porAcao.set(r.decisao.acao, (porAcao.get(r.decisao.acao) ?? 0) + 1);
console.log(`Comprovantes lidos: ${comprovantes.length} (${defeitos.length} defeitos). Pedidos processados: ${pedidos.length}.`);
console.log(`Ações: ${[...porAcao].map(([a, n]) => `${a} ${n}`).join(", ")}.`);
console.log(`Degraus: ${[...degraus].sort().map(([d, n]) => `${d} ${n}`).join("; ")}.`);
if (agente) {
  const r = agente.registro;
  const soma = (f: (l: (typeof r)[number]) => number): number => r.reduce((s, l) => s + f(l), 0);
  console.log(`IA: ${r.filter((l) => l.tentativasHttp > 0).length} chamadas ao modelo, ${r.filter((l) => l.resultado === "cache").length} do cache; tokens de entrada ${soma((l) => l.tokensEntrada)} (+${soma((l) => l.tokensEntradaCache)} em cache do provedor), de saída ${soma((l) => l.tokensSaida)}; custo US$ ${agente.gastoUsd.toFixed(6)}.`);
  const falhas = r.filter((l) => l.resultado === "falha" || l.resultado === "pulado");
  if (falhas.length) console.log(`Falhas de IA: ${falhas.length} (${[...new Set(falhas.map((l) => `${l.degrau}: ${l.erro}`))].slice(0, 5).join("; ")}).`);
}
console.log(`Gravado em ${pasta}/ em ${((performance.now() - inicio) / 1000).toFixed(1)} s.`);

function criarAgente(): AgenteDeIa {
  const { deepseek, groq, faltando } = provedoresDoAmbiente();
  if (!deepseek) {
    console.error(`Configuração da IA incompleta no .env. Faltam ou estão inválidas: ${faltando.join(", ")}. Use --sem-ia para rodar só com as regras.`);
    process.exit(1);
  }
  if (!groq) console.warn(`Aviso: sem o reserva (Groq); faltam ${faltando.join(", ")}. Extração que o DeepSeek não fizer vai escalar.`);
  return new AgenteDeIa({
    deepseek, groq,
    cache: new CacheEmPasta(join(".cache", "ia")),
    dependencias: DEPENDENCIAS_REAIS,
    tetoUsd: Number(opcoes["teto-usd"]),
    forcarFalha: new Set(opcoes["forcar-falha"] ? [opcoes["forcar-falha"]] : []),
  });
}

async function emParalelo<T, R>(itens: readonly T[], limite: number, tarefa: (item: T) => Promise<R>): Promise<R[]> {
  const saida = new Array<R>(itens.length);
  let proximo = 0;
  const trabalhador = async (): Promise<void> => {
    while (proximo < itens.length) {
      const i = proximo++;
      saida[i] = await tarefa(itens[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limite, itens.length)) }, trabalhador));
  return saida;
}
