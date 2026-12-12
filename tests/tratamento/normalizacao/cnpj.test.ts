import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarCnpj } from "../../../src/tratamento/normalizacao/cnpj.ts";

// Contrato: normalizarCnpj(texto) devolve os 14 dígitos, como texto, ou null.
// Texto e não número: CNPJ é identificador, não quantidade.
// É a chave que liga o comprovante ao cadastro de fornecedores e, por ele, ao centro de
// custo padrão (D15, regra 2). Um CNPJ errado pode apontar outro fornecedor: na dúvida, null.
// Os dígitos verificadores não são conferidos: a base avisa que os CNPJs são inválidos.

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarCnpj", () => {
  const casos: Caso[] = [
    { id: "J1", regra: "CNPJ com pontuação vira só dígitos", entrada: "99.300.776/0001-00", esperado: "99300776000100" },
    { id: "J2", regra: "CNPJ só com dígitos continua igual", entrada: "99300776000100", esperado: "99300776000100" },
    { id: "J3", regra: "espaço depois da barra é ignorado", entrada: "99.300.776/ 0001-00", esperado: "99300776000100" },

    { id: "J4", regra: "CNPJ com 13 dígitos vira null", entrada: "99.300.776/0001-0", esperado: null },
    { id: "J5", regra: "letra O no lugar do zero vira null", entrada: "99.3O0.776/0001-00", esperado: null },
    { id: "J6a", regra: "CNPJ vazio vira null", entrada: "", esperado: null },
    { id: "J6b", regra: "CNPJ ausente vira null", entrada: undefined, esperado: null },
    { id: "J7", regra: "centro de custo na coluna do CNPJ vira null", entrada: "CC-MKT-99", esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarCnpj(caso.entrada), caso.esperado);
    });
  }
});
