// Testes do normalizarValor: escritos pelo João (combinado em 10/12/2026).
// Este arquivo fica sem asserções até lá. Os casos abaixo são a lista aprovada.
//
// Contrato: normalizarValor(texto) devolve o valor em centavos inteiros, ou null.
// Por que centavos: em JavaScript, 2289.30 * 100 dá 228930.00000000003.
// Comparar inteiros é exato (D11, passo 1).
//
// | #   | Entrada              | Esperado    | Origem e regra                                          |
// |-----|----------------------|-------------|---------------------------------------------------------|
// | V1  | "R$ 5.956,42"        | 595642      | real (comprovante)                                      |
// | V2  | "5926.66"            | 592666      | real (mesmo arquivo, formato americano)                 |
// | V3  | "27.907,02"          | 2790702     | real (pedido, sem R$)                                   |
// | V4  | "R$ 2.289,30"        | 228930      | real (o caso do ponto flutuante)                        |
// | V5  | "R$5.956,42"         | 595642      | borda (sem espaço depois do R$)                         |
// | V6  | "5956,42"            | 595642      | borda (sem separador de milhar)                         |
// | V7  | "R$ 1.234.567,89"    | 123456789   | real (formato 9.9.9,9 nos XML)                          |
// | V8  | "5.956"              | 595600      | decisão: 3 dígitos depois do separador = milhar         |
// | V9  | "", "abc", undefined | null        | borda (nada para ler)                                   |
// | V10 | "-1.234,56"          | null        | real (155 negativos nos XML): negativo é defeito, null  |
// | V10 | "R$ -1.234,56"       | null        | real (mesmo defeito, com R$)                            |
//
// Modelo, igual ao dos outros arquivos de teste desta pasta:
//
// import { describe, test } from "node:test";
// import assert from "node:assert/strict";
// import { normalizarValor } from "../../../src/dominio/normalizacao/valor.ts";
//
// describe("normalizarValor", () => {
//   const casos = [
//     { id: "V1", regra: "valor com R$ e milhar vira centavos", entrada: "R$ 5.956,42", esperado: 595642 },
//   ];
//   for (const caso of casos) {
//     test(`${caso.id}: ${caso.regra}`, () => {
//       assert.equal(normalizarValor(caso.entrada), caso.esperado);
//     });
//   }
// });
//
// Dica: para ter certeza de que o teste confere de verdade, troque um esperado
// de propósito e veja o teste falhar antes de deixá-lo certo.
