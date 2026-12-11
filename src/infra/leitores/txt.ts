import type { Defeito, Leitura } from "../../dominio/tipos.ts";
import type { JanelaDeAnos } from "../../dominio/normalizacao/data.ts";
import { normalizarData } from "../../dominio/normalizacao/data.ts";
import { linhas } from "../arquivos/texto.ts";
import { montarComprovante, type CamposBrutos } from "./campos.ts";
import { centavosDeLarguraFixa } from "./conversoes-largura-fixa.ts";

type Coluna = keyof Pick<CamposBrutos, "protocolo" | "data" | "valor" | "fornecedor" | "cnpj" | "centroCusto" | "forma" | "conta" | "via">;

/** Cabeçalho do TXT com ";" (dicionario_layouts.md). */
const NOMES_PONTO_E_VIRGULA: Record<string, Coluna> = {
  protocolo: "protocolo", data: "data", valor: "valor", favorecido: "fornecedor", cnpj: "cnpj",
  centro_custo: "centroCusto", forma: "forma", conta_destino: "conta", via: "via",
};

/** Ordem fixa do TXT com "|", que não tem cabeçalho. */
const ORDEM_BARRA: Coluna[] = ["data", "fornecedor", "cnpj", "valor", "forma", "centroCusto", "protocolo", "via", "conta"];

export type LayoutTxt = "ponto-e-virgula" | "barra" | "largura-fixa";

/** O layout sai do conteúdo, não do nome do arquivo (o README da base avisa que o nome não diz). */
export function layoutDoTxt(texto: string): LayoutTxt {
  const primeira = linhas(texto)[0] ?? "";
  if (primeira.includes(";")) return "ponto-e-virgula";
  if (primeira.includes("|")) return "barra";
  return "largura-fixa";
}

export function lerTxt(texto: string, arquivo: string, janela: JanelaDeAnos): Leitura {
  const layout = layoutDoTxt(texto);
  if (layout === "ponto-e-virgula") return lerPontoEVirgula(texto, arquivo, janela);
  if (layout === "barra") return lerBarra(texto, arquivo, janela);
  return lerLarguraFixa(texto, arquivo, janela);
}

function lerPontoEVirgula(texto: string, arquivo: string, janela: JanelaDeAnos): Leitura {
  const defeitos: Defeito[] = [];
  const [cabecalho = "", ...resto] = linhas(texto);
  const colunas = cabecalho.split(";").map((nome) => NOMES_PONTO_E_VIRGULA[nome.trim().toLowerCase()]);
  const comprovantes = resto.flatMap((linha, i) => {
    const campos = linha.split(";");
    const posicao = `linha ${i + 2}`;
    if (ignorar(campos)) return [];
    if (campos.length !== colunas.length) {
      defeitos.push({ arquivo, posicao, campo: "linha", original: "", motivo: `linha com ${campos.length} campos, esperados ${colunas.length}; não lida` });
      return [];
    }
    const bruto: CamposBrutos = {};
    colunas.forEach((coluna, j) => { if (coluna) bruto[coluna] = campos[j]; });
    return [montarComprovante(bruto, { arquivo, posicao }, janela, defeitos)];
  });
  return { comprovantes, defeitos };
}

function lerBarra(texto: string, arquivo: string, janela: JanelaDeAnos): Leitura {
  const defeitos: Defeito[] = [];
  const comprovantes = linhas(texto).flatMap((linha, i) => {
    let campos = linha.split("|");
    const posicao = `linha ${i + 1}`;
    if (ignorar(campos)) return [];
    // 68 linhas trazem um "|" a mais logo depois da data (data||favorecido): o campo extra vazio sai.
    if (campos.length === ORDEM_BARRA.length + 1 && campos[1] === "") {
      defeitos.push({ arquivo, posicao, campo: "linha", original: "", motivo: "separador duplicado depois da data; corrigido" });
      campos = [campos[0] ?? "", ...campos.slice(2)];
    }
    if (campos.length !== ORDEM_BARRA.length) {
      defeitos.push({ arquivo, posicao, campo: "linha", original: "", motivo: `linha com ${campos.length} campos, esperados ${ORDEM_BARRA.length}; não lida` });
      return [];
    }
    const bruto: CamposBrutos = {};
    ORDEM_BARRA.forEach((coluna, j) => { bruto[coluna] = campos[j]; });
    return [montarComprovante(bruto, { arquivo, posicao }, janela, defeitos)];
  });
  return { comprovantes, defeitos };
}

/** Largura fixa, 103 caracteres: data(8) valor(13) cnpj(14) favorecido(40) cc(10) protocolo(14) forma(3) via(1). */
function lerLarguraFixa(texto: string, arquivo: string, janela: JanelaDeAnos): Leitura {
  const defeitos: Defeito[] = [];
  const comprovantes = linhas(texto).flatMap((linha, i) => {
    const posicao = `linha ${i + 1}`;
    if (linha.trim() === "") return [];
    if (linha.length !== 103) {
      defeitos.push({ arquivo, posicao, campo: "linha", original: "", motivo: `linha com ${linha.length} caracteres, esperados 103; não lida` });
      return [];
    }
    const data = linha.slice(0, 8);
    const valor = linha.slice(8, 21);
    const aaaammdd = /^(\d{4})(\d{2})(\d{2})$/.exec(data);
    const bruto: CamposBrutos = {
      data,
      dataNormalizada: aaaammdd ? normalizarData(`${aaaammdd[1]}-${aaaammdd[2]}-${aaaammdd[3]}`, janela) : null,
      valor,
      valorEmCentavos: centavosDeLarguraFixa(valor),
      cnpj: linha.slice(21, 35),
      fornecedor: linha.slice(35, 75),
      centroCusto: linha.slice(75, 85),
      protocolo: linha.slice(85, 99),
      forma: linha.slice(99, 102),
      via: linha.slice(102, 103),
    };
    return [montarComprovante(bruto, { arquivo, posicao }, janela, defeitos)];
  });
  return { comprovantes, defeitos };
}

/** Linha vazia ou de total no fim do arquivo ("TOTAL|1234|5678.90"): não é comprovante. */
function ignorar(campos: string[]): boolean {
  if (campos.every((c) => c.trim() === "")) return true;
  return /^total$/i.test((campos[0] ?? "").trim());
}
