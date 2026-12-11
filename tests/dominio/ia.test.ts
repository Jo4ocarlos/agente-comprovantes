import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { camposDaResposta, combinarExtracao, mascararParaIa, validarExtracaoIa, validarRascunho, type CamposDaResposta } from "../../src/dominio/ia.ts";
import { extrairPedido } from "../../src/dominio/extracao.ts";
import { ANA_MARKETING, CADASTRO, TEO_TECH, comprovante, decidirPedido } from "../ajuda/cenario.ts";

describe("validarExtracaoIa: saída inválida é falha (D10)", () => {
  const valida = { fornecedor: "Orbital", data: "13 de maio", valor: null, protocolo: null };
  test("V1: as 4 chaves, texto ou null: aceita", () => assert.deepEqual(validarExtracaoIa(valida), valida));
  test("V2: chave a mais (ex.: 'acao') é recusada: a IA não decide a ação", () => assert.equal(validarExtracaoIa({ ...valida, acao: "enviar" }), null));
  test("V3: chave faltando é recusada", () => assert.equal(validarExtracaoIa({ fornecedor: "Orbital" }), null));
  test("V4: tipo errado é recusado", () => assert.equal(validarExtracaoIa({ ...valida, valor: 1234.56 }), null));
  test("V5: texto longo demais é recusado", () => assert.equal(validarExtracaoIa({ ...valida, fornecedor: "x".repeat(151) }), null));
});

describe("combinarExtracao: o que a IA leu passa pelas mesmas regras", () => {
  test("C1: o nome lido pela IA é conferido no cadastro, e a data lida segue a D12", () => {
    const regra = extrairPedido("oi, aquele comprovante, sabe?", "2026-11-10", CADASTRO.fornecedores);
    const e = combinarExtracao(regra, { fornecedor: "Orbital Sistemas", data: "13 de maio", valor: null, protocolo: null }, "2026-11-10", CADASTRO.fornecedores);
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Orbital Sistemas Ltda"]);
    assert.deepEqual(e.data, { tipo: "dia-mes", dia: 13, mes: 5 });
    assert.equal(e.origem, "ia");
  });
  test("C2: nome que a IA leu e não está no cadastro não vira fornecedor", () => {
    const regra = extrairPedido("oi", "2026-11-10", CADASTRO.fornecedores);
    const e = combinarExtracao(regra, { fornecedor: "Empresa Inventada", data: null, valor: null, protocolo: null }, "2026-11-10", CADASTRO.fornecedores);
    assert.deepEqual(e.fornecedores, []);
  });
  test("C3: regra 4: sequências de 5 dígitos ou mais não vão para o modelo", () => {
    assert.equal(mascararParaIa("conta 12345-6, agência 1234, R$ 1.234,56"), "conta [número omitido]-6, agência 1234, R$ 1.234,56");
  });
});

describe("camposDaResposta: só o envio leva dados do pagamento (regras 1, 2 e 4)", () => {
  test("D1: ao enviar, vão fornecedor, data, valor e os 4 últimos dígitos", () => {
    const d = decidirPedido("Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56).", ANA_MARKETING, [comprovante()]);
    assert.deepEqual(camposDaResposta(d), {
      acao: "enviar", primeiro_nome: "Ana", fornecedor: "Raiz Engenharia Ltda", data: "10/03/2026", valor: "R$ 1.234,56", conta_final: "7654", o_que_perguntar: null,
    });
  });
  test("D2: escalado por permissão, nenhum dado do pagamento vai ao modelo", () => {
    const d = decidirPedido("Preciso do comprovante da Raiz Engenharia Ltda (R$ 1.234,56).", TEO_TECH, [comprovante()]);
    assert.equal(d.acao, "escalar");
    const c = camposDaResposta(d);
    assert.deepEqual([c.fornecedor, c.data, c.valor, c.conta_final], [null, null, null, null]);
  });
});

describe("validarRascunho: o rascunho da IA é conferido antes de usar", () => {
  const ENVIO: CamposDaResposta = { acao: "enviar", primeiro_nome: "Ana", fornecedor: "Raiz Engenharia Ltda", data: "10/03/2026", valor: "R$ 1.234,56", conta_final: "7654", o_que_perguntar: null };
  const ESCALA: CamposDaResposta = { ...ENVIO, acao: "escalar", fornecedor: null, data: null, valor: null, conta_final: null };
  const BOM = "Olá, Ana. Segue em anexo o comprovante da Raiz Engenharia Ltda, de 10/03/2026, no valor de R$ 1.234,56.";
  test("W1: envio com fornecedor, data e valor certos: aceito", () => assert.equal(validarRascunho(BOM, ENVIO), BOM));
  test("W2: mais de 5 linhas: recusado", () => assert.equal(validarRascunho(`${BOM}\n2\n3\n4\n5\n6`, ENVIO), null));
  test("W3: sequência de 5 dígitos (conta, código de barras): recusado (regra 4)", () => assert.equal(validarRascunho(`${BOM} Conta 98765-4.`, ENVIO), null));
  test("W4: envio sem o valor: recusado", () => assert.equal(validarRascunho("Olá, Ana. Segue o comprovante da Raiz Engenharia Ltda, de 10/03/2026.", ENVIO), null));
  test("W5: envio com outra data: recusado", () => assert.equal(validarRascunho(`${BOM} Pago em 11/03/2026.`, ENVIO), null));
  test("W6: escalado com valor no texto: recusado", () => assert.equal(validarRascunho("Olá, Ana. O pagamento de R$ 1.234,56 foi encaminhado.", ESCALA), null));
  test("W7: escalado prometendo anexo: recusado", () => assert.equal(validarRascunho("Olá, Ana. Segue o comprovante em anexo.", ESCALA), null));
  test("W8: escalado sem dado de pagamento: aceito", () => {
    const t = "Olá, Ana. Seu pedido foi encaminhado ao time financeiro, que vai retornar em breve.";
    assert.equal(validarRascunho(t, ESCALA), t);
  });
  // Regras 1 e 2: um dos pagamentos achados pode ser de outra área; a pergunta não diz quantos há.
  const PERGUNTA: CamposDaResposta = { ...ESCALA, acao: "pedir_informacao", o_que_perguntar: "a data do pagamento" };
  test("W9: pergunta que diz quantos pagamentos foram achados: recusada", () => {
    assert.equal(validarRascunho("Olá, Ana. Encontramos mais de um pagamento. Pode informar a data do pagamento?", PERGUNTA), null);
    assert.equal(validarRascunho("Olá, Ana. Achamos dois pagamentos possíveis. Qual a data?", PERGUNTA), null);
  });
  test("W10: pergunta sem citar pagamento: aceita", () => {
    const t = "Olá, Ana. Para localizarmos o comprovante certo, pode informar a data do pagamento?";
    assert.equal(validarRascunho(t, PERGUNTA), t);
  });
});
