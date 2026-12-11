import { deflateRawSync } from "node:zlib";

/** Monta um .zip na memória (método deflate), para testar o leitor sem arquivo da base. */
export function criarZip(entradas: Record<string, string>): Uint8Array {
  const locais: Buffer[] = [];
  const centrais: Buffer[] = [];
  let deslocamento = 0;
  for (const [nome, conteudo] of Object.entries(entradas)) {
    const nomeBytes = Buffer.from(nome);
    const original = Buffer.from(conteudo);
    const comprimido = deflateRawSync(original);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(8, 8);
    local.writeUInt32LE(comprimido.length, 18);
    local.writeUInt32LE(original.length, 22);
    local.writeUInt16LE(nomeBytes.length, 26);
    locais.push(local, nomeBytes, comprimido);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(comprimido.length, 20);
    central.writeUInt32LE(original.length, 24);
    central.writeUInt16LE(nomeBytes.length, 28);
    central.writeUInt32LE(deslocamento, 42);
    centrais.push(central, nomeBytes);

    deslocamento += 30 + nomeBytes.length + comprimido.length;
  }
  const diretorio = Buffer.concat(centrais);
  const fim = Buffer.alloc(22);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(Object.keys(entradas).length, 8);
  fim.writeUInt16LE(Object.keys(entradas).length, 10);
  fim.writeUInt32LE(diretorio.length, 12);
  fim.writeUInt32LE(deslocamento, 16);
  return new Uint8Array(Buffer.concat([...locais, diretorio, fim]));
}

type CelulaDeTeste = string | number | null;

/** Monta um .xlsx mínimo: cada aba é uma lista de linhas; texto vai como inlineStr, número como número. */
export function criarXlsx(abas: Record<string, CelulaDeTeste[][]>): Uint8Array {
  const nomes = Object.keys(abas);
  const entradas: Record<string, string> = {
    "xl/workbook.xml": `<workbook><sheets>${nomes.map((n, i) => `<sheet name="${n}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join("")}</sheets></workbook>`,
    "xl/_rels/workbook.xml.rels": `<Relationships>${nomes.map((_, i) => `<Relationship Id="rId${i + 1}" Target="worksheets/sheet${i + 1}.xml"/>`).join("")}</Relationships>`,
  };
  nomes.forEach((nome, i) => {
    const linhas = (abas[nome] ?? []).map((linha, l) => {
      const celulas = linha.map((c, col) => {
        const ref = `${String.fromCharCode(65 + col)}${l + 1}`;
        if (c === null) return "";
        if (typeof c === "number") return `<c r="${ref}"><v>${c}</v></c>`;
        return `<c r="${ref}" t="inlineStr"><is><t>${c.replace(/&/g, "&amp;")}</t></is></c>`;
      });
      return `<row r="${l + 1}">${celulas.join("")}</row>`;
    });
    entradas[`xl/worksheets/sheet${i + 1}.xml`] = `<worksheet><sheetData>${linhas.join("")}</sheetData></worksheet>`;
  });
  return criarZip(entradas);
}
