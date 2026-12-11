import type { Pedido } from "./pedido.ts";
import type { Decisao } from "./decisao.ts";
import { redigirResposta } from "./resposta.ts";

/** Colunas do predicoes.csv (D9). */
export const COLUNAS_PREDICAO = ["id_pedido", "acao", "protocolo", "arquivo", "justificativa", "motivo", "resposta_rascunho"] as const;

/**
 * Uma linha do predicoes.csv. Protocolo e arquivo vão preenchidos quando o pagamento foi
 * identificado: ao enviar e ao escalar por permissão (o financeiro vê de qual pagamento se trata).
 */
export function linhaDePredicao(pedido: Pedido, d: Decisao, resposta: string = redigirResposta(d)): string[] {
  const c = d.comprovante;
  return [pedido.id, d.acao, formatarProtocolo(c?.protocolo ?? null), c?.arquivo ?? "", d.motivo, d.motivo, resposta];
}

/** "PAG2026054965" para "PAG-2026-054965", o formato do gabarito. */
export function formatarProtocolo(protocolo: string | null): string {
  const m = /^PAG(\d{4})(\d{6})$/.exec(protocolo ?? "");
  return m ? `PAG-${m[1]}-${m[2]}` : "";
}
