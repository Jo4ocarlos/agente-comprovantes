/**
 * Lê um CSV com cabeçalho (RFC 4180): campos entre aspas podem ter vírgula, aspas dobradas e quebra de linha.
 * Devolve um objeto por linha, com as chaves do cabeçalho.
 */
export function lerCsv(texto: string): Record<string, string>[] {
  const [cabecalho = [], ...linhas] = lerLinhasCsv(texto);
  return linhas
    .filter((linha) => linha.some((campo) => campo !== ""))
    .map((linha) => Object.fromEntries(cabecalho.map((nome, i) => [nome.trim(), linha[i] ?? ""])));
}

export function lerLinhasCsv(texto: string): string[][] {
  const linhas: string[][] = [];
  let linha: string[] = [];
  let campo = "";
  let entreAspas = false;
  for (let i = 0; i < texto.length; i++) {
    const c = texto[i];
    if (entreAspas) {
      if (c === '"' && texto[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') entreAspas = false;
      else campo += c;
    } else if (c === '"') entreAspas = true;
    else if (c === ",") { linha.push(campo); campo = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && texto[i + 1] === "\n") i++;
      linha.push(campo); linhas.push(linha); linha = []; campo = "";
    } else campo += c;
  }
  if (campo !== "" || linha.length > 0) { linha.push(campo); linhas.push(linha); }
  return linhas;
}

/** Escreve um CSV: todo campo entre aspas e numa linha só (D9), aspas internas dobradas. */
export function escreverCsv(cabecalho: readonly string[], linhas: readonly (readonly string[])[]): string {
  const campo = (valor: string): string => `"${valor.replace(/\r?\n/g, " ").replace(/"/g, '""')}"`;
  return [cabecalho, ...linhas].map((linha) => linha.map(campo).join(",")).join("\n") + "\n";
}
