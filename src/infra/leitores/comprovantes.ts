import { readdirSync, readFileSync } from "node:fs";
import { extname, join } from "node:path";
import type { Defeito, Comprovante, Leitura } from "../../dominio/tipos.ts";
import type { JanelaDeAnos } from "../../dominio/normalizacao/data.ts";
import { decodificarTexto } from "../arquivos/texto.ts";
import { lerXml } from "./xml.ts";
import { lerTxt } from "./txt.ts";
import { lerExcel } from "./excel.ts";

/** Escolhe o leitor pelo tipo do arquivo, num lugar só (D13). */
export function lerArquivoDeComprovantes(nome: string, bytes: Uint8Array, janela: JanelaDeAnos): Leitura {
  const tipo = extname(nome).toLowerCase();
  if (tipo === ".xlsx") return lerExcel(bytes, nome, janela);
  const { texto, codificacao } = decodificarTexto(bytes);
  const leitura = tipo === ".xml" ? lerXml(texto, nome, janela) : lerTxt(texto, nome, janela);
  if (codificacao !== "utf-8") {
    leitura.defeitos.push({ arquivo: nome, posicao: "arquivo", campo: "codificacao", original: codificacao, motivo: "arquivo fora de UTF-8; lido como windows-1252" });
  }
  return leitura;
}

/** Lê todos os comprovantes das pastas xml/, txt/ e excel/, em ordem de nome (mesma entrada, mesma saída). */
export function lerPastaDeComprovantes(pasta: string, janela: JanelaDeAnos): Leitura {
  const comprovantes: Comprovante[] = [];
  const defeitos: Defeito[] = [];
  for (const sub of ["xml", "txt", "excel"]) {
    const dir = join(pasta, sub);
    for (const nome of readdirSync(dir).sort()) {
      const leitura = lerArquivoDeComprovantes(nome, readFileSync(join(dir, nome)), janela);
      comprovantes.push(...leitura.comprovantes);
      defeitos.push(...leitura.defeitos);
    }
  }
  return { comprovantes, defeitos };
}
