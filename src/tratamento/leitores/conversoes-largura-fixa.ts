/**
 * Lê o valor do TXT de largura fixa: 13 dígitos, em centavos, completados com zeros
 * ("0000000592666" são R$ 5.926,66).
 *
 * Só esse layout guarda o valor assim, por isso a conversão fica junto do leitor (D13).
 * Passado para o normalizarValor, o mesmo texto viraria R$ 592.666,00.
 *
 * Qualquer coisa fora do layout vira null: em branco, negativo ("-000000727004"),
 * com letra ou com espaços no lugar dos zeros. O leitor registra o defeito com o texto original.
 */
export function centavosDeLarguraFixa(texto: string | null | undefined): number | null {
  if (texto == null) return null;
  return /^\d{13}$/.test(texto) ? Number(texto) : null;
}
