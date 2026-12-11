import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { redigirResposta, reais } from "../../src/dominio/resposta.ts";
import { formatarProtocolo, linhaDePredicao, COLUNAS_PREDICAO } from "../../src/dominio/predicao.ts";
import { ANA_MARKETING, comprovante, decidirPedido } from "../ajuda/cenario.ts";
import type { Pedido } from "../../src/dominio/pedido.ts";

const PEDIDO: Pedido = { id: "PED-0001", canal: "email", data: "2026-11-10", email: ANA_MARKETING.email, idSlack: null, nome: "", texto: "" };

describe("redigirResposta (texto-modelo, D10)", () => {
  const envio = decidirPedido("Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56).", ANA_MARKETING, [comprovante()]);

  test("R1: ao enviar, cita fornecedor, data e valor", () => {
    const texto = redigirResposta(envio);
    assert.match(texto, /Raiz Engenharia Ltda/);
    assert.match(texto, /10\/03\/2026/);
    assert.match(texto, /R\$ 1\.234,56/);
  });
  test("R2: a resposta tem no máximo 5 linhas", () => {
    assert.ok(redigirResposta(envio).split("\n").length <= 5);
  });
  // Regra 4: nunca mais que os 4 últimos dígitos da conta.
  test("R3: a resposta não traz nenhuma sequência de mais de 4 dígitos", () => {
    assert.doesNotMatch(redigirResposta(envio), /\d{5,}/);
  });
  test("R4: centavos viram reais no formato brasileiro", () => {
    assert.equal(reais(157228103), "R$ 1.572.281,03");
    assert.equal(reais(5), "R$ 0,05");
  });
});

describe("linhaDePredicao (D9)", () => {
  // D9: as colunas e a ordem do CSV de treino; a justificativa repetida saiu.
  test("L1: a linha tem as 6 colunas do treino, na mesma ordem, com o protocolo no formato do gabarito", () => {
    assert.deepEqual([...COLUNAS_PREDICAO], ["id_pedido", "acao", "protocolo", "arquivo", "motivo", "resposta_rascunho"]);
    const d = decidirPedido("Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56).", ANA_MARKETING, [comprovante()]);
    const linha = linhaDePredicao(PEDIDO, d);
    assert.equal(linha.length, COLUNAS_PREDICAO.length);
    assert.deepEqual(linha.slice(0, 4), ["PED-0001", "enviar", "PAG-2026-000001", "pagamentos_01.xml"]);
  });
  test("L2: pedido que só cita o fornecedor: protocolo e arquivo vazios, como no treino (D9)", () => {
    const d = decidirPedido("Oi! Qual o comprovante da Raiz Engenharia Ltda?", ANA_MARKETING, [comprovante(), comprovante({ protocolo: "PAG2026000002", valor: 1 })]);
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 4), ["pedir_informacao", "", ""]);
  });
  // D9: os candidatos no formato do treino: ordem crescente, " | ", no máximo 6 e depois "...".
  const MARCO = "Preciso do comprovante do pagamento da Raiz Engenharia Ltda de março.";
  const deMarco = (protocolos: string[]) => protocolos.map((protocolo, i) => comprovante({ protocolo, data: `2026-03-${String(10 + i).padStart(2, "0")}`, arquivo: `arquivo_${i}.xml` }));
  test("L4: dois pagamentos no período: protocolo lista os candidatos em ordem, separados por ' | ', e o arquivo fica vazio", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, deMarco(["PAG2026000009", "PAG2026000002"]));
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 4), ["pedir_informacao", "PAG-2026-000002 | PAG-2026-000009", ""]);
  });
  test("L5: mais de 6 candidatos: os 6 primeiros e '...'", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, deMarco(["PAG2026000007", "PAG2026000006", "PAG2026000005", "PAG2026000004", "PAG2026000003", "PAG2026000002", "PAG2026000001"]));
    assert.equal(linhaDePredicao(PEDIDO, d)[2], "PAG-2026-000001 | PAG-2026-000002 | PAG-2026-000003 | PAG-2026-000004 | PAG-2026-000005 | PAG-2026-000006 | ...");
  });
  test("L6: exatamente 6 candidatos: os 6, sem '...'", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, deMarco(["PAG2026000001", "PAG2026000002", "PAG2026000003", "PAG2026000004", "PAG2026000005", "PAG2026000006"]));
    assert.equal(linhaDePredicao(PEDIDO, d)[2], "PAG-2026-000001 | PAG-2026-000002 | PAG-2026-000003 | PAG-2026-000004 | PAG-2026-000005 | PAG-2026-000006");
  });
  // D18: o pagamento sem protocolo legível impede o envio, mas não tem o que listar.
  test("L7: candidato sem protocolo legível fica fora da lista", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, [...deMarco(["PAG2026000002", "PAG2026000001"]), comprovante({ protocolo: null, data: "2026-03-25" })]);
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 3), ["pedir_informacao", "PAG-2026-000001 | PAG-2026-000002"]);
  });
  // D18: com um só legível, é o pagamento de campo ilegível que faz perguntar; ele entra na lista.
  test("L8: um candidato legível e um com a data ilegível: os dois entram na lista", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, [...deMarco(["PAG2026000002"]), comprovante({ protocolo: "PAG2026000001", data: null })]);
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 3), ["pedir_informacao", "PAG-2026-000001 | PAG-2026-000002"]);
  });
  test("L9: dois legíveis e um com a data ilegível: só os legíveis, como no treino", () => {
    const d = decidirPedido(MARCO, ANA_MARKETING, [...deMarco(["PAG2026000003", "PAG2026000002"]), comprovante({ protocolo: "PAG2026000001", data: null })]);
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 3), ["pedir_informacao", "PAG-2026-000002 | PAG-2026-000003"]);
  });
  test("L3: protocolo fora do formato sai vazio, sem palpite", () => {
    assert.equal(formatarProtocolo(null), "");
    assert.equal(formatarProtocolo("PAG123"), "");
  });
});
