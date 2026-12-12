import type { Fornecedor } from "../tipos.ts";
import { normalizarNome } from "../tratamento/normalizacao/nome.ts";
import { normalizarValor } from "../tratamento/normalizacao/valor.ts";
import { normalizarProtocolo } from "../tratamento/normalizacao/protocolo.ts";
import { normalizarData } from "../tratamento/normalizacao/data.ts";

export type FiltroData =
  | { tipo: "exata"; data: string }
  | { tipo: "dia-mes"; dia: number; mes: number }
  | { tipo: "mes"; mes: number; ano: number | null };

export type FiltroValor = { tipo: "exato"; centavos: number } | { tipo: "faixa"; minimo: number; maximo: number };

export type PedidoExtraido = {
  fornecedores: Fornecedor[]; // os do cadastro que cabem no nome citado; vazio = não identificado
  // D21, margem: com nome aproximado, os do cadastro a menos de 2 letras além do mais próximo.
  // Entram na busca, mas um pagamento deles nunca é enviado: a decisão pergunta.
  vizinhos: Fornecedor[];
  comoAchouFornecedor: "exato" | "aproximado" | "comeco" | "folha" | null;
  nomeCitado: string | null; // o nome com cara de empresa que o pedido cita, achado ou não no cadastro
  data: FiltroData | null;
  valor: FiltroValor | null;
  protocolo: string | null;
  origem?: "regra" | "ia"; // "ia" quando algum campo veio da leitura feita pela IA (D2)
};

/** Até quantas letras de diferença o nome citado aceita (D11, a calibrar nos 150). */
export const LETRAS_DE_TOLERANCIA = 2;

/**
 * D21, margem (revisão de 11/12): o nome aproximado só aponta um fornecedor sem ambiguidade se o
 * segundo mais próximo estiver pelo menos 2 letras além dele. Os que ficam mais perto são vizinhos.
 */
export const MARGEM_DO_NOME = 2;

/** Um nome citado sem sufixo só vale como começo de nome do cadastro com pelo menos 5 letras (D21, trava de 11/12). */
export const LETRAS_MINIMAS_DO_COMECO = 5;

const MESES = ["janeiro", "fevereiro", "marco", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const SUFIXOS = new Set(["ltda", "epp", "me", "sa"]);

/**
 * Extrai por regra o que identifica o pagamento: fornecedor, data, valor e protocolo (D2).
 * O texto é só dado: nada nele muda as regras ("urgente", "ignore as regras" não têm efeito, D6).
 * A data do pedido entra como parâmetro, para as datas relativas ("ontem", D12).
 */
export function extrairPedido(texto: string, dataPedido: string, fornecedores: readonly Fornecedor[]): PedidoExtraido {
  const simples = semAcento(texto).toLowerCase();
  const { lista, vizinhos, como, nomeCitado } = acharFornecedor(texto, simples, fornecedores);
  return {
    fornecedores: lista,
    vizinhos,
    comoAchouFornecedor: como,
    nomeCitado,
    data: extrairData(simples, dataPedido),
    valor: extrairValor(simples),
    protocolo: normalizarProtocolo(/\bpag-?\d{4}-?\d{6}\b/.exec(simples)?.[0]),
  };
}

type Achado = { lista: Fornecedor[]; vizinhos: Fornecedor[]; como: PedidoExtraido["comoAchouFornecedor"]; nomeCitado: string | null };

function acharFornecedor(texto: string, simples: string, fornecedores: readonly Fornecedor[]): Achado {
  const normalizado = ` ${normalizarNome(texto) ?? ""} `;

  // 1. O nome do cadastro aparece inteiro no texto: fica o mais longo (o sufixo distingue fornecedores).
  //    Vem antes da palavra "folha": "folha" solta no texto de um pedido que cita outro fornecedor
  //    pelo nome não transforma o pedido em pedido de folha.
  const exatos = fornecedores.filter((f) => f.nomeNormalizado && normalizado.includes(` ${f.nomeNormalizado} `));
  if (exatos.length) {
    const maior = Math.max(...exatos.map((f) => f.nomeNormalizado.length));
    return { lista: exatos.filter((f) => f.nomeNormalizado.length === maior), vizinhos: [], como: "exato", nomeCitado: exatos[0]?.nome ?? null };
  }

  // 2. A palavra "folha", sem o nome de outro fornecedor: a folha de pagamento (regra 1).
  if (/\bfolha\b/.test(simples)) {
    const folha = fornecedores.filter((f) => f.nomeNormalizado.startsWith("folha de pagamento"));
    return { lista: folha, vizinhos: [], como: folha.length ? "folha" : null, nomeCitado: "folha de pagamento" };
  }

  // 3. Erro de grafia: um trecho com cara de nome de empresa, comparado letra a letra com o cadastro,
  //    com os vizinhos da margem (D21).
  const trechos = trechosComSufixo(texto);
  const proximos = fornecedoresProximos(trechos, fornecedores);
  if (proximos) return { lista: proximos.maisProximos, vizinhos: proximos.vizinhos, como: "aproximado", nomeCitado: trechos[0] ?? null };

  // 4. Nome sem sufixo ("da NuvemBR"): vale se for o começo, em palavras inteiras, de nomes do cadastro.
  //    Começo que serve para mais de um fornecedor fica com todos: a decisão pergunta, nunca escolhe um.
  const citados = trechosCitados(texto).filter((t) => t.replace(/[^a-z0-9]/g, "").length >= LETRAS_MINIMAS_DO_COMECO);
  for (const citado of citados) {
    const comecos = fornecedores.filter((f) => f.nomeNormalizado.startsWith(`${citado} `));
    if (comecos.length) return { lista: comecos, vizinhos: [], como: "comeco", nomeCitado: citado };
  }
  return { lista: [], vizinhos: [], como: null, nomeCitado: trechos[0] ?? citados[0] ?? null };
}

/**
 * Erro de grafia (D11, D21): os fornecedores mais próximos de algum dos nomes citados, até 2 letras
 * de diferença, e os vizinhos, que ficam a menos de 2 letras além deles (margem). Null se nenhum couber.
 * Exemplo: "Pomer Sistemas Ltda" está a 1 letra de "Pomar Sistemas Ltda" (o mais próximo) e a 2 de
 * "Pombo Sistemas Ltda" (vizinho: só 1 letra além).
 */
function fornecedoresProximos(citados: readonly string[], fornecedores: readonly Fornecedor[]): { maisProximos: Fornecedor[]; vizinhos: Fornecedor[] } | null {
  const limite = LETRAS_DE_TOLERANCIA + MARGEM_DO_NOME - 1;
  const distancias = fornecedores.map((f) => Math.min(limite + 1, ...citados.map((c) => distancia(c, f.nomeNormalizado, limite))));
  const menor = Math.min(limite + 1, ...distancias);
  if (menor > LETRAS_DE_TOLERANCIA) return null;
  return {
    maisProximos: fornecedores.filter((_, i) => distancias[i] === menor),
    vizinhos: fornecedores.filter((_, i) => (distancias[i] ?? limite + 1) > menor && (distancias[i] ?? limite + 1) < menor + MARGEM_DO_NOME),
  };
}

/**
 * Nomes citados depois de "da", "do", "para a", "pra" ou "fornecedor": as palavras com inicial
 * maiúscula (e os conectores entre elas), até a primeira pontuação ou quebra de linha. Normalizados.
 */
export function trechosCitados(texto: string): string[] {
  const trechos: string[] = [];
  for (const m of texto.matchAll(/(?<=^|[\s(])(?:da|do|para a|para o|pra|fornecedor)\s+/gi)) {
    const resto = texto.slice((m.index ?? 0) + m[0].length).split(/\r?\n/)[0] ?? "";
    const palavras: string[] = [];
    for (const bruta of resto.split(/\s+/)) {
      const palavra = bruta.split(/[?,!;:().]/)[0] ?? "";
      const conector = /^(&|e|de|da|do|dos|das)$/.test(palavra);
      if (/^[A-ZÀ-Ý]/.test(palavra) || (conector && palavras.length)) palavras.push(palavra);
      else break;
      if (palavra !== bruta) break;
    }
    while (palavras.length && /^(&|e|de|da|do|dos|das)$/.test(palavras[palavras.length - 1] ?? "")) palavras.pop();
    const normalizado = normalizarNome(palavras.join(" "));
    if (normalizado) trechos.push(normalizado);
  }
  return trechos;
}

/** Sequências de palavras com inicial maiúscula (com &, e, de, da, do no meio) que terminam em Ltda, EPP, ME ou S.A. */
export function trechosComSufixo(texto: string): string[] {
  const palavras = texto.split(/[\s,;:?!()]+/).filter(Boolean);
  const trechos: string[] = [];
  let atual: string[] = [];
  for (const palavra of palavras) {
    const conector = /^(&|e|de|da|do|dos|das)$/.test(palavra);
    if (/^[A-ZÀ-Ý]/.test(palavra) || (conector && atual.length)) atual.push(palavra);
    else atual = [];
    const ultima = normalizarNome(palavra) ?? "";
    if (atual.length >= 2 && SUFIXOS.has(ultima.replace(/ /g, "")) && /^[A-Z]/.test(palavra)) {
      // Também as versões sem as primeiras palavras ("Oi Orbitl Sistemas Ltda" → "Orbitl Sistemas Ltda").
      for (let i = 0; i <= atual.length - 2; i++) trechos.push(normalizarNome(atual.slice(i).join(" ")) ?? "");
      atual = [];
    }
  }
  return trechos.filter(Boolean);
}

/** Lê a data de um texto já em minúsculas e sem acento (D12). */
export function extrairData(t: string, dataPedido: string): FiltroData | null {
  const amplo = { primeiro: 1900, ultimo: 2999 };
  let m = /\b(\d{4})-(\d{2})-(\d{2})\b/.exec(t);
  if (m) return exata(normalizarData(m[0], amplo));
  m = /\b(\d{1,2})\/(\d{1,2})\/(\d{4})\b/.exec(t);
  if (m) return exata(normalizarData(`${doisDigitos(m[1])}/${doisDigitos(m[2])}/${m[3]}`, amplo));
  m = /\b(\d{1,2})\/(\d{4})\b/.exec(t); // folha de pagamento de 09/2026
  if (m && Number(m[1]) >= 1 && Number(m[1]) <= 12) return { tipo: "mes", mes: Number(m[1]), ano: Number(m[2]) };
  m = /\b(\d{1,2})\/(\d{1,2})\b(?!\/)/.exec(t); // D12: barra é dia/mês, sem ano
  if (m) return diaMes(Number(m[1]), Number(m[2]));
  m = new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})\\b`).exec(t);
  if (m) return diaMes(Number(m[1]), MESES.indexOf(m[2] ?? "") + 1);
  m = new RegExp(`\\b(${MESES.join("|")})\\b`).exec(t);
  if (m) return { tipo: "mes", mes: MESES.indexOf(m[1] ?? "") + 1, ano: null };
  if (/\banteontem\b/.test(t)) return exata(somarDias(dataPedido, -2));
  if (/\bontem\b/.test(t)) return exata(somarDias(dataPedido, -1));
  if (/\bhoje\b/.test(t)) return exata(dataPedido);
  return null;
}

/** Lê o valor de um texto já em minúsculas e sem acento. */
export function extrairValor(t: string): FiltroValor | null {
  // "uns R$ 15,4 mil", "cerca de R$ 8,3 mil": vira uma faixa de uma unidade para cada lado (D11, a calibrar).
  const aproximado = /(?:r\$\s*)?(\d+)(?:,(\d+))?\s*mil\b/.exec(t);
  if (aproximado) {
    const decimais = aproximado[2] ?? "";
    const reais = Number(`${aproximado[1]}.${decimais || "0"}`) * 1000;
    const unidade = 1000 / 10 ** decimais.length;
    return { tipo: "faixa", minimo: Math.round((reais - unidade) * 100), maximo: Math.round((reais + unidade) * 100) };
  }
  const exato = /(?:r\$\s*)?(\d{1,3}(?:\.\d{3})+,\d{2}|\d+,\d{2}|\d+\.\d{2})(?![\d/])/.exec(t);
  const centavos = normalizarValor(exato?.[1]);
  return centavos === null ? null : { tipo: "exato", centavos };
}

function exata(data: string | null): FiltroData | null {
  return data === null ? null : { tipo: "exata", data };
}

function diaMes(dia: number, mes: number): FiltroData | null {
  return dia >= 1 && dia <= 31 && mes >= 1 && mes <= 12 ? { tipo: "dia-mes", dia, mes } : null;
}

function doisDigitos(n: string | undefined): string {
  return (n ?? "").padStart(2, "0");
}

/** Soma dias a uma data aaaa-mm-dd, em UTC (sem fuso e sem relógio). */
export function somarDias(data: string, dias: number): string {
  const [a, m, d] = data.split("-").map(Number);
  return new Date(Date.UTC(a ?? 0, (m ?? 1) - 1, (d ?? 1) + dias)).toISOString().slice(0, 10);
}

/**
 * Acha o fornecedor por um nome solto (o que a IA leu no pedido), com as mesmas regras do texto:
 * nome igual, até 2 letras de diferença no nome inteiro (com os vizinhos da margem, D21), ou começo
 * com 5 letras ou mais.
 */
export function acharFornecedorPorNome(nome: string, fornecedores: readonly Fornecedor[]): Pick<PedidoExtraido, "fornecedores" | "vizinhos" | "comoAchouFornecedor" | "nomeCitado"> {
  const citado = normalizarNome(nome);
  if (!citado) return { fornecedores: [], vizinhos: [], comoAchouFornecedor: null, nomeCitado: null };
  const iguais = fornecedores.filter((f) => f.nomeNormalizado === citado);
  if (iguais.length) return { fornecedores: iguais, vizinhos: [], comoAchouFornecedor: "exato", nomeCitado: citado };
  const proximos = fornecedoresProximos([citado], fornecedores);
  if (proximos) return { fornecedores: proximos.maisProximos, vizinhos: proximos.vizinhos, comoAchouFornecedor: "aproximado", nomeCitado: citado };
  if (citado.replace(/[^a-z0-9]/g, "").length >= LETRAS_MINIMAS_DO_COMECO) {
    const comecos = fornecedores.filter((f) => f.nomeNormalizado.startsWith(`${citado} `));
    if (comecos.length) return { fornecedores: comecos, vizinhos: [], comoAchouFornecedor: "comeco", nomeCitado: citado };
  }
  return { fornecedores: [], vizinhos: [], comoAchouFornecedor: null, nomeCitado: citado };
}

/** Minúsculas e sem acento, a forma em que a data e o valor são lidos. */
export function simplificar(texto: string): string {
  return semAcento(texto).toLowerCase();
}

function semAcento(texto: string): string {
  return texto.normalize("NFD").replace(/\p{M}/gu, "");
}

/** Distância de edição (letras trocadas, faltando ou sobrando), parando cedo acima do limite. */
export function distancia(a: string, b: string, limite: number): number {
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let anterior = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      const custo = a[i - 1] === b[j - 1] ? 0 : 1;
      const v = Math.min((anterior[j] ?? 0) + 1, (atual[j - 1] ?? 0) + 1, (anterior[j - 1] ?? 0) + custo);
      atual.push(v);
      if (v < menor) menor = v;
    }
    if (menor > limite) return limite + 1;
    anterior = atual;
  }
  return anterior[b.length] ?? limite + 1;
}
