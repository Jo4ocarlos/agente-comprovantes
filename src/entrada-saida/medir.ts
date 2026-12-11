import { readFileSync } from "node:fs";
import { join } from "node:path";
import { lerCsv } from "../infra/csv.ts";
import { separarTreino, tipoDeMotivo, type RespostaTreino } from "./separar-treino.ts";
import { pastaDaBase } from "./configuracao.ts";

/**
 * Compara o predicoes.csv com o gabarito do treino.
 * Padrão: os 150 de desenvolvimento, com a lista de erros.
 * Com --medicao: os 50 de medição (D14), só com números, sem nenhum pedido listado.
 */
const medicao = process.argv.includes("--medicao");
const gabarito = lerCsv(readFileSync(join(pastaDaBase(), "treino", "respostas_treino.csv"), "utf8")) as RespostaTreino[];
const conjunto = medicao ? separarTreino(gabarito).medicao : separarTreino(gabarito).desenvolvimento;
const preditos = new Map(lerCsv(readFileSync(join("resultados", "predicoes.csv"), "utf8")).map((l) => [l["id_pedido"] ?? "", l]));

let acaoCerta = 0;
let tudoCerto = 0;
let enviosIndevidos = 0;
const matriz = new Map<string, number>();
const porTipo = new Map<string, [number, number]>();
const erros: string[] = [];

for (const g of conjunto) {
  const p = preditos.get(g.id_pedido);
  const acao = p?.["acao"] ?? "(ausente)";
  const acertouAcao = acao === g.acao;
  // Ao enviar, o protocolo e o arquivo também precisam bater; nas outras ações, só a ação conta.
  const acertou = acertouAcao && (g.acao !== "enviar" || (p?.["protocolo"] === g.protocolo && p?.["arquivo"] === g.arquivo));
  if (acertouAcao) acaoCerta++;
  if (acertou) tudoCerto++;
  if (acao === "enviar" && !acertou) enviosIndevidos++;
  matriz.set(`${g.acao} -> ${acao}`, (matriz.get(`${g.acao} -> ${acao}`) ?? 0) + 1);
  const tipo = tipoDeMotivo(g);
  const [certos, total] = porTipo.get(tipo) ?? [0, 0];
  porTipo.set(tipo, [certos + (acertou ? 1 : 0), total + 1]);
  if (!acertou && !medicao) {
    erros.push(`${g.id_pedido} | esperado ${g.acao} ${g.protocolo} ${g.arquivo} | previsto ${acao} ${p?.["protocolo"] ?? ""} ${p?.["arquivo"] ?? ""} | ${g.motivo} || ${p?.["motivo"] ?? ""}`);
  }
}

const pct = (n: number): string => `${((100 * n) / conjunto.length).toFixed(1)}%`;
console.log(`Conjunto: ${medicao ? "medição" : "desenvolvimento"}, ${conjunto.length} pedidos.`);
console.log(`Ação certa: ${acaoCerta} (${pct(acaoCerta)}). Ação, protocolo e arquivo certos: ${tudoCerto} (${pct(tudoCerto)}).`);
console.log(`Envios indevidos (enviou o que não devia ou o arquivo errado): ${enviosIndevidos}.`);
console.log("\nEsperado -> previsto:");
for (const [k, n] of [...matriz].sort()) console.log(`  ${k}: ${n}`);
console.log("\nPor tipo de motivo (certos/total):");
for (const [k, [c, t]] of [...porTipo].sort()) console.log(`  ${c}/${t}  ${k}`);
if (erros.length) console.log(`\nErros:\n${erros.join("\n")}`);
