import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { lerPedidosCsv, lerPedidosSlack, lerPedidoEmail, dataDeBrasilia } from "../../../src/tratamento/leitores/pedidos.ts";

// Dados sintéticos, imitando os três canais de pedido.
describe("leitores de pedidos (D3, D13)", () => {
  test("Q1: CSV lê id, data, e-mail e texto; a data sai do data_hora", () => {
    const csv = 'id_pedido,data_hora,solicitante,email,area,texto\nPED-0001,2026-11-09 15:56,Ana Lima,ana.lima@empresa.example,RH,"Oi, preciso do comprovante, por favor."\n';
    assert.deepEqual(lerPedidosCsv(csv), [{
      id: "PED-0001", canal: "csv", data: "2026-11-09", email: "ana.lima@empresa.example", idSlack: null, nome: "Ana Lima",
      texto: "Oi, preciso do comprovante, por favor.",
    }]);
  });

  test("Q2: Slack identifica pelo id do usuário e converte o ts para a data de Brasília", () => {
    const json = JSON.stringify({ channel: "financeiro", messages: [{ pedido_id: "PED-0002", ts: "1794533400.000", user: "U01", user_name: "ana", text: "comprovante?" }] });
    const [p] = lerPedidosSlack(json);
    assert.equal(p?.idSlack, "U01");
    assert.equal(p?.email, null);
    assert.equal(p?.data, dataDeBrasilia(1794533400));
  });

  test("Q3: 01h30 de 3/11 em UTC ainda é 2/11 em Brasília", () => {
    assert.equal(dataDeBrasilia(Date.UTC(2026, 10, 3, 1, 30) / 1000), "2026-11-02");
  });

  test("Q4: e-mail lê o remetente, a data do cabeçalho e o corpo; o id vem do nome do arquivo", () => {
    const eml = [
      "From: Ana Lima <ana.lima@empresa.example>",
      "To: financeiro@empresa.example",
      "Subject: Comprovante",
      "Date: Mon, 09 Nov 2026 15:56:00 -0300",
      "",
      "Olá,",
      "Preciso do comprovante da Raiz Engenharia Ltda.",
      "Ana Lima",
      "RH",
    ].join("\r\n");
    const p = lerPedidoEmail("PED-0003.eml", eml);
    assert.deepEqual([p.id, p.canal, p.data, p.email, p.nome], ["PED-0003", "email", "2026-11-09", "ana.lima@empresa.example", "Ana Lima"]);
    assert.match(p.texto, /^Olá,\r?\nPreciso do comprovante/);
  });
});
