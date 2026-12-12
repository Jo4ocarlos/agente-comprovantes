import type { Cadastro, Comprovante, Solicitante } from "../tipos.ts";
import type { Pedido } from "./pedido.ts";
import type { PedidoExtraido } from "./extracao.ts";
import { buscarPagamentos, eDoFornecedor, viaMaisRecente, type IndiceDePagamentos, type Pagamento } from "./busca.ts";
import { conferirPermissao, type Permissao } from "./politica.ts";

export type Acao = "enviar" | "pedir_informacao" | "escalar";

export type Decisao = {
  acao: Acao;
  motivo: string;
  pagamento: Pagamento | null;
  comprovante: Comprovante | null; // a via mais recente, quando há um pagamento escolhido
  solicitante: Solicitante | null;
  pergunta: string | null; // o que falta, quando pede informação
  candidatos: Pagamento[]; // vários pagamentos possíveis: vão para a coluna protocolo (D9); vazio nos outros casos
};

/** Quem pediu é quem enviou (D3): e-mail no CSV e no e-mail, id de usuário no Slack. */
export function identificarSolicitante(pedido: Pedido, cadastro: Cadastro): Solicitante | null {
  if (pedido.idSlack) return cadastro.solicitantes.find((s) => s.idSlack === pedido.idSlack) ?? null;
  const email = pedido.email?.trim().toLowerCase();
  return email ? cadastro.solicitantes.find((s) => s.email === email) ?? null : null;
}

/**
 * Decide a ação de um pedido. Regra no código, sempre igual (D1):
 * filtrar e contar os pagamentos que sobram (D11), com os incertos de D18, e então a permissão:
 * de um pagamento, antes de enviar; de vários, antes de perguntar (D24).
 */
export function decidir(pedido: Pedido, extraido: PedidoExtraido, cadastro: Cadastro, indice: IndiceDePagamentos): Decisao {
  const d = decidirPelaRegra(pedido, extraido, cadastro, indice);
  // A IA só leu o pedido; a decisão é sempre do código (D1, D5). O motivo diz que a IA ajudou a ler.
  return extraido.origem === "ia" ? { ...d, motivo: `${d.motivo} O pedido foi lido com ajuda da IA.` } : d;
}

function decidirPelaRegra(pedido: Pedido, extraido: PedidoExtraido, cadastro: Cadastro, indice: IndiceDePagamentos): Decisao {
  const base = { pagamento: null, comprovante: null, pergunta: null, candidatos: [] };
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
    // D9: a coluna protocolo lista os candidatos legíveis, como no treino. Com menos de dois legíveis,
    // entram também os de campo ilegível que fazem perguntar (D18). O pedido que só cita o fornecedor
    // fica sem lista (seriam todos os pagamentos dele), também como no treino.
    const candidatos = soFornecedor ? [] : certos.length > 1 ? certos : [...certos, ...incertos];
    // Regras 1 e 2 antes da pergunta: perguntar a quem não pode ver nenhum dos candidatos
    // confirmaria que eles existem. Com candidatos mistos, pergunta sem citar pagamento, e a
    // resposta volta como um pedido novo, que passa de novo pela permissão.
    const permissoes = [...certos, ...incertos].map((p) => conferirPermissao(p, solicitante, cadastro));
    if (!permissoes.some((p) => p.permitido)) {
      const motivo = motivoSemPermissao(permissoes, solicitante) + avisoDoNomeParecido([...certos, ...incertos], extraido);
      return { ...base, solicitante, candidatos, acao: "escalar", motivo };
    }
    if (deNomeAmbiguo([...certos, ...incertos], extraido)) return { ...base, solicitante, candidatos, ...PERGUNTA_DO_NOME };
    const motivo = soFornecedor
      ? "Pedido só cita o fornecedor, que tem vários pagamentos; perguntar data ou valor."
      : "Dois pagamentos diferentes do mesmo fornecedor no período; perguntar data ou valor.";
    const pergunta = soFornecedor ? "a data e o valor do pagamento" : extraido.valor === null ? "o valor do pagamento" : "a data do pagamento";
    return { ...base, solicitante, candidatos, acao: "pedir_informacao", motivo, pergunta };
  }

  const pagamento = certos[0] as Pagamento;
  const comprovante = viaMaisRecente(pagamento);
  const permissao = conferirPermissao(pagamento, solicitante, cadastro);
  if (!permissao.permitido) {
    return { ...base, solicitante, pagamento, comprovante, acao: "escalar", motivo: permissao.motivo + avisoDoNomeParecido([pagamento], extraido) };
  }

  // D21, travas do nome aproximado (revisão de 11/12), depois da permissão (D24). Margem: o pagamento
  // que sobrou é de um vizinho, ou há empate entre os mais próximos. Confirmação: dados vagos.
  if (deNomeAmbiguo([pagamento], extraido)) return { ...base, solicitante, ...PERGUNTA_DO_NOME };
  if (extraido.comoAchouFornecedor === "aproximado" && !temProvaForte(extraido)) {
    return {
      ...base, solicitante, acao: "pedir_informacao", pergunta: extraido.valor === null ? "o valor do pagamento" : "a data do pagamento",
      motivo: "Nome do fornecedor com erro de grafia e dados vagos (sem valor exato, data completa ou protocolo); perguntar antes de enviar.",
    };
  }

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

const PERGUNTA_DO_NOME = {
  acao: "pedir_informacao",
  pergunta: "o nome completo do fornecedor",
  motivo: "O nome citado tem erro de grafia e fica perto de mais de um fornecedor do cadastro; perguntar o nome completo.",
} as const;

/**
 * D21, margem: com nome aproximado, só um pagamento do fornecedor mais próximo pode ser enviado.
 * Ambíguo quando os mais próximos empatam, ou quando algum dos pagamentos é de um vizinho.
 */
function deNomeAmbiguo(pagamentos: readonly Pagamento[], extraido: PedidoExtraido): boolean {
  if (extraido.comoAchouFornecedor !== "aproximado") return false;
  return extraido.fornecedores.length > 1 || pagamentos.some((p) => eDoFornecedor(p, extraido.vizinhos));
}

/**
 * D21, margem (revisão de 12/12): ao escalar com o pagamento de um vizinho, o motivo diz ao financeiro
 * que o nome do pedido é aproximado e de qual fornecedor parecido é o pagamento. Vazio nos outros casos.
 */
function avisoDoNomeParecido(pagamentos: readonly Pagamento[], extraido: PedidoExtraido): string {
  if (extraido.comoAchouFornecedor !== "aproximado") return "";
  const parecidos = extraido.vizinhos.filter((v) => pagamentos.some((p) => eDoFornecedor(p, [v])));
  if (!parecidos.length) return "";
  const nomes = parecidos.map((v) => v.nome).join(", ");
  return pagamentos.length === 1
    ? ` O nome citado no pedido é aproximado, e o pagamento é de ${nomes}, fornecedor de nome parecido.`
    : ` O nome citado no pedido é aproximado, e um dos pagamentos possíveis é de ${nomes}, fornecedor de nome parecido.`;
}

/** D21, confirmação: um campo exato (valor em centavos, data completa ou protocolo), ou dia e mês junto com o valor. */
function temProvaForte(e: PedidoExtraido): boolean {
  return e.valor?.tipo === "exato" || e.data?.tipo === "exata" || e.protocolo !== null || (e.data?.tipo === "dia-mes" && e.valor !== null);
}

/** Nenhum candidato pode ir ao solicitante: o motivo de cada um, se for o mesmo; senão, um resumo. */
function motivoSemPermissao(permissoes: readonly Permissao[], solicitante: Solicitante): string {
  const motivos = [...new Set(permissoes.map((p) => (p.permitido ? "" : p.motivo)))];
  if (motivos.length === 1 && motivos[0]) return motivos[0];
  return `Há ${permissoes.length} pagamentos possíveis e nenhum pode ser enviado à área ${solicitante.area}; escalar para o financeiro.`;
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
