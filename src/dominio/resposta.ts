import type { Decisao } from "./decisao.ts";

/**
 * Rascunho de resposta por texto-modelo: o último degrau da D10, sem IA.
 * Até 5 linhas; ao enviar, cita fornecedor, data e valor; a conta aparece só com os
 * 4 últimos dígitos e o código de barras nunca aparece (regra 4).
 */
export function redigirResposta(d: Decisao): string {
  const nome = primeiroNome(d.solicitante?.nome);
  const ola = nome ? `Olá, ${nome}.` : "Olá.";
  if (d.acao === "enviar" && d.comprovante) {
    const c = d.comprovante;
    const conta = c.contaFinal ? ` Conta de destino final ${c.contaFinal}.` : "";
    return `${ola} Segue o comprovante do pagamento a ${c.fornecedor ?? "fornecedor"}, de ${dataBr(c.data)}, no valor de ${reais(c.valor)}.${conta}`;
  }
  if (d.acao === "pedir_informacao") {
    return `${ola} Encontramos mais de um pagamento que pode ser o do seu pedido. Pode informar ${d.pergunta ?? "a data ou o valor"}?`;
  }
  return `${ola} Recebemos o seu pedido e o encaminhamos ao time financeiro, que vai retornar em breve.`;
}

function primeiroNome(nome: string | undefined): string {
  return (nome ?? "").trim().split(/\s+/)[0] ?? "";
}

export function dataBr(data: string | null): string {
  if (!data) return "data não informada";
  const [a, m, d] = data.split("-");
  return `${d}/${m}/${a}`;
}

/** Centavos para "R$ 5.956,42". */
export function reais(centavos: number | null): string {
  if (centavos === null) return "valor não informado";
  const inteiro = Math.floor(centavos / 100).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `R$ ${inteiro},${String(centavos % 100).padStart(2, "0")}`;
}
