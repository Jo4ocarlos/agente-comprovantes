import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarForma } from "../../../src/tratamento/normalizacao/forma.ts";
import { quatroUltimosDigitos } from "../../../src/tratamento/leitores/campos.ts";

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarForma", () => {
  const casos: Caso[] = [
    { id: "F1", regra: "Transferência PIX é PIX", entrada: "Transferência PIX", esperado: "PIX" },
    { id: "F2", regra: "pix em minúsculas é PIX", entrada: "pix", esperado: "PIX" },
    { id: "F3", regra: "Transf. TED é TED", entrada: "Transf. TED", esperado: "TED" },
    { id: "F4", regra: "Bol. é BOLETO", entrada: "Bol.", esperado: "BOLETO" },
    { id: "F5", regra: "boleto bancário é BOLETO", entrada: "boleto bancário", esperado: "BOLETO" },
    { id: "F6", regra: "forma desconhecida vira null", entrada: "cheque", esperado: null },
    { id: "F7", regra: "forma ausente vira null", entrada: undefined, esperado: null },
  ];
  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => assert.equal(normalizarForma(caso.entrada), caso.esperado));
  }
});

// Regra 4: no máximo os 4 últimos dígitos da conta; código de barras é omitido.
describe("quatroUltimosDigitos", () => {
  const casos: Caso[] = [
    { id: "M1", regra: "banco/agência/conta fica só com os 4 últimos dígitos", entrada: "260/4521/12345-2", esperado: "3452" },
    { id: "M2", regra: "conta do atributo do XML fica com os 4 últimos dígitos", entrada: "98765-4", esperado: "7654" },
    { id: "M3", regra: "código de barras de boleto é omitido", entrada: "12345678901234567890123456789012345678901234567", esperado: null },
    { id: "M4", regra: "conta vazia vira null", entrada: "", esperado: null },
  ];
  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => assert.equal(quatroUltimosDigitos(caso.entrada), caso.esperado));
  }
});
