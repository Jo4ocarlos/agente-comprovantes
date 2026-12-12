/**
 * Lê o número da via: "1", "2ª via", "2a via", "2º via".
 *
 * O arquivo informado na resposta é o da via mais recente (D11), então a via precisa ser número.
 * Devolve null quando não há número ou quando ele é zero.
 */
export function normalizarVia(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  const partes = /^\s*(\d+)\s*[ªºao°]?\s*(?:via)?\s*$/i.exec(texto);
  if (!partes) return null;
  const via = Number(partes[1]);
  return via >= 1 ? via : null;
}
