import type { Comprovante, Fornecedor } from "../tipos.ts";
import type { FiltroData, FiltroValor, PedidoExtraido } from "./extracao.ts";

/** Um pagamento: os registros (vias e cópias) com o mesmo protocolo (D11, regra 3). */
export type Pagamento = { protocolo: string | null; registros: Comprovante[] };

/** Agrupa pelo protocolo. Registro sem protocolo fica sozinho: não há como saber de quem é via. */
export function agruparPagamentos(comprovantes: readonly Comprovante[]): Pagamento[] {
  const porProtocolo = new Map<string, Comprovante[]>();
  const sozinhos: Pagamento[] = [];
  for (const c of comprovantes) {
    if (c.protocolo === null) sozinhos.push({ protocolo: null, registros: [c] });
    else porProtocolo.set(c.protocolo, [...(porProtocolo.get(c.protocolo) ?? []), c]);
  }
  return [...[...porProtocolo].map(([protocolo, registros]) => ({ protocolo, registros })), ...sozinhos];
}

/** Entre as vias, vale a mais recente (regra 3); no empate, a primeira lida (ordem fixa dos arquivos). */
export function viaMaisRecente(p: Pagamento): Comprovante {
  return p.registros.reduce((a, b) => ((b.via ?? 0) > (a.via ?? 0) ? b : a));
}

export type IndiceDePagamentos = {
  porCnpj: Map<string, Pagamento[]>;
  porNome: Map<string, Pagamento[]>;
  semFornecedor: Pagamento[]; // nem CNPJ nem nome legível: candidatos de qualquer pedido (D18)
};

export function indexarPagamentos(pagamentos: readonly Pagamento[]): IndiceDePagamentos {
  const indice: IndiceDePagamentos = { porCnpj: new Map(), porNome: new Map(), semFornecedor: [] };
  const incluir = (mapa: Map<string, Pagamento[]>, chave: string, p: Pagamento): void => {
    const lista = mapa.get(chave) ?? [];
    if (!lista.includes(p)) lista.push(p);
    mapa.set(chave, lista);
  };
  for (const p of pagamentos) {
    let temFornecedor = false;
    for (const r of p.registros) {
      if (r.cnpj) { incluir(indice.porCnpj, r.cnpj, p); temFornecedor = true; }
      if (r.fornecedorNormalizado) { incluir(indice.porNome, r.fornecedorNormalizado, p); temFornecedor = true; }
    }
    if (!temFornecedor) indice.semFornecedor.push(p);
  }
  return indice;
}

type Avaliacao = "sim" | "nao" | "incerto";

/**
 * Filtra os pagamentos que cabem no pedido e separa os certos dos incertos (D11, D18).
 * Cada informação do pedido é um filtro. Campo ilegível (null) em todas as vias deixa o
 * pagamento incerto, nunca descartado. Os vizinhos do nome aproximado também entram (D21, margem):
 * a decisão é que nunca envia um pagamento deles.
 */
export function buscarPagamentos(indice: IndiceDePagamentos, pedido: PedidoExtraido, dataPedido: string): { certos: Pagamento[]; incertos: Pagamento[] } {
  const fornecedores = [...pedido.fornecedores, ...pedido.vizinhos];
  const candidatos = new Set<Pagamento>(indice.semFornecedor);
  for (const f of fornecedores) {
    for (const p of (f.cnpj ? indice.porCnpj.get(f.cnpj) : undefined) ?? []) candidatos.add(p);
    for (const p of indice.porNome.get(f.nomeNormalizado) ?? []) candidatos.add(p);
  }

  const certos: Pagamento[] = [];
  const incertos: Pagamento[] = [];
  for (const p of candidatos) {
    if (pedido.protocolo && p.protocolo !== null && p.protocolo !== pedido.protocolo) continue;
    // Pagamento sem protocolo, num pedido que cita o protocolo: não dá para saber se é ele (D18).
    const protocolo: Avaliacao = pedido.protocolo && p.protocolo === null ? "incerto" : "sim";
    const avaliacoes = [protocolo, avaliarFornecedor(p, fornecedores), avaliarData(p, pedido.data, dataPedido), avaliarValor(p, pedido.valor)];
    if (avaliacoes.includes("nao")) continue;
    (avaliacoes.includes("incerto") ? incertos : certos).push(p);
  }
  return { certos, incertos };
}

/** O pagamento é, com certeza, de um destes fornecedores (pelo CNPJ ou, sem ele, pelo nome). */
export function eDoFornecedor(p: Pagamento, fornecedores: readonly Fornecedor[]): boolean {
  return fornecedores.length > 0 && avaliarFornecedor(p, fornecedores) === "sim";
}

/** O CNPJ manda; sem CNPJ legível, vale o nome (inteiro, ou o começo dele, cortado na largura fixa). */
function avaliarFornecedor(p: Pagamento, fornecedores: readonly Fornecedor[]): Avaliacao {
  const cnpjs = p.registros.map((r) => r.cnpj).filter((c): c is string => c !== null);
  if (cnpjs.length) return cnpjs.some((c) => fornecedores.some((f) => f.cnpj === c)) ? "sim" : "nao";
  const nomes = p.registros.map((r) => r.fornecedorNormalizado).filter((n): n is string => n !== null);
  if (!nomes.length) return "incerto";
  const cabe = (n: string) => fornecedores.some((f) => f.nomeNormalizado === n || (n.length >= 30 && f.nomeNormalizado.startsWith(n)));
  return nomes.some(cabe) ? "sim" : "nao";
}

function avaliarData(p: Pagamento, filtro: FiltroData | null, dataPedido: string): Avaliacao {
  if (filtro === null) return "sim";
  const datas = p.registros.map((r) => r.data).filter((d): d is string => d !== null);
  if (!datas.length) return "incerto";
  return datas.some((d) => cabeNaData(d, filtro, dataPedido)) ? "sim" : "nao";
}

/** D12: data sem ano vale só para pagamentos até a data do pedido. */
function cabeNaData(data: string, filtro: FiltroData, dataPedido: string): boolean {
  if (filtro.tipo === "exata") return data === filtro.data;
  if (data > dataPedido) return false;
  const mes = Number(data.slice(5, 7));
  if (filtro.tipo === "dia-mes") return mes === filtro.mes && Number(data.slice(8, 10)) === filtro.dia;
  return mes === filtro.mes && (filtro.ano === null || Number(data.slice(0, 4)) === filtro.ano);
}

function avaliarValor(p: Pagamento, filtro: FiltroValor | null): Avaliacao {
  if (filtro === null) return "sim";
  const valores = p.registros.map((r) => r.valor).filter((v): v is number => v !== null);
  if (!valores.length) return "incerto";
  const cabe = (v: number) => (filtro.tipo === "exato" ? v === filtro.centavos : v >= filtro.minimo && v <= filtro.maximo);
  return valores.some(cabe) ? "sim" : "nao";
}
