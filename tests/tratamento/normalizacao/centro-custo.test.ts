import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarCentroCusto } from "../../../src/tratamento/normalizacao/centro-custo.ts";

// Contrato: normalizarCentroCusto(texto) devolve "CC-XXX-99", o texto como veio, ou null.
// null significa só AUSENTE (D15: usa o centro de custo padrão do fornecedor).
// Normalizar não consulta o cadastro: código inexistente é decidido pela política (D15).

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarCentroCusto", () => {
  const casos: Caso[] = [
    // Escrito de outro jeito: normaliza e segue (D15).
    { id: "C1", regra: "código no padrão continua igual", entrada: "CC-MKT-01", esperado: "CC-MKT-01" },
    { id: "C2", regra: "código sem hífens ganha os hífens", entrada: "CCMKT01", esperado: "CC-MKT-01" },
    { id: "C3", regra: "código sem o prefixo CC ganha o prefixo", entrada: "MKT-03", esperado: "CC-MKT-03" },
    { id: "C6", regra: "código em minúsculas vai para maiúsculas", entrada: "cc-mkt-01", esperado: "CC-MKT-01" },
    { id: "C8", regra: "área de duas letras (RH) sem hífens", entrada: "CCRH01", esperado: "CC-RH-01" },
    { id: "C9", regra: "número de um dígito ganha o zero", entrada: "CC-MKT-1", esperado: "CC-MKT-01" },
    { id: "C10", regra: "área de duas letras sem o prefixo CC", entrada: "RH-03", esperado: "CC-RH-03" },
    { id: "C11", regra: "área de duas letras em minúsculas", entrada: "cc-rh-01", esperado: "CC-RH-01" },
    { id: "C12", regra: "espaços nas pontas são ignorados", entrada: " CC-MKT-01 ", esperado: "CC-MKT-01" },

    // Inexistente: continua bem formado; quem escala é a política (D15).
    { id: "C4", regra: "código inexistente no cadastro passa sem mudança", entrada: "CC-FAC-99", esperado: "CC-FAC-99" },

    // Ausente: null, e a política usa o padrão do fornecedor (D15, regra 2).
    { id: "C5a", regra: "tag vazia é ausente", entrada: "", esperado: null },
    { id: "C5b", regra: "só espaços é ausente", entrada: "   ", esperado: null },
    { id: "C5c", regra: "tag que não existe é ausente", entrada: undefined, esperado: null },

    // Fora de qualquer padrão: volta como veio, não acha no cadastro e escala.
    // Na dúvida, inexistente, nunca ausente: ausente daria o padrão do fornecedor e
    // poderia mandar o comprovante para a área errada (o erro mais grave).
    { id: "C7", regra: "código fora de qualquer padrão volta como veio, para escalar", entrada: "MARKETING", esperado: "MARKETING" },
    { id: "C13", regra: "código com três dígitos volta como veio, para escalar", entrada: "CC-MKT-001", esperado: "CC-MKT-001" },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarCentroCusto(caso.entrada), caso.esperado);
    });
  }
});
