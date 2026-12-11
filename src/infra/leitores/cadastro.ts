import type { Cadastro } from "../../dominio/tipos.ts";
import { normalizarNome } from "../../dominio/normalizacao/nome.ts";
import { normalizarCnpj } from "../../dominio/normalizacao/cnpj.ts";
import { normalizarCentroCusto } from "../../dominio/normalizacao/centro-custo.ts";
import { lerXlsx, type Celula, type Planilha } from "../arquivos/xlsx.ts";

/** Lê centros_de_custo.xlsx: abas centros_de_custo, fornecedores e solicitantes, pelos nomes das colunas. */
export function lerCadastro(bytes: Uint8Array): Cadastro {
  const abas = lerXlsx(bytes);
  const aba = (nome: string): Record<string, string>[] => registros(abas.find((a) => a.nome === nome));

  return {
    centrosDeCusto: aba("centros_de_custo").map((r) => ({ codigo: normalizarCentroCusto(r["codigo"]) ?? "", area: (r["area_dona"] ?? "").trim() })),
    fornecedores: aba("fornecedores").map((r) => ({
      nome: (r["razao_social"] ?? "").trim(),
      nomeNormalizado: normalizarNome(r["razao_social"]) ?? "",
      cnpj: normalizarCnpj(r["cnpj"]),
      centroCustoPadrao: normalizarCentroCusto(r["centro_custo_padrao"]),
    })),
    solicitantes: aba("solicitantes").map((r) => ({
      nome: (r["nome"] ?? "").trim(),
      email: (r["email"] ?? "").trim().toLowerCase(),
      area: (r["area"] ?? "").trim(),
      idSlack: (r["id_slack"] ?? "").trim(),
    })),
  };
}

function registros(aba: Planilha | undefined): Record<string, string>[] {
  if (!aba) return [];
  const [cabecalho = [], ...resto] = aba.linhas;
  const nomes = cabecalho.map((c: Celula) => String(c ?? "").trim().toLowerCase());
  return resto
    .filter((linha) => linha.some((c) => c !== null && String(c).trim() !== ""))
    .map((linha) => Object.fromEntries(nomes.map((nome, i) => [nome, String(linha[i] ?? "")])));
}
