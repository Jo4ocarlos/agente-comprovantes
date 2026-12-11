import type { Pedido } from "./pedido.ts";
import type { Decisao } from "./decisao.ts";
import type { Pagamento } from "./busca.ts";
import { redigirResposta } from "./resposta.ts";

/** Colunas do predicoes.csv, na ordem e com os nomes do CSV de treino (D9). */
export const COLUNAS_PREDICAO = ["id_pedido", "acao", "protocolo", "arquivo", "motivo", "resposta_rascunho"] as const;

/** Quantos candidatos a coluna protocolo lista antes do "...", como no treino (D9). */
export const CANDIDATOS_LISTADOS = 6;

/**
 * Uma linha do predicoes.csv (D9):
 * - pagamento identificado (ao enviar e ao escalar por permissão): o protocolo e o arquivo da via mais recente;
 * - vários pagamentos possíveis: os protocolos candidatos, sem arquivo;
 * - nos outros casos, protocolo e arquivo vazios.
 */
export function linhaDePredicao(pedido: Pedido, d: Decisao, resposta: string = redigirResposta(d)): string[] {
  const c = d.comprovante;
  const protocolo = c ? formatarProtocolo(c.protocolo) : listarCandidatos(d.candidatos);
  return [pedido.id, d.acao, protocolo, c?.arquivo ?? "", d.motivo, resposta];
}

/**
 * Os candidatos no formato do treino: em ordem crescente, separados por " | ", no máximo 6 e
 * depois "...". Pagamento sem protocolo legível não tem o que listar e fica de fora.
 */
export function listarCandidatos(candidatos: readonly Pagamento[]): string {
  const protocolos = [...new Set(candidatos.map((p) => formatarProtocolo(p.protocolo)).filter(Boolean))].sort();
  const listados = protocolos.length > CANDIDATOS_LISTADOS ? [...protocolos.slice(0, CANDIDATOS_LISTADOS), "..."] : protocolos;
  return listados.join(" | ");
}

/** "PAG2026054965" para "PAG-2026-054965", o formato do gabarito. */
export function formatarProtocolo(protocolo: string | null): string {
  const m = /^PAG(\d{4})(\d{6})$/.exec(protocolo ?? "");
  return m ? `PAG-${m[1]}-${m[2]}` : "";
}
