import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarProtocolo } from "../../../src/tratamento/normalizacao/protocolo.ts";

// Contrato: normalizarProtocolo(texto) devolve "PAG" + 10 dígitos, sem hífen, ou null.
// D11, passo 2: as vias de um pagamento são agrupadas pelo protocolo. Um texto que não é
// protocolo não pode virar uma chave de grupo, senão junta pagamentos diferentes.

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarProtocolo", () => {
  const casos: Caso[] = [
    { id: "P1", regra: "protocolo com hífen fica sem hífen", entrada: "PAG-2026-009387", esperado: "PAG2026009387" },
    { id: "P2", regra: "protocolo sem hífen continua igual", entrada: "PAG2026009387", esperado: "PAG2026009387" },
    { id: "P3", regra: "protocolo digitado em minúsculas e com espaços", entrada: " pag-2026-009387 ", esperado: "PAG2026009387" },

    // Sem protocolo: o que fazer com esses pagamentos ainda está em aberto (decisoes.md).
    { id: "P4a", regra: "protocolo vazio vira null", entrada: "", esperado: null },
    { id: "P4b", regra: "protocolo ausente vira null", entrada: undefined, esperado: null },

    // Coluna trocada ou colada nos TXT: não é protocolo, então null.
    { id: "P5", regra: "centro de custo na coluna do protocolo vira null", entrada: "CC-RH-03", esperado: null },
    { id: "P6", regra: "protocolo colado com a data vira null", entrada: "PAG-2026-0312012026-03-05", esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarProtocolo(caso.entrada), caso.esperado);
    });
  }
});
