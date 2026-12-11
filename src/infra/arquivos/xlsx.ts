import { lerZip } from "./zip.ts";
import { decodificarEntidades } from "./texto.ts";

/** Uma célula: texto, número, ou null quando vazia. */
export type Celula = string | number | null;
export type Planilha = { nome: string; linhas: Celula[][] };

/**
 * Lê todas as abas de um .xlsx: o nome de cada aba e as linhas, com as células na posição
 * da coluna (A = 0, B = 1...). Linhas e células vazias viram null.
 * Datas ficam como o número de série do Excel; a conversão é do leitor (dataDeSerialExcel).
 */
export function lerXlsx(bytes: Uint8Array): Planilha[] {
  const arquivos = lerZip(bytes);
  const texto = (nome: string): string => {
    const conteudo = arquivos.get(nome);
    return conteudo ? new TextDecoder().decode(conteudo) : "";
  };

  const compartilhadas = lerTextosCompartilhados(texto("xl/sharedStrings.xml"));
  const alvos = lerRelacoes(texto("xl/_rels/workbook.xml.rels"));

  const planilhas: Planilha[] = [];
  for (const aba of texto("xl/workbook.xml").matchAll(/<sheet\b([^>]*)\/?>/g)) {
    const atributos = aba[1] ?? "";
    const nome = decodificarEntidades(atributo(atributos, "name") ?? "");
    const alvo = alvos.get(atributo(atributos, "r:id") ?? "");
    if (alvo === undefined) continue;
    const caminho = alvo.startsWith("/") ? alvo.slice(1) : `xl/${alvo}`;
    planilhas.push({ nome, linhas: lerLinhasDaAba(texto(caminho), compartilhadas) });
  }
  return planilhas;
}

/** Os textos guardados uma vez só no arquivo (sharedStrings), na ordem. */
export function lerTextosCompartilhados(xml: string): string[] {
  return [...xml.matchAll(/<si>([\s\S]*?)<\/si>/g)].map((si) => textoDosTs(si[1] ?? ""));
}

/** As linhas de uma aba, com cada célula na posição da sua coluna. */
export function lerLinhasDaAba(xml: string, compartilhadas: readonly string[]): Celula[][] {
  const linhas: Celula[][] = [];
  for (const linha of xml.matchAll(/<row\b([^>]*)>([\s\S]*?)<\/row>/g)) {
    const numero = Number(atributo(linha[1] ?? "", "r") ?? linhas.length + 1);
    const celulas: Celula[] = [];
    for (const c of (linha[2] ?? "").matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const atributos = c[1] ?? "";
      const referencia = atributo(atributos, "r");
      const coluna = referencia ? indiceDaColuna(referencia) : celulas.length;
      while (celulas.length < coluna) celulas.push(null);
      celulas[coluna] = valorDaCelula(atributo(atributos, "t"), c[2] ?? "", compartilhadas);
    }
    while (linhas.length < numero - 1) linhas.push([]);
    linhas[numero - 1] = celulas;
  }
  return linhas;
}

function valorDaCelula(tipo: string | undefined, conteudo: string, compartilhadas: readonly string[]): Celula {
  if (tipo === "inlineStr") return textoDosTs(conteudo);
  const v = /<v>([\s\S]*?)<\/v>/.exec(conteudo)?.[1];
  if (v === undefined) return null;
  if (tipo === "s") return compartilhadas[Number(v)] ?? null;
  if (tipo === "str" || tipo === "e") return decodificarEntidades(v);
  if (tipo === "b") return v === "1" ? "TRUE" : "FALSE";
  const numero = Number(v);
  return Number.isFinite(numero) ? numero : decodificarEntidades(v);
}

/** "AB12" → 27 (A = 0). */
export function indiceDaColuna(referencia: string): number {
  const letras = /^[A-Z]+/.exec(referencia)?.[0] ?? "A";
  let indice = 0;
  for (const letra of letras) indice = indice * 26 + (letra.charCodeAt(0) - 64);
  return indice - 1;
}

function lerRelacoes(xml: string): Map<string, string> {
  const alvos = new Map<string, string>();
  for (const r of xml.matchAll(/<Relationship\b([^>]*)\/?>/g)) {
    const id = atributo(r[1] ?? "", "Id");
    const alvo = atributo(r[1] ?? "", "Target");
    if (id && alvo) alvos.set(id, alvo);
  }
  return alvos;
}

function textoDosTs(xml: string): string {
  return [...xml.matchAll(/<t\b[^>]*>([\s\S]*?)<\/t>/g)].map((t) => decodificarEntidades(t[1] ?? "")).join("");
}

function atributo(atributos: string, nome: string): string | undefined {
  const escapado = nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\s)${escapado}="([^"]*)"`).exec(atributos)?.[1];
}
