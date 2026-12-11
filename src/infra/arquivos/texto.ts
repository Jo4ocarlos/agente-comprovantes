export type Codificacao = "utf-8" | "windows-1252";

/**
 * Decodifica os bytes de um arquivo de texto.
 *
 * O dicionário avisa que alguns arquivos não são UTF-8 (8 dos 50 TXT). Tenta UTF-8 estrito;
 * se algum byte não for UTF-8 válido, lê como windows-1252 (o latin1 do Windows).
 * O BOM do início, se houver, é removido.
 */
export function decodificarTexto(bytes: Uint8Array): { texto: string; codificacao: Codificacao } {
  try {
    const texto = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { texto: semBom(texto), codificacao: "utf-8" };
  } catch {
    return { texto: semBom(new TextDecoder("windows-1252").decode(bytes)), codificacao: "windows-1252" };
  }
}

function semBom(texto: string): string {
  return texto.charCodeAt(0) === 0xfeff ? texto.slice(1) : texto;
}

/** Quebra o texto em linhas, aceitando \r\n e \n. */
export function linhas(texto: string): string[] {
  return texto.split(/\r?\n/);
}

/** Decodifica as entidades de XML: &amp; &lt; &gt; &quot; &apos; e &#123; / &#x7B;. */
export function decodificarEntidades(texto: string): string {
  return texto.replace(/&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g, (_, e: string) => {
    if (e === "amp") return "&";
    if (e === "lt") return "<";
    if (e === "gt") return ">";
    if (e === "quot") return '"';
    if (e === "apos") return "'";
    const codigo = e.startsWith("#x") ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return String.fromCodePoint(codigo);
  });
}
