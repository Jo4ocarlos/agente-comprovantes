import type { Fornecedor } from "../tipos.ts";
import type { Acao, Decisao } from "./decisao.ts";
import { acharFornecedorPorNome, extrairData, extrairValor, simplificar, type PedidoExtraido } from "./extracao.ts";
import { normalizarProtocolo } from "../tratamento/normalizacao/protocolo.ts";
import { normalizarNome } from "../tratamento/normalizacao/nome.ts";
import { dataBr, reais, redigirResposta } from "./resposta.ts";

/**
 * As regras sobre o que entra e o que sai da IA (D1, D4, D5, D10). Funções puras: quem chama o
 * modelo é o cliente em agente/ia/; aqui só se decide quando chamar, o que mandar e se a resposta serve.
 */

/** O que a IA devolve ao ler um pedido: os trechos como aparecem no texto, ou null. */
export type ExtracaoIa = { fornecedor: string | null; data: string | null; valor: string | null; protocolo: string | null };
const CAMPOS_DA_EXTRACAO = ["fornecedor", "data", "valor", "protocolo"] as const;
const TAMANHO_MAXIMO_DO_CAMPO = 150;

/** A IA só é chamada quando a regra não achou fornecedor, protocolo nem nome citado (D2). */
export function precisaDeIa(extraido: PedidoExtraido): boolean {
  return extraido.fornecedores.length === 0 && extraido.protocolo === null && extraido.nomeCitado === null;
}

/** Regra 4: nenhuma sequência de 5 dígitos ou mais vai para o modelo (conta, código de barras). */
export function mascararParaIa(texto: string): string {
  return texto.replace(/\d{5,}/g, "[número omitido]");
}

/** Saída da extração: exatamente as 4 chaves, cada uma texto curto ou null. Qualquer outra coisa é falha. */
export function validarExtracaoIa(valor: unknown): ExtracaoIa | null {
  if (typeof valor !== "object" || valor === null || Array.isArray(valor)) return null;
  const chaves = Object.keys(valor);
  if (chaves.length !== CAMPOS_DA_EXTRACAO.length || !CAMPOS_DA_EXTRACAO.every((c) => chaves.includes(c))) return null;
  const registro = valor as Record<string, unknown>;
  const saida: Record<string, string | null> = {};
  for (const campo of CAMPOS_DA_EXTRACAO) {
    const v = registro[campo];
    if (v === null) saida[campo] = null;
    else if (typeof v === "string" && v.length <= TAMANHO_MAXIMO_DO_CAMPO) saida[campo] = v.trim() === "" ? null : v.trim();
    else return null;
  }
  return saida as ExtracaoIa;
}

/**
 * Junta o que a regra achou com o que a IA leu. O que a regra achou fica; o que veio da IA passa
 * pelas mesmas regras do texto (nome no cadastro, data da D12, valor, protocolo). Nada é aceito sem conferência.
 */
export function combinarExtracao(regra: PedidoExtraido, ia: ExtracaoIa, dataPedido: string, fornecedores: readonly Fornecedor[]): PedidoExtraido {
  const fornecedor = regra.fornecedores.length === 0 && ia.fornecedor ? acharFornecedorPorNome(ia.fornecedor, fornecedores) : null;
  return {
    fornecedores: fornecedor?.fornecedores ?? regra.fornecedores,
    vizinhos: fornecedor?.vizinhos ?? regra.vizinhos,
    comoAchouFornecedor: fornecedor ? fornecedor.comoAchouFornecedor : regra.comoAchouFornecedor,
    nomeCitado: regra.nomeCitado ?? fornecedor?.nomeCitado ?? null,
    data: regra.data ?? (ia.data ? extrairData(simplificar(ia.data), dataPedido) : null),
    valor: regra.valor ?? (ia.valor ? extrairValor(simplificar(ia.valor)) : null),
    protocolo: regra.protocolo ?? normalizarProtocolo(ia.protocolo),
    origem: "ia",
  };
}

/** Os únicos dados que o modelo recebe para redigir: já formatados e mascarados (D4, regra 4). */
export type CamposDaResposta = {
  acao: Acao;
  primeiro_nome: string | null;
  fornecedor: string | null;
  data: string | null; // dd/mm/aaaa
  valor: string | null; // "R$ 1.234,56"
  conta_final: string | null; // 4 dígitos
  o_que_perguntar: string | null;
};

/**
 * Só o envio leva dados do pagamento. Ao perguntar ou escalar, nenhum dado de pagamento vai ao
 * modelo: o solicitante pode não ter permissão para vê-lo (regras 1 e 2).
 */
export function camposDaResposta(d: Decisao): CamposDaResposta {
  const primeiroNome = (d.solicitante?.nome ?? "").trim().split(/\s+/)[0] || null;
  const c = d.acao === "enviar" ? d.comprovante : null;
  return {
    acao: d.acao,
    primeiro_nome: primeiroNome,
    fornecedor: c?.fornecedor ?? null,
    data: c?.data ? dataBr(c.data) : null,
    valor: c && c.valor !== null ? reais(c.valor) : null,
    conta_final: c?.contaFinal ?? null,
    o_que_perguntar: d.acao === "pedir_informacao" ? d.pergunta ?? "a data ou o valor do pagamento" : null,
  };
}

export const LINHAS_MAXIMAS_DA_RESPOSTA = 5;

/**
 * Confere o rascunho que a IA escreveu. Inválido vira o texto-modelo (D10).
 * - até 5 linhas, sem sequência de 5 dígitos (regra 4);
 * - ao enviar: cita o fornecedor, a data e o valor, e nenhum outro valor ou data;
 * - ao perguntar ou escalar: nenhum valor, data ou anexo, e sem dizer quantos pagamentos foram achados
 *   (um deles pode ser de outra área: regras 1 e 2).
 */
export function validarRascunho(texto: unknown, campos: CamposDaResposta): string | null {
  if (typeof texto !== "string") return null;
  const t = texto.trim();
  if (t.length === 0 || t.length > 700 || t.split(/\r?\n/).length > LINHAS_MAXIMAS_DA_RESPOSTA) return null;
  if (/\d{5,}/.test(t)) return null;
  const valores = t.match(/R\$\s?[\d.,]+\d/g) ?? [];
  const datas = t.match(/\b\d{1,2}\/\d{1,2}(?:\/\d{2,4})?\b/g) ?? [];
  if (campos.acao === "enviar") {
    if (campos.valor && (!t.includes(campos.valor) || valores.some((v) => v.replace(/\s/g, "") !== campos.valor?.replace(/\s/g, "")))) return null;
    if (campos.data && (!t.includes(campos.data) || datas.some((d) => d !== campos.data))) return null;
    if (campos.fornecedor && !(normalizarNome(t) ?? "").includes(normalizarNome(campos.fornecedor) ?? "")) return null;
    return t;
  }
  if (valores.length || datas.length || /anexo|segue o comprovante/i.test(t)) return null;
  if (/mais de um pagamento|(v[aá]rios|dois|duas|alguns) pagamentos|pagamentos (encontrados|poss[ií]veis)/i.test(t)) return null;
  return t;
}

/** O rascunho da IA, se passou na conferência; senão, o texto-modelo (último degrau, D10). */
export function escolherResposta(rascunhoIa: string | null, d: Decisao): string {
  return (rascunhoIa !== null ? validarRascunho(rascunhoIa, camposDaResposta(d)) : null) ?? redigirResposta(d);
}
