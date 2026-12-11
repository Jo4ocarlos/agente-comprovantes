import type { Cadastro, Comprovante } from "../../src/dominio/tipos.ts";
import type { Pedido } from "../../src/dominio/pedido.ts";
import { agruparPagamentos, indexarPagamentos } from "../../src/dominio/busca.ts";
import { extrairPedido } from "../../src/dominio/extracao.ts";
import { decidir, type Decisao } from "../../src/dominio/decisao.ts";

/** Cadastro sintético, pequeno, com as situações da política. */
export const CADASTRO: Cadastro = {
  centrosDeCusto: [
    { codigo: "CC-MKT-01", area: "Marketing" },
    { codigo: "CC-RH-02", area: "RH" },
    { codigo: "CC-FIN-01", area: "Finanças" },
  ],
  fornecedores: [
    { nome: "Raiz Engenharia Ltda", nomeNormalizado: "raiz engenharia ltda", cnpj: "99000001000100", centroCustoPadrao: "CC-MKT-01" },
    { nome: "Raiz Engenharia EPP", nomeNormalizado: "raiz engenharia epp", cnpj: "99000002000100", centroCustoPadrao: "CC-FIN-01" },
    { nome: "Orbital Sistemas Ltda", nomeNormalizado: "orbital sistemas ltda", cnpj: "99000003000100", centroCustoPadrao: "CC-MKT-01" },
    { nome: "Folha de pagamento - Colaboradores", nomeNormalizado: "folha de pagamento colaboradores", cnpj: "99000009000100", centroCustoPadrao: "CC-RH-02" },
  ],
  solicitantes: [
    { nome: "Ana Lima", email: "ana.lima@empresa.example", area: "Marketing", idSlack: "U01" },
    { nome: "Rui Melo", email: "rui.melo@empresa.example", area: "RH", idSlack: "U02" },
    { nome: "Téo Dias", email: "teo.dias@empresa.example", area: "Tech", idSlack: "U03" },
    { nome: "Bia Reis", email: "bia.reis@empresa.example", area: "Finanças", idSlack: "U04" },
  ],
};

/** Um comprovante da Raiz Engenharia Ltda, do Marketing; cada teste muda só o que importa. */
export function comprovante(campos: Partial<Comprovante> = {}): Comprovante {
  return {
    protocolo: "PAG2026000001", fornecedor: "Raiz Engenharia Ltda", fornecedorNormalizado: "raiz engenharia ltda",
    cnpj: "99000001000100", data: "2026-03-10", valor: 123456, centroCusto: "CC-MKT-01", forma: "PIX",
    contaFinal: "7654", via: 1, arquivo: "pagamentos_01.xml", posicao: "linha 1", ...campos,
  };
}

export const FOLHA_SETEMBRO = comprovante({
  protocolo: "PAG2026000900", fornecedor: "Folha de pagamento - Colaboradores", fornecedorNormalizado: "folha de pagamento colaboradores",
  cnpj: "99000009000100", data: "2026-09-05", valor: 125472342, centroCusto: "CC-RH-02", arquivo: "folha.txt",
});

/** Roda extração e decisão de um pedido de e-mail (ou do Slack, com idSlack) contra os comprovantes dados. */
export function decidirPedido(texto: string, quem: { email?: string; idSlack?: string }, comprovantes: Comprovante[], data = "2026-11-10", cadastro = CADASTRO): Decisao {
  const pedido: Pedido = { id: "PED-TESTE", canal: quem.idSlack ? "slack" : "email", data, email: quem.email ?? null, idSlack: quem.idSlack ?? null, nome: "", texto };
  const indice = indexarPagamentos(agruparPagamentos(comprovantes));
  return decidir(pedido, extrairPedido(texto, data, cadastro.fornecedores), cadastro, indice);
}

export const ANA_MARKETING = { email: "ana.lima@empresa.example" };
export const RUI_RH = { email: "rui.melo@empresa.example" };
export const TEO_TECH = { email: "teo.dias@empresa.example" };
export const BIA_FINANCAS = { email: "bia.reis@empresa.example" };
