import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { Comprovante } from "../tipos.ts";
import { lerPastaDeComprovantes } from "../tratamento/leitores/comprovantes.ts";
import { lerCadastro } from "../tratamento/leitores/cadastro.ts";
import { JANELA_DE_ANOS, pastaDaBase } from "./configuracao.ts";

/**
 * Conta os defeitos de toda a base, por origem, para o relatório de qualidade (passo 3).
 * Imprime só contagens: nenhum registro, nenhuma conta.
 */
const base = pastaDaBase();
const cadastro = lerCadastro(readFileSync(join(base, "centros_de_custo.xlsx")));
const { comprovantes, defeitos } = lerPastaDeComprovantes(join(base, "comprovantes"), JANELA_DE_ANOS);
const codigos = new Set(cadastro.centrosDeCusto.map((c) => c.codigo));

const origem = (c: { arquivo: string }): string => (c.arquivo.endsWith(".xlsx") ? "excel" : c.arquivo.endsWith(".xml") ? "xml" : "txt");
const ORIGENS = ["xml", "txt", "excel"];

function porOrigem(titulo: string, filtro: (c: Comprovante) => boolean): void {
  const contagem = ORIGENS.map((o) => comprovantes.filter((c) => origem(c) === o && filtro(c)).length);
  console.log(`| ${titulo} | ${contagem.join(" | ")} | ${contagem.reduce((a, b) => a + b, 0)} |`);
}

console.log(`Comprovantes lidos: ${comprovantes.length}. Defeitos registrados: ${defeitos.length}.\n`);
console.log("| Contagem | XML | TXT | Excel | Total |\n|---|---|---|---|---|");
porOrigem("registros lidos", () => true);
porOrigem("centro de custo ausente", (c) => c.centroCusto === null);
porOrigem("centro de custo inexistente no cadastro", (c) => c.centroCusto !== null && !codigos.has(c.centroCusto));
porOrigem("sem protocolo", (c) => c.protocolo === null);
porOrigem("sem data legível", (c) => c.data === null);
porOrigem("sem valor legível", (c) => c.valor === null);
porOrigem("sem CNPJ legível", (c) => c.cnpj === null);
porOrigem("folha (CC-RH-02)", (c) => c.centroCusto === "CC-RH-02");

const porProtocolo = new Map<string, Comprovante[]>();
for (const c of comprovantes) if (c.protocolo) porProtocolo.set(c.protocolo, [...(porProtocolo.get(c.protocolo) ?? []), c]);
const repetidos = [...porProtocolo.values()].filter((g) => g.length > 1);
const divergentes = repetidos.filter((g) => new Set(g.map((c) => `${c.valor}|${c.data}|${c.cnpj}`)).size > 1);
console.log(`\nPagamentos (protocolos distintos): ${porProtocolo.size}. Com mais de um registro: ${repetidos.length}.`);
console.log(`Com mais de um registro e valor, data ou CNPJ diferentes entre eles: ${divergentes.length}.`);

const motivos = new Map<string, number>();
for (const d of defeitos) {
  const chave = `${d.campo}: ${d.motivo.replace(/\d+/g, "N")}`;
  motivos.set(chave, (motivos.get(chave) ?? 0) + 1);
}
console.log("\n| Defeito | Ocorrências |\n|---|---|");
for (const [motivo, n] of [...motivos].sort((a, b) => b[1] - a[1])) console.log(`| ${motivo} | ${n} |`);
