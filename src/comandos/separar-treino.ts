/** Uma linha do gabarito de treino (respostas_treino.csv). */
export type RespostaTreino = { id_pedido: string; acao: string; protocolo: string; arquivo: string; motivo: string };

/**
 * O tipo de motivo de uma resposta: a ação e as três primeiras palavras do motivo
 * ("enviar|Pagamento único identificado;", "escalar|Solicitante da área").
 */
export function tipoDeMotivo(r: RespostaTreino): string {
  return `${r.acao}|${r.motivo.replace(/"/g, "").split(/\s+/).slice(0, 3).join(" ")}`;
}

/**
 * Separa o treino em desenvolvimento e medição, por tipo de motivo (D14).
 *
 * Cada tipo manda 1/4 dos casos para a medição; as sobras dos arredondamentos vão para os
 * tipos com a maior fração, até a medição ter exatamente 1/4 do total. Todo tipo com 2 ou
 * mais casos aparece dos dois lados. A ordem dentro do tipo vem de um hash do id: a mesma
 * entrada dá sempre a mesma separação, sem sorteio.
 */
export function separarTreino(respostas: readonly RespostaTreino[], fracao = 0.25): { desenvolvimento: RespostaTreino[]; medicao: RespostaTreino[] } {
  const porTipo = new Map<string, RespostaTreino[]>();
  for (const r of respostas) porTipo.set(tipoDeMotivo(r), [...(porTipo.get(tipoDeMotivo(r)) ?? []), r]);
  const tipos = [...porTipo.keys()].sort();

  const cota = new Map<string, number>();
  for (const t of tipos) {
    const n = porTipo.get(t)?.length ?? 0;
    cota.set(t, n >= 2 ? Math.min(n - 1, Math.max(1, Math.floor(n * fracao))) : 0);
  }
  const alvo = Math.round(respostas.length * fracao);
  const porSobra = [...tipos].sort((a, b) => sobra(b) - sobra(a) || a.localeCompare(b));
  function sobra(t: string): number {
    const n = porTipo.get(t)?.length ?? 0;
    return n * fracao - (cota.get(t) ?? 0);
  }
  let total = [...cota.values()].reduce((a, b) => a + b, 0);
  for (const t of porSobra) {
    if (total >= alvo) break;
    const n = porTipo.get(t)?.length ?? 0;
    if ((cota.get(t) ?? 0) < n - 1) { cota.set(t, (cota.get(t) ?? 0) + 1); total++; }
  }

  const medicao = new Set<string>();
  for (const t of tipos) {
    const ordenados = [...(porTipo.get(t) ?? [])].sort((a, b) => hash(a.id_pedido) - hash(b.id_pedido) || a.id_pedido.localeCompare(b.id_pedido));
    for (const r of ordenados.slice(0, cota.get(t) ?? 0)) medicao.add(r.id_pedido);
  }
  return {
    desenvolvimento: respostas.filter((r) => !medicao.has(r.id_pedido)),
    medicao: respostas.filter((r) => medicao.has(r.id_pedido)),
  };
}

/** FNV-1a de 32 bits: espalha os ids de forma fixa, sem depender de sorteio. */
function hash(texto: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h;
}
