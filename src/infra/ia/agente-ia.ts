import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { mascararParaIa, validarExtracaoIa, validarRascunho, type CamposDaResposta, type ExtracaoIa } from "../../dominio/ia.ts";
import { chamarModelo, ErroDeModelo, type Dependencias } from "./cliente.ts";
import { custoDaChamada, emHorarioDePico, piorCustoDaChamada, type Provedor } from "./provedor.ts";
import { corpoDeExtracao, corpoDeRascunho } from "./mensagens.ts";

export type Tarefa = "extracao" | "rascunho";
export type Degrau = "deepseek" | "groq" | "texto-modelo" | "nenhum";

/** Uma linha do registro de chamadas: o que aconteceu, com quem, quanto custou. Nunca a chave nem o texto. */
export type LinhaDoRegistro = {
  quandoUtc: string;
  idPedido: string;
  tarefa: Tarefa;
  degrau: Degrau;
  modelo: string;
  resultado: "ok" | "falha" | "cache" | "pulado";
  erro: string;
  tentativasHttp: number;
  tokensEntradaCache: number;
  tokensEntrada: number;
  tokensSaida: number;
  custoUsd: number;
  periodo: "pico" | "fora-do-pico" | "";
  duracaoMs: number;
};

export interface Cache {
  ler(chave: string): unknown;
  gravar(chave: string, valor: unknown): void;
}

/** Cache em arquivos, um por chamada bem-sucedida: rodar de novo não paga de novo e dá o mesmo resultado (D10). */
export class CacheEmPasta implements Cache {
  private readonly pasta: string;
  constructor(pasta: string) {
    this.pasta = pasta;
    mkdirSync(pasta, { recursive: true });
  }
  ler(chave: string): unknown {
    const arquivo = join(this.pasta, `${chave}.json`);
    return existsSync(arquivo) ? JSON.parse(readFileSync(arquivo, "utf8")) : undefined;
  }
  gravar(chave: string, valor: unknown): void {
    writeFileSync(join(this.pasta, `${chave}.json`), JSON.stringify(valor), "utf8");
  }
}

export class CacheEmMemoria implements Cache {
  readonly itens = new Map<string, unknown>();
  ler(chave: string): unknown {
    return this.itens.get(chave);
  }
  gravar(chave: string, valor: unknown): void {
    this.itens.set(chave, valor);
  }
}

export type OpcoesDoAgente = {
  deepseek: Provedor | null;
  groq: Provedor | null;
  cache: Cache;
  dependencias: Dependencias;
  tetoUsd: number; // teto de gasto do principal; passou dele, o principal não é chamado (D10)
  forcarFalha?: ReadonlySet<string>; // só para teste: provedores tratados como fora do ar
};

/**
 * A cascata da D10:
 * - extração: DeepSeek, depois Groq; os dois falhando, devolve null e o código escala;
 * - rascunho: só DeepSeek; falhando, devolve null e o código usa o texto-modelo. O Groq nunca redige.
 * A saída de cada modelo é validada pelo domínio; saída inválida conta como falha.
 */
export class AgenteDeIa {
  readonly registro: LinhaDoRegistro[] = [];
  private gastoDoPrincipal = 0; // inclui o pior custo das chamadas que podem ter sido cobradas sem resposta
  private reservado = 0; // pior custo das chamadas ao principal que estão no ar
  private readonly livreEm = new Map<string, number>();
  private readonly opcoes: OpcoesDoAgente;

  constructor(opcoes: OpcoesDoAgente) {
    this.opcoes = opcoes;
  }

  get gastoUsd(): number {
    return this.registro.reduce((soma, l) => soma + l.custoUsd, 0);
  }

  async extrair(idPedido: string, texto: string): Promise<{ extracao: ExtracaoIa | null; degrau: Degrau }> {
    const mascarado = mascararParaIa(texto);
    const provedores = [this.opcoes.deepseek, this.opcoes.groq].filter((p): p is Provedor => p !== null);
    const resultado = await this.cascata(provedores, "extracao", idPedido, (p) => corpoDeExtracao(p, mascarado), validarExtracaoIa);
    return resultado ? { extracao: resultado.valor, degrau: resultado.degrau } : { extracao: null, degrau: "nenhum" };
  }

  async redigir(idPedido: string, campos: CamposDaResposta): Promise<{ texto: string | null; degrau: Degrau }> {
    const provedores = this.opcoes.deepseek ? [this.opcoes.deepseek] : [];
    const validar = (json: unknown): string | null => {
      const r = json as { resposta?: unknown } | null;
      return typeof r === "object" && r !== null && Object.keys(r).length === 1 ? validarRascunho(r.resposta, campos) : null;
    };
    const resultado = await this.cascata(provedores, "rascunho", idPedido, (p) => corpoDeRascunho(p, campos), validar);
    return resultado ? { texto: resultado.valor, degrau: resultado.degrau } : { texto: null, degrau: "texto-modelo" };
  }

  private async cascata<T>(provedores: Provedor[], tarefa: Tarefa, idPedido: string, corpo: (p: Provedor) => Record<string, unknown>, validar: (json: unknown) => T | null): Promise<{ valor: T; degrau: Degrau } | null> {
    const forcados = this.opcoes.forcarFalha ?? new Set<string>();
    // 1. Cache: qualquer degrau que já respondeu bem a este pedido serve, e a resposta não muda entre rodadas.
    for (const p of provedores) {
      if (forcados.has(p.nome)) continue;
      const guardado = this.opcoes.cache.ler(chaveDoCache(tarefa, idPedido, p, corpo(p)));
      const valor = guardado === undefined ? null : validar(guardado);
      if (valor !== null) {
        this.registrar({ idPedido, tarefa, p, resultado: "cache", erro: "" });
        return { valor, degrau: p.nome };
      }
    }
    // 2. Chamadas, na ordem da cascata.
    for (const p of provedores) {
      const valor = await this.tentar(p, tarefa, idPedido, corpo(p), validar);
      if (valor !== null) return { valor, degrau: p.nome };
    }
    return null;
  }

  private async tentar<T>(p: Provedor, tarefa: Tarefa, idPedido: string, corpo: Record<string, unknown>, validar: (json: unknown) => T | null): Promise<T | null> {
    if (this.opcoes.forcarFalha?.has(p.nome)) {
      this.registrar({ idPedido, tarefa, p, resultado: "falha", erro: "falha forçada para teste" });
      return null;
    }
    // Teto de gasto (D10): antes de sair, a chamada reserva o pior custo possível dela. Com várias
    // chamadas em paralelo, as que estão no ar já contam, e o gasto nunca passa do teto.
    const principal = p === this.opcoes.deepseek;
    const reserva = principal ? piorCustoDaChamada(p, corpo) : 0;
    if (principal && this.gastoDoPrincipal + this.reservado + reserva > this.opcoes.tetoUsd) {
      this.registrar({ idPedido, tarefa, p, resultado: "pulado", erro: `teto de gasto de US$ ${this.opcoes.tetoUsd} atingido` });
      return null;
    }
    this.reservado += reserva;
    await this.esperarVez(p);
    const deps = this.opcoes.dependencias;
    const inicio = deps.agora();
    try {
      const resposta = await chamarModelo(p, corpo, deps);
      const custo = custoDaChamada(p, resposta.uso, inicio);
      if (principal) this.gastoDoPrincipal += custo;
      let json: unknown;
      try {
        json = JSON.parse(resposta.conteudo);
      } catch {
        json = undefined;
      }
      const valor = json === undefined ? null : validar(json);
      this.registrar({
        idPedido, tarefa, p, inicio, resultado: valor === null ? "falha" : "ok",
        erro: valor === null ? (json === undefined ? "resposta não é JSON" : "resposta fora do formato combinado") : "",
        tentativas: resposta.tentativas, uso: resposta.uso, custo,
      });
      if (valor !== null) this.opcoes.cache.gravar(chaveDoCache(tarefa, idPedido, p, corpo), json);
      return valor;
    } catch (erro) {
      const mensagem = erro instanceof ErroDeModelo ? `${erro.tipo}: ${erro.message}` : "erro inesperado";
      // Sem resposta (tempo, rede) ou com resposta ilegível, não dá para saber se o provedor cobrou:
      // o pior custo fica contado no teto. Erro HTTP e limite (429/503) não são cobrados.
      const cobrancaIncerta = !(erro instanceof ErroDeModelo) || !["http", "limite"].includes(erro.tipo);
      if (principal && cobrancaIncerta) this.gastoDoPrincipal += reserva;
      this.registrar({ idPedido, tarefa, p, inicio, resultado: "falha", erro: mensagem });
      return null;
    } finally {
      this.reservado -= reserva;
    }
  }

  /** Espaça as chamadas de um provedor (Groq: limite por minuto dividido com outro projeto). */
  private async esperarVez(p: Provedor): Promise<void> {
    if (p.intervaloMinimoMs <= 0) return;
    const agora = this.opcoes.dependencias.agora().getTime();
    const vez = Math.max(agora, this.livreEm.get(p.nome) ?? 0);
    this.livreEm.set(p.nome, vez + p.intervaloMinimoMs);
    if (vez > agora) await this.opcoes.dependencias.dormir(vez - agora);
  }

  private registrar(r: {
    idPedido: string; tarefa: Tarefa; p: Provedor; resultado: LinhaDoRegistro["resultado"]; erro: string;
    inicio?: Date; tentativas?: number; uso?: { entradaCache: number; entrada: number; saida: number }; custo?: number;
  }): void {
    const agora = this.opcoes.dependencias.agora();
    const chamou = r.inicio !== undefined;
    this.registro.push({
      quandoUtc: (r.inicio ?? agora).toISOString(),
      idPedido: r.idPedido,
      tarefa: r.tarefa,
      degrau: r.p.nome,
      modelo: r.p.modelo,
      resultado: r.resultado,
      erro: r.erro,
      tentativasHttp: r.tentativas ?? (chamou ? 1 : 0),
      tokensEntradaCache: r.uso?.entradaCache ?? 0,
      tokensEntrada: r.uso?.entrada ?? 0,
      tokensSaida: r.uso?.saida ?? 0,
      custoUsd: r.custo ?? 0,
      periodo: chamou && r.inicio ? (r.p.descontoForaDoPico ? (emHorarioDePico(r.inicio) ? "pico" : "fora-do-pico") : "") : "",
      duracaoMs: chamou && r.inicio ? agora.getTime() - r.inicio.getTime() : 0,
    });
  }
}

/** Uma chave por pedido, tarefa, modelo e conteúdo da chamada: mudar o prompt ou o modelo invalida o cache. */
export function chaveDoCache(tarefa: Tarefa, idPedido: string, p: Provedor, corpo: Record<string, unknown>): string {
  const resumo = createHash("sha256").update(JSON.stringify({ modelo: p.modelo, corpo })).digest("hex").slice(0, 16);
  return `${tarefa}-${idPedido.replace(/[^\w-]/g, "_")}-${p.nome}-${resumo}`;
}

export const COLUNAS_DO_REGISTRO = [
  "quando_utc", "id_pedido", "tarefa", "degrau", "modelo", "resultado", "erro", "tentativas_http",
  "tokens_entrada_cache", "tokens_entrada", "tokens_saida", "custo_usd", "periodo", "duracao_ms",
] as const;

export function linhaDoRegistroEmTexto(l: LinhaDoRegistro): string[] {
  return [
    l.quandoUtc, l.idPedido, l.tarefa, l.degrau, l.modelo, l.resultado, l.erro, String(l.tentativasHttp),
    String(l.tokensEntradaCache), String(l.tokensEntrada), String(l.tokensSaida), l.custoUsd.toFixed(8), l.periodo, String(l.duracaoMs),
  ];
}
