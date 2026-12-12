import { readFileSync } from "node:fs";
import { join } from "node:path";
import { parseArgs } from "node:util";
import { lerCsv } from "../tratamento/arquivos/csv.ts";
import { separarTreino, tipoDeMotivo, type RespostaTreino } from "./separar-treino.ts";
import { pastaDaBase } from "./configuracao.ts";

/**
 * Compara as predições com o gabarito do treino.
 *   npm run medir                     os 150 de desenvolvimento, com a lista de erros
 *   npm run medir -- --medicao        os 50 de medição (D14), só com números, sem listar pedido
 *   npm run medir -- --arquivo X.csv  só os pedidos de desenvolvimento que estão no arquivo (rodada de teste)
 */
const { values: opcoes } = parseArgs({
  options: { medicao: { type: "boolean", default: false }, arquivo: { type: "string", default: join("resultados", "predicoes-treino.csv") } },
});
const medicao = opcoes.medicao;
const gabarito = lerCsv(readFileSync(join(pastaDaBase(), "treino", "respostas_treino.csv"), "utf8")) as RespostaTreino[];
const preditos = new Map(lerCsv(readFileSync(opcoes.arquivo, "utf8")).map((l) => [l["id_pedido"] ?? "", l]));
const separacao = separarTreino(gabarito);
const conjunto = (medicao ? separacao.medicao : separacao.desenvolvimento).filter((g) => preditos.has(g.id_pedido) || opcoes.arquivo.endsWith("predicoes-treino.csv"));

const ACOES = ["enviar", "pedir_informacao", "escalar"];
let tudoCerto = 0;
let acaoCerta = 0;
let linhaIgual = 0;
const linhasDiferentes: string[] = [];
const porAcao = new Map(ACOES.map((a) => [a, { total: 0, certos: 0, previstos: 0, previstosCertos: 0 }]));
const matriz = new Map<string, number>();
const porTipo = new Map<string, [number, number]>();
const indevidos: string[] = [];
const erros: string[] = [];

for (const g of conjunto) {
  const p = preditos.get(g.id_pedido);
  const acao = p?.["acao"] ?? "(ausente)";
  // Ao enviar, o protocolo e o arquivo também precisam bater; nas outras ações, só a ação conta.
  const acertou = acao === g.acao && (g.acao !== "enviar" || (p?.["protocolo"] === g.protocolo && p?.["arquivo"] === g.arquivo));
  if (acao === g.acao) acaoCerta++;
  if (acertou) tudoCerto++;
  // D9: a linha inteira, com protocolo e arquivo em todas as ações (os candidatos ao perguntar, o pagamento ao escalar).
  const mesmaLinha = acao === g.acao && (p?.["protocolo"] ?? "") === g.protocolo && (p?.["arquivo"] ?? "") === g.arquivo;
  if (mesmaLinha) linhaIgual++;
  const esperado = porAcao.get(g.acao);
  if (esperado) { esperado.total++; if (acertou) esperado.certos++; }
  const previsto = porAcao.get(acao);
  if (previsto) { previsto.previstos++; if (acertou) previsto.previstosCertos++; }
  matriz.set(`${g.acao} -> ${acao}`, (matriz.get(`${g.acao} -> ${acao}`) ?? 0) + 1);
  const [certos, total] = porTipo.get(tipoDeMotivo(g)) ?? [0, 0];
  porTipo.set(tipoDeMotivo(g), [certos + (acertou ? 1 : 0), total + 1]);
  const detalhe = `${g.id_pedido} | esperado ${g.acao} ${g.protocolo} ${g.arquivo} | previsto ${acao} ${p?.["protocolo"] ?? ""} ${p?.["arquivo"] ?? ""} | ${g.motivo} || ${p?.["motivo"] ?? ""}`;
  // O erro mais grave: enviar o que não devia ser enviado, ou o arquivo errado.
  if (acao === "enviar" && !acertou) indevidos.push(detalhe);
  if (!acertou) erros.push(detalhe);
  else if (!mesmaLinha) linhasDiferentes.push(detalhe);
}

const pct = (n: number, d: number): string => (d ? `${((100 * n) / d).toFixed(1)}%` : "-");
console.log(`Conjunto: ${medicao ? "medição" : "desenvolvimento"}, ${conjunto.length} pedidos (${opcoes.arquivo}).`);
console.log(`Acerto (ação, e ao enviar também protocolo e arquivo): ${tudoCerto} de ${conjunto.length} (${pct(tudoCerto, conjunto.length)}). Só a ação: ${acaoCerta} (${pct(acaoCerta, conjunto.length)}).`);
console.log(`Linha igual ao gabarito (ação, protocolo e arquivo, em todas as ações): ${linhaIgual} de ${conjunto.length} (${pct(linhaIgual, conjunto.length)}).`);
console.log(`ENVIOS INDEVIDOS (enviou o que não devia ou o arquivo errado): ${indevidos.length}.`);
console.log("\nPor ação     | esperados | certos | acerto | previstos | previstos certos (precisão)");
for (const [acao, n] of porAcao) {
  console.log(`${acao.padEnd(16)} | ${String(n.total).padStart(9)} | ${String(n.certos).padStart(6)} | ${pct(n.certos, n.total).padStart(6)} | ${String(n.previstos).padStart(9)} | ${n.previstosCertos} (${pct(n.previstosCertos, n.previstos)})`);
}
console.log("\nEsperado -> previsto:");
for (const [k, n] of [...matriz].sort()) console.log(`  ${k}: ${n}`);
console.log("\nPor tipo de motivo (certos/total):");
for (const [k, [c, t]] of [...porTipo].sort()) console.log(`  ${c}/${t}  ${k}`);
if (!medicao) {
  if (indevidos.length) console.log(`\nEnvios indevidos:\n${indevidos.join("\n")}`);
  if (erros.length) console.log(`\nErros:\n${erros.join("\n")}`);
  if (linhasDiferentes.length) console.log(`\nAção certa, protocolo ou arquivo diferente:\n${linhasDiferentes.join("\n")}`);
}
