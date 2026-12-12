import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { decodificarTexto, decodificarEntidades } from "../../../src/tratamento/arquivos/texto.ts";
import { lerZip } from "../../../src/tratamento/arquivos/zip.ts";
import { lerXlsx, indiceDaColuna, lerLinhasDaAba } from "../../../src/tratamento/arquivos/xlsx.ts";
import { criarZip, criarXlsx } from "../../ajuda/criar-xlsx.ts";

describe("decodificarTexto", () => {
  test("A1: arquivo em UTF-8 é lido como UTF-8", () => {
    const r = decodificarTexto(new TextEncoder().encode("Transferência"));
    assert.deepEqual(r, { texto: "Transferência", codificacao: "utf-8" });
  });
  // 8 dos 50 TXT não são UTF-8 (dicionario_layouts.md).
  test("A2: arquivo em latin1 é lido como windows-1252, sem perder o acento", () => {
    const latin1 = Uint8Array.from([0x54, 0x72, 0x61, 0x6e, 0x73, 0x66, 0x65, 0x72, 0xea, 0x6e, 0x63, 0x69, 0x61]);
    assert.deepEqual(decodificarTexto(latin1), { texto: "Transferência", codificacao: "windows-1252" });
  });
  test("A3: o BOM do início é removido", () => {
    assert.equal(decodificarTexto(Uint8Array.from([0xef, 0xbb, 0xbf, 0x41])).texto, "A");
  });
  test("A4: entidades de XML viram caracteres", () => {
    assert.equal(decodificarEntidades("Dados &amp; Co, Relat&#243;rio, &#xE7;"), "Dados & Co, Relatório, ç");
  });
});

describe("lerZip e lerXlsx", () => {
  test("Z1: o zip devolve o conteúdo de cada arquivo interno", () => {
    const arquivos = lerZip(criarZip({ "a.txt": "um", "pasta/b.xml": "<b/>" }));
    assert.equal(new TextDecoder().decode(arquivos.get("a.txt")), "um");
    assert.equal(new TextDecoder().decode(arquivos.get("pasta/b.xml")), "<b/>");
  });
  test("Z2: a coluna AB é a de índice 27", () => {
    assert.equal(indiceDaColuna("A1"), 0);
    assert.equal(indiceDaColuna("AB12"), 27);
  });
  test("Z3: célula vazia no meio da linha vira null, na posição certa", () => {
    const xml = `<row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1"><v>46042</v></c></row>`;
    assert.deepEqual(lerLinhasDaAba(xml, ["Protocolo"]), [["Protocolo", null, 46042]]);
  });
  test("Z4: o xlsx devolve cada aba pelo nome, com texto e número", () => {
    const abas = lerXlsx(criarXlsx({ "Jan-26": [["Valor"], [476.52]], aux: [["forma"]] }));
    assert.deepEqual(abas.map((a) => a.nome), ["Jan-26", "aux"]);
    assert.deepEqual(abas[0]?.linhas, [["Valor"], [476.52]]);
  });
});
