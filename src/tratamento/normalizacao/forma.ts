import type { Forma } from "../../tipos.ts";

/**
 * Normaliza a forma de pagamento: "Transferência PIX", "pix" → PIX; "Transf. TED" → TED;
 * "Bol.", "boleto bancário" → BOLETO. O que não for reconhecido vira null.
 */
export function normalizarForma(texto: string | null | undefined): Forma | null {
  if (texto == null) return null;
  const t = texto.toLowerCase();
  if (/\bpix\b/.test(t)) return "PIX";
  if (/\bted\b/.test(t)) return "TED";
  if (/\bbol/.test(t)) return "BOLETO";
  return null;
}
