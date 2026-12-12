/**
 * Normaliza o código do centro de custo para "CC-XXX-99" (D15).
 *
 * - "CCMKT01", "MKT-03", "cc-rh-01", "CC-MKT-1": viram "CC-MKT-01", "CC-MKT-03", "CC-RH-01", "CC-MKT-01".
 * - Vazio ou ausente: null. É o único caso de null, e significa AUSENTE:
 *   a política usa o centro de custo padrão do fornecedor (regra 2).
 * - Fora de qualquer padrão: volta como veio (em maiúsculas). Não vai achar no cadastro,
 *   e a política escala. Na dúvida, inexistente, nunca ausente: tratar como ausente daria
 *   o padrão do fornecedor e poderia mandar o comprovante para a área errada.
 *
 * Não consulta o cadastro: código bem formado e inexistente ("CC-FAC-99") passa sem mudança.
 */
export function normalizarCentroCusto(texto: string | null | undefined): string | null {
  if (texto == null) return null;
  const t = texto.trim().toUpperCase();
  if (t === "") return null;

  const partes = /^(?:CC-?)?([A-Z]{2,3})-?(\d{1,2})$/.exec(t);
  if (!partes) return t;

  const [, area = "", numero = ""] = partes;
  return `CC-${area}-${numero.padStart(2, "0")}`;
}
