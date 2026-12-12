import type { Cadastro, Solicitante } from "../tipos.ts";
import type { Pagamento } from "./busca.ts";
import { normalizarNome } from "../tratamento/normalizacao/nome.ts";

/** Regra 1: a folha é o centro de custo CC-RH-02 e só vai para RH ou Finanças. */
export const CENTRO_DE_CUSTO_DA_FOLHA = "CC-RH-02";
export const AREAS_DA_FOLHA = ["RH", "Finanças"];

export type Permissao =
  | { permitido: true; centroCusto: string; areaDona: string; folha: boolean; usouPadrao: boolean }
  | { permitido: false; tipo: "folha" | "area" | "area-vazia" | "cc-inexistente" | "cc-desconhecido" | "cc-divergente"; motivo: string; centroCusto: string | null };

/**
 * Confere se o solicitante pode receber o comprovante (regras 1 e 2, D15).
 * A área do solicitante vem sempre do cadastro (D3), nunca do texto do pedido.
 */
export function conferirPermissao(p: Pagamento, solicitante: Solicitante, cadastro: Cadastro): Permissao {
  // Área vazia nunca concede permissão: vazio igual a vazio não é a mesma área.
  if (!mesmaArea(solicitante.area)) {
    return { permitido: false, tipo: "area-vazia", centroCusto: null, motivo: "Solicitante sem área no cadastro; não há como conferir a permissão." };
  }
  const codigos = [...new Set(p.registros.map((r) => r.centroCusto).filter((c): c is string => c !== null))];
  if (codigos.length > 1) {
    return { permitido: false, tipo: "cc-divergente", centroCusto: null, motivo: `As vias do pagamento trazem centros de custo diferentes (${codigos.join(", ")}); conferir.` };
  }

  // D15: centro de custo ausente usa o padrão do fornecedor (regra 2).
  let centroCusto = codigos[0] ?? null;
  const usouPadrao = centroCusto === null;
  if (centroCusto === null) centroCusto = padraoDoFornecedor(p, cadastro);
  if (centroCusto === null) {
    return { permitido: false, tipo: "cc-desconhecido", centroCusto: null, motivo: "Comprovante sem centro de custo e fornecedor sem centro de custo padrão no cadastro." };
  }

  // D15: centro de custo inexistente no cadastro escala (dado inconsistente, não falha do agente).
  const cc = cadastro.centrosDeCusto.find((c) => c.codigo === centroCusto);
  if (!cc) {
    return { permitido: false, tipo: "cc-inexistente", centroCusto, motivo: `Dado inconsistente: o centro de custo ${centroCusto} do comprovante não existe no cadastro.` };
  }

  if (!mesmaArea(cc.area)) {
    return { permitido: false, tipo: "area-vazia", centroCusto, motivo: `Dado inconsistente: o centro de custo ${centroCusto} está sem área dona no cadastro.` };
  }

  const area = mesmaArea(solicitante.area);
  if (centroCusto === CENTRO_DE_CUSTO_DA_FOLHA) {
    if (AREAS_DA_FOLHA.some((a) => mesmaArea(a) === area)) return { permitido: true, centroCusto, areaDona: cc.area, folha: true, usouPadrao };
    return { permitido: false, tipo: "folha", centroCusto, motivo: "Folha: solicitante não é de RH ou Finanças." };
  }
  if (mesmaArea(cc.area) === area) return { permitido: true, centroCusto, areaDona: cc.area, folha: false, usouPadrao };
  return {
    permitido: false, tipo: "area", centroCusto,
    motivo: `Solicitante da área ${solicitante.area}; o centro de custo ${centroCusto} pertence a ${cc.area}.`,
  };
}

function padraoDoFornecedor(p: Pagamento, cadastro: Cadastro): string | null {
  for (const r of p.registros) {
    const f = cadastro.fornecedores.find((f) => (r.cnpj !== null && f.cnpj === r.cnpj) || (r.cnpj === null && r.fornecedorNormalizado !== null && f.nomeNormalizado === r.fornecedorNormalizado));
    if (f?.centroCustoPadrao) return f.centroCustoPadrao;
  }
  return null;
}

function mesmaArea(area: string): string {
  return normalizarNome(area) ?? "";
}
