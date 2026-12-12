/**
 * Normaliza o nome de um fornecedor para comparação (D11, passo 1).
 *
 * Tira acento e cedilha, passa para minúsculas, remove pontos ("S.A." vira "sa"),
 * troca outros sinais por espaço e deixa um espaço só entre as palavras.
 *
 * O "&" é mantido, com um espaço de cada lado: cadastro, comprovantes e pedidos escrevem "&".
 * O sufixo da empresa (Ltda, EPP, S.A.) também é mantido: no cadastro há fornecedores
 * diferentes que só se distinguem por ele. Ignorar o sufixo é decisão da busca.
 *
 * Devolve null quando não há nome.
 */
export function normalizarNome(texto: string | null | undefined): string | null {
  if (texto == null) return null;

  const normalizado = texto
    .normalize("NFD")
    .replace(/\p{M}/gu, "") // marcas de acento e cedilha, separadas pelo NFD
    .toLowerCase()
    .replaceAll("&", " & ")
    .replaceAll(".", "")
    .replace(/[^a-z0-9& ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return normalizado === "" ? null : normalizado;
}
