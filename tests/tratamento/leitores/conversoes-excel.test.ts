import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { dataDeSerialExcel } from "../../../src/tratamento/leitores/conversoes-excel.ts";
import type { JanelaDeAnos } from "../../../src/tratamento/normalizacao/data.ts";

// Contrato: dataDeSerialExcel(numero, janela) devolve "aaaa-mm-dd" ou null.
// Fica em tratamento/leitores, junto do leitor de Excel: só o Excel guarda data como número (D13).
// Depois de convertida, a data passa pela mesma janela de anos da normalizarData.
const JANELA: JanelaDeAnos = { primeiro: 2026, ultimo: 2026 };

type Caso = { id: string; regra: string; entrada: number; esperado: string | null };

describe("dataDeSerialExcel", () => {
  const casos: Caso[] = [
    { id: "E1", regra: "número de série 46042 é 20/01/2026", entrada: 46042, esperado: "2026-01-20" },
    { id: "E2", regra: "virada do ano: 46023 é 01/01/2026", entrada: 46023, esperado: "2026-01-01" },
    { id: "E3", regra: "a fração do dia (a hora) é descartada", entrada: 46042.75, esperado: "2026-01-20" },
    { id: "E4a", regra: "zero não é data", entrada: 0, esperado: null },
    { id: "E4b", regra: "número negativo não é data", entrada: -1, esperado: null },
    { id: "E4c", regra: "NaN não é data", entrada: Number.NaN, esperado: null },
    { id: "E5", regra: "data fora da janela de anos vira null", entrada: 45658, esperado: null }, // 01/01/2025
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(dataDeSerialExcel(caso.entrada, JANELA), caso.esperado);
    });
  }
});
