import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarValor } from "../../../src/tratamento/normalizacao/valor.ts";

// Contrato: normalizarValor(texto) devolve o valor em centavos inteiros, ou null.
// Centavos porque, em JavaScript, 2289.30 * 100 dá 228930.00000000003 (D11, passo 1; D17).

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: number | null };

describe("normalizarValor", () => {
  const casos: Caso[] = [
    // Formatos reais dos comprovantes e dos pedidos.
    { id: "V1", regra: "valor com R$ e milhar vira centavos", entrada: "R$ 5.956,42", esperado: 595642 },
    { id: "V2", regra: "valor no formato americano vira centavos", entrada: "5926.66", esperado: 592666 },
    { id: "V3", regra: "valor do pedido sem R$ vira centavos", entrada: "27.907,02", esperado: 2790702 },
    { id: "V4", regra: "2.289,30 dá 228930 exato, sem erro de ponto flutuante", entrada: "R$ 2.289,30", esperado: 228930 },
    { id: "V7", regra: "dois pontos de milhar", entrada: "R$ 1.234.567,89", esperado: 123456789 },

    // Bordas.
    { id: "V5", regra: "R$ colado no número", entrada: "R$5.956,42", esperado: 595642 },
    { id: "V6", regra: "vírgula decimal sem separador de milhar", entrada: "5956,42", esperado: 595642 },
    // Decisão do João (10/12): três dígitos depois do separador é milhar.
    { id: "V8", regra: "5.956 é cinco mil, não cinco reais", entrada: "5.956", esperado: 595600 },

    // Na dúvida, null (D17).
    { id: "V9a", regra: "texto vazio vira null", entrada: "", esperado: null },
    { id: "V9b", regra: "texto sem número vira null", entrada: "abc", esperado: null },
    { id: "V9c", regra: "campo ausente vira null", entrada: undefined, esperado: null },
    // 155 negativos nos XML: negativo é defeito da base (D17).
    { id: "V10a", regra: "valor negativo vira null", entrada: "-1.234,56", esperado: null },
    { id: "V10b", regra: "valor negativo com R$ vira null", entrada: "R$ -1.234,56", esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarValor(caso.entrada), caso.esperado);
    });
  }
});
