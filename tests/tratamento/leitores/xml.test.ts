import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { lerXml } from "../../../src/tratamento/leitores/xml.ts";

const JANELA = { primeiro: 2026, ultimo: 2026 };

// Dados sintéticos, imitando os dois layouts do dicionario_layouts.md.
const V1 = `<pagamento>
    <protocolo>PAG-2026-000123</protocolo>
    <dataPagamento>07-jan-2026</dataPagamento>
    <valor moeda="BRL">R$ 5.956,42</valor>
    <tipo>PIX</tipo>
    <favorecido><nome>Lacerda &amp; Pinheiro EPP</nome><cnpj>99.300.553/0001-00</cnpj></favorecido>
    <contaDestino banco="001" agencia="1234" conta="98765-4"/>
    <centroCusto>CCMKT01</centroCusto>
  </pagamento>`;

const V2 = `<Registro protocolo="PAG-2026-000456" data="13/01/26" vlr="476.52" forma="Bol." via="2" emitido="20/01/2026"><Fav cnpj="99.300.460/0001-00">Cerrado Soluções ME</Fav><CC>CC-RH-02</CC><CodBarras>12345678901234567890123456789012345678901234567</CodBarras></Registro>`;

describe("lerXml", () => {
  test("X1: registro v1 vira o registro comum, com tudo normalizado (D13)", () => {
    const { comprovantes } = lerXml(`<comprovantes>${V1}</comprovantes>`, "a.xml", JANELA);
    assert.deepEqual(comprovantes[0], {
      protocolo: "PAG2026000123", fornecedor: "Lacerda & Pinheiro EPP", fornecedorNormalizado: "lacerda & pinheiro epp",
      cnpj: "99300553000100", data: "2026-01-07", valor: 595642, centroCusto: "CC-MKT-01", forma: "PIX",
      contaFinal: "7654", via: 1, arquivo: "a.xml", posicao: "linha 1",
    });
  });

  test("X2: registro v2 lê os atributos, a 2ª via e omite o código de barras (regra 4)", () => {
    const [c] = lerXml(V2, "b.xml", JANELA).comprovantes;
    assert.equal(c?.protocolo, "PAG2026000456");
    assert.equal(c?.data, "2026-01-13");
    assert.equal(c?.valor, 47652);
    assert.equal(c?.forma, "BOLETO");
    assert.equal(c?.via, 2);
    assert.equal(c?.contaFinal, null);
    assert.equal(c?.centroCusto, "CC-RH-02");
  });

  test("X3: v1 e v2 no mesmo arquivo são lidos na ordem", () => {
    const { comprovantes } = lerXml(`<c>\n${V1}\n${V2}\n</c>`, "c.xml", JANELA);
    assert.deepEqual(comprovantes.map((c) => c.protocolo), ["PAG2026000123", "PAG2026000456"]);
  });

  test("X4: o elemento segundaVia marca a via 2 no v1 (regra 3)", () => {
    const comSegunda = V1.replace("</pagamento>", `<segundaVia emitidoEm="20/01/2026"/></pagamento>`);
    assert.equal(lerXml(comSegunda, "d.xml", JANELA).comprovantes[0]?.via, 2);
  });

  test("X5: centro de custo sem a tag ou com a tag vazia é ausente, null (D15)", () => {
    const semTag = V1.replace("<centroCusto>CCMKT01</centroCusto>", "");
    const vazia = V1.replace("<centroCusto>CCMKT01</centroCusto>", "<centroCusto/>");
    assert.equal(lerXml(semTag, "e.xml", JANELA).comprovantes[0]?.centroCusto, null);
    assert.equal(lerXml(vazia, "e.xml", JANELA).comprovantes[0]?.centroCusto, null);
  });

  test("X6: registro sem fechamento não engole o seguinte e vira defeito", () => {
    const quebrado = `<pagamento><protocolo>PAG-2026-000999</protocolo>\n${V1}`;
    const { comprovantes, defeitos } = lerXml(quebrado, "f.xml", JANELA);
    assert.deepEqual(comprovantes.map((c) => c.protocolo), ["PAG2026000123"]);
    assert.ok(defeitos.some((d) => d.motivo.includes("sem fechamento")));
  });

  test("X7: campo ilegível vira null e defeito, e o registro continua (D17, D18)", () => {
    const negativo = V1.replace("R$ 5.956,42", "-1.234,56");
    const { comprovantes, defeitos } = lerXml(negativo, "g.xml", JANELA);
    assert.equal(comprovantes[0]?.valor, null);
    assert.deepEqual(defeitos.map((d) => [d.campo, d.original]), [["valor", "-1.234,56"]]);
  });

  // D17: R$ 0,00 não é pagamento; é valor que falta, como o negativo. Vira null e o pagamento fica incerto (D18).
  test("X9: valor zerado vira null e defeito, no v1 e no v2", () => {
    const v1 = V1.replace("R$ 5.956,42", "0,00");
    const v2 = V2.replace('vlr="476.52"', 'vlr="0.00"');
    const { comprovantes, defeitos } = lerXml(`${v1}\n${v2}`, "z.xml", JANELA);
    assert.deepEqual(comprovantes.map((c) => c.valor), [null, null]);
    assert.deepEqual(defeitos.map((d) => [d.campo, d.original, d.motivo]), [["valor", "0,00", "valor zerado"], ["valor", "0.00", "valor zerado"]]);
  });

  test("X8: o defeito nunca traz a conta bancária (regra 4)", () => {
    const { defeitos } = lerXml(V1.replace("07-jan-2026", "09-xxx-2026"), "h.xml", JANELA);
    assert.ok(defeitos.every((d) => !d.original.includes("98765")));
  });
});
