import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { centavosDeLarguraFixa } from "../../../src/tratamento/leitores/conversoes-largura-fixa.ts";

// Contrato: centavosDeLarguraFixa(texto) devolve os centavos, ou null.
// O campo tem 13 posições, só dígitos, completado com zeros (dicionario_layouts.md).
// Fica no leitor (tratamento/leitores): é o layout que diz que o campo está em centavos. Passado para o
// normalizarValor, "0000000592666" viraria R$ 592.666,00 (D13).
// Quando vier null, o leitor registra o defeito com o texto original.

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: number | null };

describe("centavosDeLarguraFixa", () => {
  const casos: Caso[] = [
    { id: "L1", regra: "13 dígitos com zeros à esquerda são centavos", entrada: "0000000592666", esperado: 592666 },
    { id: "L2", regra: "valor em branco vira null", entrada: "             ", esperado: null },
    { id: "L3", regra: "valor negativo vira null", entrada: "-000000727004", esperado: null },
    { id: "L4", regra: "letra no meio do valor vira null", entrada: "00000005926A6", esperado: null },
    { id: "L5", regra: "espaços no lugar dos zeros fogem do layout e viram null", entrada: "       592666", esperado: null },
    { id: "L6", regra: "linha cortada antes do valor vira null", entrada: "", esperado: null },
    { id: "L7", regra: "campo ausente vira null", entrada: undefined, esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(centavosDeLarguraFixa(caso.entrada), caso.esperado);
    });
  }
});
