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
  test("L1: a linha tem as 7 colunas, com o protocolo no formato do gabarito", () => {
    const d = decidirPedido("Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56).", ANA_MARKETING, [comprovante()]);
    const linha = linhaDePredicao(PEDIDO, d);
    assert.equal(linha.length, COLUNAS_PREDICAO.length);
    assert.deepEqual(linha.slice(0, 4), ["PED-0001", "enviar", "PAG-2026-000001", "pagamentos_01.xml"]);
  });
  test("L2: ao pedir informação, protocolo e arquivo ficam vazios", () => {
    const d = decidirPedido("Oi! Qual o comprovante da Raiz Engenharia Ltda?", ANA_MARKETING, [comprovante(), comprovante({ protocolo: "PAG2026000002", valor: 1 })]);
    assert.deepEqual(linhaDePredicao(PEDIDO, d).slice(1, 4), ["pedir_informacao", "", ""]);
  });
  test("L3: protocolo fora do formato sai vazio, sem palpite", () => {
    assert.equal(formatarProtocolo(null), "");
    assert.equal(formatarProtocolo("PAG123"), "");
  });
});
