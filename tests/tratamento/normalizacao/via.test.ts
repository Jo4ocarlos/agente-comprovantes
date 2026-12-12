import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarVia } from "../../../src/tratamento/normalizacao/via.ts";

// Contrato: normalizarVia(texto) devolve o número da via (1, 2, ...) ou null.
// D11, passo 2: o arquivo informado é o da via mais recente, então a via precisa ser número.

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: number | null };

describe("normalizarVia", () => {
  const casos: Caso[] = [
    { id: "W1", regra: "via só com o número", entrada: "1", esperado: 1 },
    { id: "W2", regra: "2ª via vira 2", entrada: "2ª via", esperado: 2 },
    { id: "W5", regra: "1ª via vira 1", entrada: "1ª via", esperado: 1 },
    { id: "W3a", regra: "2a via, com a letra a, vira 2", entrada: "2a via", esperado: 2 },
    { id: "W3b", regra: "2º via, com o ordinal masculino, vira 2", entrada: "2º via", esperado: 2 },
    { id: "W4a", regra: "via vazia vira null", entrada: "", esperado: null },
    { id: "W4b", regra: "via ausente vira null", entrada: undefined, esperado: null },
    { id: "W6", regra: "via zero não existe", entrada: "0", esperado: null },
    { id: "W7", regra: "texto sem número vira null", entrada: "via", esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarVia(caso.entrada), caso.esperado);
    });
  }
});
