import { existsSync } from "node:fs";
import { join, resolve } from "node:path";
import type { JanelaDeAnos } from "../tratamento/normalizacao/data.ts";

/**
 * Anos aceitos para a data de um pagamento (D17). Os pedidos são de 2026; o ano anterior
 * também vale, porque um pedido pode citar um pagamento do ano anterior (D12).
 * Fica aqui, num lugar só, e entra no domínio como parâmetro.
 */
export const JANELA_DE_ANOS: JanelaDeAnos = { primeiro: 2025, ultimo: 2026 };

/** Pasta da base: o zip pode ser extraído direto em dados/ ou numa subpasta base_candidato/. */
export function pastaDaBase(raiz = process.cwd()): string {
  const candidatas = [join(raiz, "dados"), join(raiz, "dados", "base_candidato"), join(raiz, "dados", "base_candidato", "base_candidato")];
  const achada = candidatas.find((pasta) => existsSync(join(pasta, "comprovantes")));
  if (!achada) throw new Error("Base não encontrada: coloque o conteúdo de base_candidato.zip em dados/ (ver README).");
  return resolve(achada);
}
