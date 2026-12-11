import type { Provedor, Uso } from "./provedor.ts";

/**
 * O único lugar que fala com a API de um modelo (D10). Formato da OpenAI, que o DeepSeek e o Groq aceitam.
 * Toda chamada tem tempo limite. Os erros 429 e 503 esperam o retry-after (ou um intervalo curto) e tentam de novo.
 */

export type Dependencias = {
  fetch: (url: string, init: RequestInit) => Promise<Response>;
  dormir: (ms: number) => Promise<void>;
  agora: () => Date;
};

export const DEPENDENCIAS_REAIS: Dependencias = {
  fetch: (url, init) => fetch(url, init),
  dormir: (ms) => new Promise((resolver) => setTimeout(resolver, ms)),
  agora: () => new Date(),
};

export const REPETICOES_MAXIMAS = 2;
export const ESPERA_MAXIMA_MS = 60_000;

export type TipoDeErro = "tempo" | "rede" | "limite" | "http" | "resposta";

export class ErroDeModelo extends Error {
  readonly tipo: TipoDeErro;
  readonly status: number | null;
  constructor(tipo: TipoDeErro, mensagem: string, status: number | null = null) {
    super(mensagem);
    this.tipo = tipo;
    this.status = status;
  }
}

export type RespostaDoModelo = { conteudo: string; uso: Uso; tentativas: number };

export async function chamarModelo(p: Provedor, corpo: Record<string, unknown>, deps: Dependencias): Promise<RespostaDoModelo> {
  for (let tentativa = 1; ; tentativa++) {
    let resposta: Response;
    try {
      resposta = await deps.fetch(`${p.url}/chat/completions`, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${p.chave}` },
        body: JSON.stringify({ model: p.modelo, ...corpo }),
        signal: AbortSignal.timeout(p.timeoutMs),
      });
    } catch (erro) {
      throw erroDeRede(erro, p.timeoutMs);
    }

    if (resposta.status === 429 || resposta.status === 503) {
      const espera = esperaDoRetryAfter(resposta.headers.get("retry-after")) ?? 2_000 * tentativa;
      if (tentativa > REPETICOES_MAXIMAS || espera > ESPERA_MAXIMA_MS) {
        throw new ErroDeModelo("limite", `HTTP ${resposta.status} depois de ${tentativa} tentativa(s)`, resposta.status);
      }
      await deps.dormir(espera);
      continue;
    }
    if (!resposta.ok) throw new ErroDeModelo("http", `HTTP ${resposta.status}`, resposta.status);

    let json: unknown;
    try {
      json = await resposta.json();
    } catch (erro) {
      if (ehTempo(erro)) throw erroDeRede(erro, p.timeoutMs);
      throw new ErroDeModelo("resposta", "corpo da resposta não é JSON");
    }
    const corpoResposta = json as { choices?: { message?: { content?: unknown } }[]; usage?: Record<string, unknown> };
    const conteudo = corpoResposta.choices?.[0]?.message?.content;
    // O DeepSeek pode devolver só espaços no modo JSON (guia "JSON Output"): conta como falha.
    if (typeof conteudo !== "string" || conteudo.trim() === "") throw new ErroDeModelo("resposta", "conteúdo vazio");
    return { conteudo, uso: lerUso(corpoResposta.usage), tentativas: tentativa };
  }
}

/** retry-after em segundos (Groq) ou como data HTTP. */
export function esperaDoRetryAfter(valor: string | null): number | null {
  if (!valor) return null;
  const segundos = Number(valor);
  if (Number.isFinite(segundos) && segundos >= 0) return Math.ceil(segundos * 1000);
  const data = Date.parse(valor);
  return Number.isNaN(data) ? null : Math.max(0, data - Date.now());
}

/** DeepSeek: prompt_cache_hit_tokens e prompt_cache_miss_tokens; Groq e OpenAI: prompt_tokens e cached_tokens. */
export function lerUso(usage: Record<string, unknown> | undefined): Uso {
  const n = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
  const detalhes = (usage?.["prompt_tokens_details"] ?? {}) as Record<string, unknown>;
  const cache = n(usage?.["prompt_cache_hit_tokens"] ?? detalhes["cached_tokens"]);
  const semCache = usage?.["prompt_cache_miss_tokens"] !== undefined ? n(usage["prompt_cache_miss_tokens"]) : Math.max(0, n(usage?.["prompt_tokens"]) - cache);
  return { entradaCache: cache, entrada: semCache, saida: n(usage?.["completion_tokens"]) };
}

function ehTempo(erro: unknown): boolean {
  const nome = (erro as { name?: string } | null)?.name;
  return nome === "TimeoutError" || nome === "AbortError";
}

function erroDeRede(erro: unknown, timeoutMs: number): ErroDeModelo {
  return ehTempo(erro) ? new ErroDeModelo("tempo", `sem resposta em ${timeoutMs} ms`) : new ErroDeModelo("rede", "falha de rede");
}
