import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import type { Pedido } from "../../agente/pedido.ts";
import { lerCsv } from "../arquivos/csv.ts";
import { decodificarTexto } from "../arquivos/texto.ts";

/**
 * Leitores dos três canais de pedido. Todos entregam o mesmo Pedido (D13).
 * A identidade é a do canal (D3): o e-mail da linha do CSV, o id do usuário do Slack,
 * o remetente do e-mail. A coluna "area" do CSV e a assinatura do e-mail não são usadas.
 */

/** CSV: id_pedido, data_hora ("2026-11-09 15:56", horário de Brasília), solicitante, email, area, texto. */
export function lerPedidosCsv(texto: string): Pedido[] {
  return lerCsv(texto).map((linha) => ({
    id: linha["id_pedido"] ?? "",
    canal: "csv" as const,
    data: (linha["data_hora"] ?? "").slice(0, 10),
    email: linha["email"] || null,
    idSlack: null,
    nome: linha["solicitante"] ?? "",
    texto: linha["texto"] ?? "",
  }));
}

type MensagemSlack = { pedido_id?: string; ts?: string; user?: string; user_name?: string; text?: string };

/** Slack: o ts é Unix em UTC; a data do pedido é a de Brasília (UTC-3, sem horário de verão desde 2019). */
export function lerPedidosSlack(texto: string): Pedido[] {
  const exportacao = JSON.parse(texto) as { messages?: MensagemSlack[] };
  return (exportacao.messages ?? []).map((m) => ({
    id: m.pedido_id ?? "",
    canal: "slack" as const,
    data: dataDeBrasilia(Number(m.ts)),
    email: null,
    idSlack: m.user ?? null,
    nome: m.user_name ?? "",
    texto: m.text ?? "",
  }));
}

export function dataDeBrasilia(segundosUnix: number): string {
  if (!Number.isFinite(segundosUnix)) return "";
  return new Date((segundosUnix - 3 * 3600) * 1000).toISOString().slice(0, 10);
}

const MESES_EN = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/**
 * E-mail (.eml): cabeçalhos até a primeira linha em branco, depois o corpo em texto puro.
 * A data é a do cabeçalho Date, no fuso de quem enviou (todos em -0300 na base).
 * O id vem do nome do arquivo (PED-0001.eml).
 */
export function lerPedidoEmail(nomeArquivo: string, conteudo: string): Pedido {
  const separacao = /\r?\n\r?\n/.exec(conteudo);
  const cabecalho = separacao ? conteudo.slice(0, separacao.index) : conteudo;
  const corpo = separacao ? conteudo.slice(separacao.index + separacao[0].length) : "";
  const campo = (nome: string): string => new RegExp(`^${nome}:[ \\t]*(.*)$`, "im").exec(cabecalho)?.[1]?.trim() ?? "";

  const de = campo("From");
  const email = /<([^>]+)>/.exec(de)?.[1] ?? (/\S+@\S+/.exec(de)?.[0] ?? null);
  const nome = de.replace(/<[^>]*>/, "").replace(/"/g, "").trim();
  const d = /(\d{1,2}) ([A-Za-z]{3}) (\d{4})/.exec(campo("Date"));
  const mes = d ? MESES_EN.indexOf((d[2] ?? "").toLowerCase()) + 1 : 0;
  const data = d && mes ? `${d[3]}-${String(mes).padStart(2, "0")}-${(d[1] ?? "").padStart(2, "0")}` : "";

  return { id: nomeArquivo.replace(/\.eml$/i, ""), canal: "email", data, email, idSlack: null, nome, texto: corpo.trim() };
}

/** Lê os três canais da pasta de pedidos, em ordem de id (a mesma entrada dá a mesma saída). */
export function lerPastaDePedidos(pasta: string): Pedido[] {
  const texto = (caminho: string): string => decodificarTexto(readFileSync(caminho)).texto;
  const emails = readdirSync(join(pasta, "emails"))
    .filter((f) => f.toLowerCase().endsWith(".eml"))
    .map((f) => lerPedidoEmail(f, texto(join(pasta, "emails", f))));
  return [...lerPedidosCsv(texto(join(pasta, "pedidos.csv"))), ...lerPedidosSlack(texto(join(pasta, "slack_export.json"))), ...emails]
    .sort((a, b) => a.id.localeCompare(b.id));
}
