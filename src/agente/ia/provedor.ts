import { existsSync } from "node:fs";

/** Preço em US$ por milhão de tokens, no horário de pico (preço cheio). */
export type Precos = { entradaCache: number; entrada: number; saida: number };

/**
 * Um provedor de modelo no formato da API da OpenAI. Nome do modelo, chave e preços vêm do .env;
 * aqui só fica o que é do provedor (URL, opções da documentação, regra de horário de pico).
 */
export type Provedor = {
  nome: "deepseek" | "groq";
  url: string;
  chave: string;
  modelo: string;
  precos: Precos;
  descontoForaDoPico: boolean; // DeepSeek: metade do preço fora do pico
  formatoJson: "objeto" | "esquema"; // DeepSeek: json_object; Groq: json_schema estrito
  opcoes: Record<string, unknown>; // campos extras do corpo da chamada
  timeoutMs: number;
  intervaloMinimoMs: number; // espaço entre chamadas, para caber no limite por minuto
};

export const TIMEOUT_PADRAO_MS = 30_000;

/**
 * Monta os provedores a partir do ambiente. Lê o .env, se existir, sem sobrescrever variáveis
 * já definidas. Nunca imprime nem registra chaves.
 */
export function provedoresDoAmbiente(caminhoEnv = ".env", ambiente: NodeJS.ProcessEnv = process.env): { deepseek: Provedor | null; groq: Provedor | null; faltando: string[] } {
  if (ambiente === process.env && existsSync(caminhoEnv)) process.loadEnvFile(caminhoEnv);
  const faltando: string[] = [];
  const texto = (nome: string): string => {
    const v = ambiente[nome]?.trim();
    if (!v) faltando.push(nome);
    return v ?? "";
  };
  const numero = (nome: string, padrao?: number): number => {
    const v = ambiente[nome]?.trim();
    if (!v) {
      if (padrao === undefined) faltando.push(nome);
      return padrao ?? Number.NaN;
    }
    const n = Number(v.replace(",", "."));
    if (!Number.isFinite(n) || n < 0) faltando.push(nome);
    return n;
  };

  const antes = faltando.length;
  const deepseek: Provedor = {
    nome: "deepseek",
    url: "https://api.deepseek.com",
    chave: texto("DEEPSEEK_API_KEY"),
    modelo: texto("DEEPSEEK_MODEL"),
    // Sem preço não há como registrar o custo nem respeitar o teto: por isso são obrigatórios.
    precos: { entradaCache: numero("DEEPSEEK_PRECO_ENTRADA_CACHE"), entrada: numero("DEEPSEEK_PRECO_ENTRADA"), saida: numero("DEEPSEEK_PRECO_SAIDA") },
    descontoForaDoPico: true,
    formatoJson: "objeto",
    opcoes: { thinking: { type: "disabled" } }, // guia "Thinking Mode": o modo pensando vem ligado por padrão
    timeoutMs: TIMEOUT_PADRAO_MS,
    intervaloMinimoMs: 0,
  };
  const deepseekOk = faltando.length === antes;

  const antesGroq = faltando.length;
  const groq: Provedor = {
    nome: "groq",
    url: "https://api.groq.com/openai/v1",
    chave: texto("GROQ_API_KEY"),
    modelo: texto("GROQ_MODEL"),
    // Camada gratuita: custo zero, a menos que o .env diga outro preço.
    precos: { entradaCache: numero("GROQ_PRECO_ENTRADA_CACHE", 0), entrada: numero("GROQ_PRECO_ENTRADA", 0), saida: numero("GROQ_PRECO_SAIDA", 0) },
    descontoForaDoPico: false,
    formatoJson: "esquema",
    opcoes: { reasoning_effort: "low", include_reasoning: false },
    timeoutMs: TIMEOUT_PADRAO_MS,
    // 30 chamadas e 8 mil tokens por minuto, divididos com outro projeto: uma chamada a cada 6 s.
    intervaloMinimoMs: 6_000,
  };
  const groqOk = faltando.length === antesGroq;

  return { deepseek: deepseekOk ? deepseek : null, groq: groqOk ? groq : null, faltando };
}

/**
 * DeepSeek: pico das 01h às 04h e das 06h às 10h UTC, de segunda a sexta; fora disso, metade do
 * preço, e o fim de semana é todo fora do pico (página de preços, lida em 11/12/2026).
 * Os feriados chineses, também fora do pico, não entram: o custo registrado pode sair maior, nunca menor.
 */
export function emHorarioDePico(quando: Date): boolean {
  const dia = quando.getUTCDay();
  if (dia === 0 || dia === 6) return false;
  const hora = quando.getUTCHours();
  return (hora >= 1 && hora < 4) || (hora >= 6 && hora < 10);
}

export type Uso = { entradaCache: number; entrada: number; saida: number };

/**
 * O máximo que uma chamada pode custar, antes de ela sair (teto de gasto, D10): a preço de pico,
 * toda a entrada sem cache e a saída no limite de tokens. A entrada é contada em bytes das
 * mensagens: cada token cobre pelo menos um byte, então a conta nunca fica abaixo da real.
 * Sem limite de saída no corpo, não há pior caso: devolve infinito, e a chamada não sai.
 */
export function piorCustoDaChamada(p: Provedor, corpo: Record<string, unknown>): number {
  const entrada = Buffer.byteLength(JSON.stringify(corpo["messages"] ?? []), "utf8");
  const saida = Number(corpo["max_tokens"] ?? corpo["max_completion_tokens"]);
  if (!Number.isFinite(saida) || saida <= 0) return Number.POSITIVE_INFINITY;
  return (entrada * p.precos.entrada + saida * p.precos.saida) / 1_000_000;
}

export function custoDaChamada(p: Provedor, uso: Uso, quando: Date): number {
  const fator = p.descontoForaDoPico && !emHorarioDePico(quando) ? 0.5 : 1;
  return ((uso.entradaCache * p.precos.entradaCache + uso.entrada * p.precos.entrada + uso.saida * p.precos.saida) / 1_000_000) * fator;
}
