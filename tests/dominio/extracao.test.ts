import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { acharFornecedorPorNome, extrairPedido, distancia } from "../../src/dominio/extracao.ts";
import { CADASTRO } from "../ajuda/cenario.ts";

const extrair = (texto: string, data = "2026-11-10") => extrairPedido(texto, data, CADASTRO.fornecedores);

describe("extrairPedido: fornecedor (D2, D11)", () => {
  test("X1: nome inteiro com sufixo acha só aquele fornecedor, não o de outro sufixo", () => {
    const e = extrair("Podem me mandar o comprovante da Raiz Engenharia Ltda?");
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Raiz Engenharia Ltda"]);
    assert.equal(e.comoAchouFornecedor, "exato");
  });
  test("X2: uma letra faltando no nome acha por aproximação", () => {
    const e = extrair("Preciso do comprovante da Orbitl Sistemas Ltda.");
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Orbital Sistemas Ltda"]);
    assert.equal(e.comoAchouFornecedor, "aproximado");
  });
  test("X3: empresa que não está no cadastro não vira palpite: nenhum fornecedor, nome citado guardado", () => {
    const e = extrair("Preciso do comprovante da Zênite Construções Ltda de março.");
    assert.deepEqual(e.fornecedores, []);
    assert.equal(e.nomeCitado, "zenite construcoes ltda");
  });
  test("X4: 'folha' aponta para o fornecedor da folha de pagamento (regra 1)", () => {
    assert.deepEqual(extrair("comprovante da folha de julho").fornecedores.map((f) => f.nome), ["Folha de pagamento - Colaboradores"]);
  });
  test("X6: 'do fornecedor Orbital Sistemas, é urgente': o nome sem sufixo é lido depois de duas preposições", () => {
    const e = extrair("Preciso do comprovante de pagamento do fornecedor Orbital Sistemas, é urgente.");
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Orbital Sistemas Ltda"]);
    assert.equal(e.comoAchouFornecedor, "comeco");
  });
  test("X7: o nome citado para na pontuação e na quebra de linha (assinatura do e-mail não entra)", () => {
    assert.equal(extrair("comprovante da Sirius Comunicação\nObrigado,\nAna Lima").nomeCitado, "sirius comunicacao");
  });
  test("X5: distância de edição conta letras trocadas, faltando e sobrando", () => {
    assert.equal(distancia("orbitl", "orbital", 2), 1);
    assert.equal(distancia("raiz", "roiz", 2), 1);
    assert.equal(distancia("abc", "xyzabc", 2), 3);
  });
});

describe("extrairPedido: data (D12)", () => {
  const casos: { id: string; regra: string; texto: string; esperado: unknown }[] = [
    { id: "D1", regra: "barra sem ano é dia/mês", texto: "do 16/09?", esperado: { tipo: "dia-mes", dia: 16, mes: 9 } },
    { id: "D2", regra: "ano-mês-dia é data exata", texto: "feito em 2026-01-13.", esperado: { tipo: "exata", data: "2026-01-13" } },
    { id: "D3", regra: "por extenso sem ano é dia/mês", texto: "feito em 13 de maio.", esperado: { tipo: "dia-mes", dia: 13, mes: 5 } },
    { id: "D4", regra: "só o mês vira filtro de mês", texto: "referente a janeiro?", esperado: { tipo: "mes", mes: 1, ano: null } },
    { id: "D5", regra: "mês/ano da folha vira filtro de mês com ano", texto: "folha de pagamento de 09/2026?", esperado: { tipo: "mes", mes: 9, ano: 2026 } },
    { id: "D6", regra: "'ontem' é calculado a partir da data do pedido", texto: "que saiu ontem.", esperado: { tipo: "exata", data: "2026-11-09" } },
    { id: "D7", regra: "sem data no texto, sem filtro de data", texto: "da Raiz Engenharia Ltda", esperado: null },
  ];
  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => assert.deepEqual(extrair(caso.texto).data, caso.esperado));
  }
});

describe("extrairPedido: valor e protocolo", () => {
  test("V1: valor com R$ e milhar é exato, em centavos", () => {
    assert.deepEqual(extrair("O valor foi R$ 18.227,78.").valor, { tipo: "exato", centavos: 1822778 });
  });
  test("V2: valor sem R$ entre parênteses é exato", () => {
    assert.deepEqual(extrair("da Raiz Engenharia Ltda (7.569,90) para").valor, { tipo: "exato", centavos: 756990 });
  });
  test("V3: 'uns R$ 15,4 mil' vira uma faixa de uma unidade da última casa para cada lado", () => {
    assert.deepEqual(extrair("uns R$ 15,4 mil.").valor, { tipo: "faixa", minimo: 1530000, maximo: 1550000 });
  });
  test("V4: a data dia/mês não é lida como valor", () => {
    assert.equal(extrair("do 16/09?").valor, null);
  });
  test("V5: protocolo citado no texto é normalizado", () => {
    assert.equal(extrair("o PAG-2026-000123, por favor").protocolo, "PAG2026000123");
  });
});

describe("Nome com erro de grafia: vizinhos da margem (D21, revisão de 11/12)", () => {
  const POMAR = { nome: "Pomar Sistemas Ltda", nomeNormalizado: "pomar sistemas ltda", cnpj: "99000011000100", centroCustoPadrao: "CC-MKT-01" };
  const POMBO = { nome: "Pombo Sistemas Ltda", nomeNormalizado: "pombo sistemas ltda", cnpj: "99000012000100", centroCustoPadrao: "CC-MKT-01" };
  const LISTA = [...CADASTRO.fornecedores, POMAR, POMBO];

  test("X10: nome a 1 letra de um fornecedor e a 2 de outro: o primeiro é o mais próximo, o segundo é vizinho", () => {
    const e = extrairPedido("Comprovante da Pomer Sistemas Ltda, por favor.", "2026-11-10", LISTA);
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Pomar Sistemas Ltda"]);
    assert.deepEqual(e.vizinhos.map((f) => f.nome), ["Pombo Sistemas Ltda"]);
  });
  test("X11: o segundo fornecedor a 2 letras ou mais além do mais próximo não é vizinho", () => {
    // "Pomxr" está a 1 letra de "Pomar" e a 3 de "Lombo": 2 letras além do mais próximo.
    const LOMBO = { ...POMBO, nome: "Lombo Sistemas Ltda", nomeNormalizado: "lombo sistemas ltda" };
    const e = extrairPedido("Comprovante da Pomxr Sistemas Ltda.", "2026-11-10", [POMAR, LOMBO]);
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Pomar Sistemas Ltda"]);
    assert.deepEqual(e.vizinhos, []);
  });
  test("X12: o nome lido pela IA passa pela mesma margem", () => {
    const e = acharFornecedorPorNome("Pomer Sistemas Ltda", LISTA);
    assert.deepEqual(e.fornecedores.map((f) => f.nome), ["Pomar Sistemas Ltda"]);
    assert.deepEqual(e.vizinhos.map((f) => f.nome), ["Pombo Sistemas Ltda"]);
  });
  test("X13: nome exato não tem vizinhos", () => {
    assert.deepEqual(extrairPedido("Comprovante da Pomar Sistemas Ltda.", "2026-11-10", LISTA).vizinhos, []);
  });
});
