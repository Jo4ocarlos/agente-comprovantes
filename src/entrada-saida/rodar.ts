import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { lerPastaDeComprovantes } from "../infra/leitores/comprovantes.ts";
import { lerCadastro } from "../infra/leitores/cadastro.ts";
import { lerPastaDePedidos } from "../infra/leitores/pedidos.ts";
import { escreverCsv } from "../infra/csv.ts";
import { agruparPagamentos, indexarPagamentos } from "../dominio/busca.ts";
import { extrairPedido } from "../dominio/extracao.ts";
import { decidir } from "../dominio/decisao.ts";
import { COLUNAS_PREDICAO, linhaDePredicao } from "../dominio/predicao.ts";
import { JANELA_DE_ANOS, pastaDaBase } from "./configuracao.ts";

/**
 * Roda o lote: lê a base, decide cada pedido e grava resultados/predicoes.csv (D9).
 * Sem regra de negócio aqui: só liga leitores, domínio e gravação.
 */
const inicio = performance.now();
const base = pastaDaBase();
const cadastro = lerCadastro(readFileSync(join(base, "centros_de_custo.xlsx")));
const { comprovantes, defeitos } = lerPastaDeComprovantes(join(base, "comprovantes"), JANELA_DE_ANOS);
const indice = indexarPagamentos(agruparPagamentos(comprovantes));
const pedidos = lerPastaDePedidos(join(base, "pedidos"));

const linhas: string[][] = [];
const porAcao = new Map<string, number>();
for (const pedido of pedidos) {
  const extraido = extrairPedido(pedido.texto, pedido.data, cadastro.fornecedores);
  const decisao = decidir(pedido, extraido, cadastro, indice);
  porAcao.set(decisao.acao, (porAcao.get(decisao.acao) ?? 0) + 1);
  linhas.push(linhaDePredicao(pedido, decisao));
}

mkdirSync("resultados", { recursive: true });
writeFileSync(join("resultados", "predicoes.csv"), escreverCsv(COLUNAS_PREDICAO, linhas), "utf8");

console.log(`Comprovantes lidos: ${comprovantes.length} (${defeitos.length} defeitos). Pedidos: ${pedidos.length}.`);
console.log(`Ações: ${[...porAcao].map(([acao, n]) => `${acao} ${n}`).join(", ")}.`);
console.log(`Gravado resultados/predicoes.csv em ${((performance.now() - inicio) / 1000).toFixed(1)} s.`);
