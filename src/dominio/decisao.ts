import type { Cadastro, Comprovante, Solicitante } from "./tipos.ts";
import type { Pedido } from "./pedido.ts";
import type { PedidoExtraido } from "./extracao.ts";
import { buscarPagamentos, viaMaisRecente, type IndiceDePagamentos, type Pagamento } from "./busca.ts";
import { conferirPermissao } from "./politica.ts";

export type Acao = "enviar" | "pedir_informacao" | "escalar";

export type Decisao = {
  acao: Acao;
  motivo: string;
  pagamento: Pagamento | null;
  comprovante: Comprovante | null; // a via mais recente, quando há um pagamento escolhido
  solicitante: Solicitante | null;
  pergunta: string | null; // o que falta, quando pede informação
};

/** Quem pediu é quem enviou (D3): e-mail no CSV e no e-mail, id de usuário no Slack. */
export function identificarSolicitante(pedido: Pedido, cadastro: Cadastro): Solicitante | null {
  if (pedido.idSlack) return cadastro.solicitantes.find((s) => s.idSlack === pedido.idSlack) ?? null;
  const email = pedido.email?.trim().toLowerCase();
  return email ? cadastro.solicitantes.find((s) => s.email === email) ?? null : null;
}

/**
 * Decide a ação de um pedido. Regra no código, sempre igual (D1):
 * filtrar e contar os pagamentos que sobram (D11), com os incertos de D18, e só então a permissão.
 */
export function decidir(pedido: Pedido, extraido: PedidoExtraido, cadastro: Cadastro, indice: IndiceDePagamentos): Decisao {
  const d = decidirPelaRegra(pedido, extraido, cadastro, indice);
  // A IA só leu o pedido; a decisão é sempre do código (D1, D5). O motivo diz que a IA ajudou a ler.
  return extraido.origem === "ia" ? { ...d, motivo: `${d.motivo} O pedido foi lido com ajuda da IA.` } : d;
}

function decidirPelaRegra(pedido: Pedido, extraido: PedidoExtraido, cadastro: Cadastro, indice: IndiceDePagamentos): Decisao {
  const base = { pagamento: null, comprovante: null, pergunta: null };
  const solicitante = identificarSolicitante(pedido, cadastro);
  if (!solicitante) return { ...base, solicitante, acao: "escalar", motivo: "Solicitante não encontrado no cadastro; não há como conferir a permissão." };

  const temIdentificacao = extraido.fornecedores.length > 0 || extraido.protocolo !== null;
  if (!temIdentificacao) {
    if (extraido.nomeCitado) return { ...base, solicitante, acao: "escalar", motivo: "Nenhum comprovante correspondente nos arquivos; escalar para o financeiro." };
    // D10: sem IA, o pedido que a regra não interpreta escala; nunca envia.
    return { ...base, solicitante, acao: "escalar", motivo: "Não foi possível interpretar o pedido; escalar para o financeiro." };
  }

  // Nome citado pelo começo que serve para mais de um fornecedor: ambíguo, pergunta (D21, trava de 11/12).
  if (extraido.comoAchouFornecedor === "comeco" && extraido.fornecedores.length > 1 && extraido.protocolo === null) {
    return {
      ...base, solicitante, acao: "pedir_informacao", pergunta: "o nome completo do fornecedor",
      motivo: "O nome citado é o começo do nome de mais de um fornecedor do cadastro; perguntar o nome completo.",
    };
  }

  const busca = buscarPagamentos(indice, extraido, pedido.data);
  const certos = busca.certos;
  const incertos = incertosQueImpedem(busca.certos, busca.incertos, extraido);
  const soFornecedor = extraido.data === null && extraido.valor === null && extraido.protocolo === null;

  if (certos.length + incertos.length === 0) {
    return { ...base, solicitante, acao: "escalar", motivo: "Nenhum comprovante correspondente nos arquivos; escalar para o financeiro." };
  }
  if (certos.length === 0) {
    return { ...base, solicitante, acao: "escalar", motivo: "Comprovante com dado ilegível (data, valor ou fornecedor); o financeiro confere à mão (D18)." };
  }
  if (certos.length + incertos.length > 1) {
    const motivo = soFornecedor
      ? "Pedido só cita o fornecedor, que tem vários pagamentos; perguntar data ou valor."
      : "Dois pagamentos diferentes do mesmo fornecedor no período; perguntar data ou valor.";
    const pergunta = soFornecedor ? "a data e o valor do pagamento" : extraido.valor === null ? "o valor do pagamento" : "a data do pagamento";
    return { ...base, solicitante, acao: "pedir_informacao", motivo, pergunta };
  }

  const pagamento = certos[0] as Pagamento;
  const comprovante = viaMaisRecente(pagamento);
  const permissao = conferirPermissao(pagamento, solicitante, cadastro);
  if (!permissao.permitido) return { ...base, solicitante, pagamento, comprovante, acao: "escalar", motivo: permissao.motivo };

  const vias = new Set(pagamento.registros.map((r) => r.via ?? 1)).size > 1;
  const motivo = permissao.folha
    ? "Folha: solicitante é de RH ou Finanças, áreas autorizadas."
    : vias
      ? `Há duas vias do mesmo pagamento; vale a mais recente (${comprovante.via ?? 1}ª via).`
      : extraido.comoAchouFornecedor === "aproximado" || extraido.valor?.tipo === "faixa"
        ? "Pagamento identificado apesar de erro de grafia ou valor aproximado; área dona."
        : "Pagamento único identificado; solicitante é da área dona do centro de custo.";
  return { ...base, solicitante, pagamento, comprovante, acao: "enviar", motivo: permissao.usouPadrao ? `${motivo} Centro de custo ausente: usado o padrão do fornecedor.` : motivo };
}

/**
 * D18, variante B (aprovada em 11/12): o pagamento com campo ilegível impede o envio, exceto
 * quando a prova do pedido é forte e só um pagamento legível bate:
 * - o protocolo citado é o do único pagamento certo: os incertos não contam;
 * - o valor exato em centavos bate com o único certo: não contam os incertos cujo valor é ilegível.
 *   Um incerto com o valor legível (e igual) continua contando: ele é mesmo um segundo candidato.
 * Prova fraca (só o mês, valor aproximado, só o fornecedor): todos os incertos contam.
 */
export function incertosQueImpedem(certos: readonly Pagamento[], incertos: readonly Pagamento[], extraido: PedidoExtraido): Pagamento[] {
  if (certos.length !== 1) return [...incertos];
  const unico = certos[0] as Pagamento;
  if (extraido.protocolo !== null && unico.protocolo === extraido.protocolo) return [];
  if (extraido.valor?.tipo === "exato") return incertos.filter((p) => p.registros.some((r) => r.valor !== null));
  return [...incertos];
}
