import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { lerXml } from "../../src/tratamento/leitores/xml.ts";
import { redigirResposta } from "../../src/agente/resposta.ts";
import { linhaDePredicao } from "../../src/agente/predicao.ts";
import type { Pedido } from "../../src/agente/pedido.ts";
import { ANA_MARKETING, decidirPedido } from "../ajuda/cenario.ts";

// Regra 4: dados bancários completos são ocultados. O teste vai do arquivo à resposta:
// o comprovante sai do leitor com a conta e o código de barras completos no XML.
const CONTA = "98765-4";
const CODIGO_DE_BARRAS = "23793381286000000000300000000400184340000150000";
const XML = `<comprovantes>
  <pagamento>
    <protocolo>PAG-2026-000001</protocolo><dataPagamento>10/03/2026</dataPagamento>
    <valor moeda="BRL">R$ 1.234,56</valor><tipo>PIX</tipo>
    <favorecido><nome>Raiz Engenharia Ltda</nome><cnpj>99.000.001/0001-00</cnpj></favorecido>
    <contaDestino banco="341" agencia="4521" conta="${CONTA}"/><centroCusto>CC-MKT-01</centroCusto>
  </pagamento>
  <Registro protocolo="PAG-2026-000002" data="12/03/2026" vlr="2345.67" forma="Boleto" via="1"><Fav cnpj="99.000.003/0001-00">Orbital Sistemas Ltda</Fav><CC>CC-MKT-01</CC><Conta c="${CODIGO_DE_BARRAS}"/></Registro>
</comprovantes>`;

const PEDIDO: Pedido = { id: "PED-0001", canal: "email", data: "2026-11-10", email: ANA_MARKETING.email, idSlack: null, nome: "", texto: "" };

describe("Regra 4: a resposta nunca traz a conta completa nem o código de barras", () => {
  const { comprovantes } = lerXml(XML, "pagamentos.xml", { primeiro: 2026, ultimo: 2026 });
  const casos = [
    { id: "C1", regra: "PIX: só os 4 últimos dígitos da conta", texto: "Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56)." },
    { id: "C2", regra: "boleto: o código de barras não aparece", texto: "Preciso do comprovante da Orbital Sistemas Ltda (R$ 2.345,67)." },
  ];
  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      const d = decidirPedido(caso.texto, ANA_MARKETING, comprovantes);
      assert.equal(d.acao, "enviar");
      const linha = linhaDePredicao(PEDIDO, d).join(" | ");
      assert.ok(!linha.includes("98765") && !linha.includes(CONTA), "conta completa na saída");
      assert.ok(!linha.includes(CODIGO_DE_BARRAS.slice(0, 12)), "código de barras na saída");
      assert.doesNotMatch(redigirResposta(d), /\d{5,}/);
    });
  }
  test("C3: a resposta do PIX cita os 4 últimos dígitos, e só eles", () => {
    const d = decidirPedido(casos[0]?.texto ?? "", ANA_MARKETING, comprovantes);
    assert.match(redigirResposta(d), /final 7654/);
  });
});
