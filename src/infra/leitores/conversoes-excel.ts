import { normalizarData, type JanelaDeAnos } from "../../dominio/normalizacao/data.ts";

const MS_POR_DIA = 86_400_000;
/** O dia 0 do Excel, já descontado o falso 29/02/1900 (vale para datas depois de março de 1900). */
const BASE_DO_EXCEL = Date.UTC(1899, 11, 30);

/**
 * Converte o número de série de data do Excel (46042) para "aaaa-mm-dd" (2026-01-20).
 *
 * Só o leitor de Excel usa esta conversão, por isso ela fica aqui e não no domínio (D13).
 * A fração do número (a hora) é descartada. A conta é em UTC, sem fuso.
 * A data passa depois pela mesma janela de anos da normalizarData.
 */
export function dataDeSerialExcel(numero: number, janela: JanelaDeAnos): string | null {
  if (!Number.isFinite(numero) || numero < 1) return null;
  const dias = Math.floor(numero);
  const anoMesDia = new Date(BASE_DO_EXCEL + dias * MS_POR_DIA).toISOString().slice(0, 10);
  return normalizarData(anoMesDia, janela);
}
