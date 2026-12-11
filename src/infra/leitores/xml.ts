import type { Defeito, Leitura } from "../../dominio/tipos.ts";
import type { JanelaDeAnos } from "../../dominio/normalizacao/data.ts";
import { decodificarEntidades } from "../arquivos/texto.ts";
import { montarComprovante, type CamposBrutos } from "./campos.ts";

/**
 * Lê os XML de comprovantes, que trazem dois layouts, às vezes no mesmo arquivo:
 * v1 (<pagamento> com elementos) e v2 (<Registro> com atributos).
 *
 * Lê registro a registro, sem um parser de XML estrito: um arquivo com um registro
 * quebrado não perde os outros. Registro aberto e não fechado vira defeito.
 */
export function lerXml(texto: string, arquivo: string, janela: JanelaDeAnos): Leitura {
  const defeitos: Defeito[] = [];
  const blocos: { inicio: number; bruto: CamposBrutos }[] = [];

  // (?!<pagamento>) impede que um registro sem fechamento engula o seguinte.
  for (const m of texto.matchAll(/<pagamento>((?:(?!<pagamento>)[\s\S])*?)<\/pagamento>/g)) {
    blocos.push({ inicio: m.index, bruto: lerPagamentoV1(m[1] ?? "") });
  }
  for (const m of texto.matchAll(/<Registro\b([^>]*)>((?:(?!<Registro\b)[\s\S])*?)<\/Registro>/g)) {
    blocos.push({ inicio: m.index, bruto: lerRegistroV2(m[1] ?? "", m[2] ?? "") });
  }
  blocos.sort((a, b) => a.inicio - b.inicio);

  const comprovantes = blocos.map(({ inicio, bruto }) =>
    montarComprovante(bruto, { arquivo, posicao: `linha ${numeroDaLinha(texto, inicio)}` }, janela, defeitos),
  );

  const abertos = contar(texto, /<pagamento>/g) + contar(texto, /<Registro\b/g);
  if (abertos > blocos.length) {
    defeitos.push({ arquivo, posicao: "arquivo", campo: "registro", original: "", motivo: `${abertos - blocos.length} registro(s) sem fechamento, não lidos` });
  }
  return { comprovantes, defeitos };
}

function lerPagamentoV1(xml: string): CamposBrutos {
  const conta = /<contaDestino\b([^>]*)\/?>/.exec(xml)?.[1];
  return {
    protocolo: elemento(xml, "protocolo"),
    data: elemento(xml, "dataPagamento"),
    valor: elemento(xml, "valor"),
    forma: elemento(xml, "tipo"),
    fornecedor: elemento(xml, "nome"),
    cnpj: elemento(xml, "cnpj"),
    centroCusto: elemento(xml, "centroCusto"),
    conta: conta ? atributo(conta, "conta") : undefined,
    viaNumero: /<segundaVia\b/.test(xml) ? 2 : 1,
  };
}

function lerRegistroV2(atributos: string, xml: string): CamposBrutos {
  const fav = /<Fav\b([^>]*)>([\s\S]*?)<\/Fav>/.exec(xml);
  const conta = /<Conta\b([^>]*)\/?>/.exec(xml)?.[1];
  const via = atributo(atributos, "via");
  return {
    protocolo: atributo(atributos, "protocolo"),
    data: atributo(atributos, "data"),
    valor: atributo(atributos, "vlr"),
    forma: atributo(atributos, "forma"),
    fornecedor: fav ? decodificarEntidades(fav[2] ?? "") : undefined,
    cnpj: fav ? atributo(fav[1] ?? "", "cnpj") : undefined,
    centroCusto: elemento(xml, "CC"),
    conta: conta ? atributo(conta, "c") : undefined,
    ...(via === undefined ? { viaNumero: 1 } : { via }),
  };
}

/** Texto de <nome ...>texto</nome>; "" para <nome/>; undefined se a tag não existe. */
function elemento(xml: string, nome: string): string | undefined {
  const m = new RegExp(`<${nome}\\b[^>]*?(?:/>|>([\\s\\S]*?)</${nome}>)`).exec(xml);
  if (!m) return undefined;
  return decodificarEntidades(m[1] ?? "");
}

function atributo(atributos: string, nome: string): string | undefined {
  const m = new RegExp(`(?:^|\\s)${nome}="([^"]*)"`).exec(atributos);
  return m ? decodificarEntidades(m[1] ?? "") : undefined;
}

function contar(texto: string, re: RegExp): number {
  return [...texto.matchAll(re)].length;
}

function numeroDaLinha(texto: string, indice: number): number {
  let linha = 1;
  for (let i = texto.indexOf("\n"); i !== -1 && i < indice; i = texto.indexOf("\n", i + 1)) linha++;
  return linha;
}
