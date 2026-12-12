/**
 * Normaliza o protocolo para "PAG" + 10 dígitos, sem hífen ("PAG-2026-009387" vira "PAG2026009387").
 *
 * O protocolo agrupa as vias de um pagamento (D11). Por isso, o que não tem a forma
 * de protocolo vira null: uma coluna trocada ("CC-RH-03") ou colada com a data
 * ("PAG-2026-0312012026-03-05") viraria uma chave falsa e juntaria pagamentos diferentes.
 */
export function normalizarProtocolo(texto: string | null | undefined): string | null {
  if (texto == null) return null;
  const semHifen = texto.trim().toUpperCase().replaceAll("-", "");
  return /^PAG\d{10}$/.test(semHifen) ? semHifen : null;
}
