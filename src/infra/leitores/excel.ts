import type { Defeito, Leitura } from "../../dominio/tipos.ts";
import type { JanelaDeAnos } from "../../dominio/normalizacao/data.ts";
import { normalizarData } from "../../dominio/normalizacao/data.ts";
import { normalizarNome } from "../../dominio/normalizacao/nome.ts";
import { lerXlsx, type Celula, type Planilha } from "../arquivos/xlsx.ts";
import { montarComprovante, type CamposBrutos } from "./campos.ts";
import { dataDeSerialExcel } from "./conversoes-excel.ts";

type Coluna = "protocolo" | "data" | "valor" | "fornecedor" | "cnpj" | "centroCusto" | "forma" | "conta" | "via";

/**
 * Os três vocabulários de cabeçalho vistos nas 25 planilhas, já normalizados (normalizarNome).
 * Nome, ordem e linha do cabeçalho mudam entre arquivos e abas (dicionario_layouts.md).
 */
const SINONIMOS: Record<string, Coluna> = {
  "protocolo": "protocolo", "id": "protocolo",
  "data": "data", "data pgto": "data", "dt pagamento": "data",
  "valor": "valor", "vlr": "valor", "valor r": "valor",
  "favorecido": "fornecedor", "razao social": "fornecedor", "fornecedor": "fornecedor",
  "cnpj": "cnpj", "cnpj cpf": "cnpj",
  "centro de custo": "centroCusto", "cc": "centroCusto", "c custo": "centroCusto",
  "forma": "forma", "tipo": "forma", "meio de pagamento": "forma",
  "conta destino": "conta", "destino": "conta", "dados bancarios": "conta",
  "via": "via", "emissao": "via",
};

/** Lê as abas com cabeçalho reconhecível; as auxiliares ("aux", sem cabeçalho) são ignoradas. */
export function lerExcel(bytes: Uint8Array, arquivo: string, janela: JanelaDeAnos): Leitura {
  const defeitos: Defeito[] = [];
  const comprovantes = lerXlsx(bytes).flatMap((aba) => lerAba(aba, arquivo, janela, defeitos));
  return { comprovantes, defeitos };
}

function lerAba(aba: Planilha, arquivo: string, janela: JanelaDeAnos, defeitos: Defeito[]) {
  const linhaDoCabecalho = aba.linhas.findIndex((linha) => colunasDoCabecalho(linha).filter(Boolean).length >= 5);
  if (linhaDoCabecalho === -1) return [];
  const colunas = colunasDoCabecalho(aba.linhas[linhaDoCabecalho] ?? []);

  return aba.linhas.slice(linhaDoCabecalho + 1).flatMap((linha, i) => {
    if (linha.every((c) => c === null || String(c).trim() === "")) return [];
    if (/^total/i.test(String(linha.find((c) => c !== null) ?? ""))) return [];
    const posicao = `aba ${aba.nome}, linha ${linhaDoCabecalho + i + 2}`;
    const bruto: CamposBrutos = {};
    colunas.forEach((coluna, j) => {
      if (!coluna) return;
      const celula = linha[j] ?? null;
      if (coluna === "data") Object.assign(bruto, data(celula, janela));
      else if (coluna === "valor") Object.assign(bruto, valor(celula));
      else bruto[coluna] = celula === null ? undefined : String(celula);
    });
    return [montarComprovante(bruto, { arquivo, posicao }, janela, defeitos)];
  });
}

function colunasDoCabecalho(linha: Celula[]): (Coluna | undefined)[] {
  return linha.map((c) => (typeof c === "string" ? SINONIMOS[normalizarNome(c) ?? ""] : undefined));
}

/** Data como número de série do Excel ou como texto. */
function data(celula: Celula, janela: JanelaDeAnos): CamposBrutos {
  if (typeof celula === "number") return { data: String(celula), dataNormalizada: dataDeSerialExcel(celula, janela) };
  return { data: celula ?? undefined, dataNormalizada: normalizarData(celula, janela) };
}

/** Valor como número (reais com centavos) ou como texto ("R$ 5.956,42"). */
function valor(celula: Celula): CamposBrutos {
  if (typeof celula === "number") {
    const centavos = Math.round(celula * 100);
    return { valor: String(celula), valorEmCentavos: centavos >= 0 ? centavos : null };
  }
  return { valor: celula ?? undefined };
}
