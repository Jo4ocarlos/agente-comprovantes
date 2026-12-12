import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarData, type JanelaDeAnos } from "../../../src/tratamento/normalizacao/data.ts";

// Contrato: normalizarData(texto, janela) devolve "aaaa-mm-dd" ou null.
// Texto e não Date: o Date do JavaScript tem fuso, e "2026-01-20" vira 19/01 às 21h em Brasília.
// A janela de anos entra como parâmetro (o domínio não lê relógio): a base é de 2026.
const JANELA: JanelaDeAnos = { primeiro: 2026, ultimo: 2026 };

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarData", () => {
  const casos: Caso[] = [
    // Formatos encontrados nos comprovantes, todos para ano-mês-dia (D11, passo 1).
    { id: "D1", regra: "ano-mês-dia continua igual", entrada: "2026-01-01", esperado: "2026-01-01" },
    { id: "D2", regra: "dia-mês abreviado-ano vira ano-mês-dia", entrada: "07-jan-2026", esperado: "2026-01-07" },
    { id: "D3", regra: "mês abreviado em maiúsculas também é lido", entrada: "07-JAN-2026", esperado: "2026-01-07" },
    { id: "D4", regra: "data com barra é dia/mês/ano (D12)", entrada: "20/01/2026", esperado: "2026-01-20" },
    { id: "D8", regra: "dia/mês/ano com dois dígitos vira 20aa", entrada: "13/01/26", esperado: "2026-01-13" },
    { id: "D13a", regra: "mês em português: fev", entrada: "15-fev-2026", esperado: "2026-02-15" },
    { id: "D13b", regra: "mês em português: abr", entrada: "15-abr-2026", esperado: "2026-04-15" },
    { id: "D13c", regra: "mês em português: mai", entrada: "15-mai-2026", esperado: "2026-05-15" },
    { id: "D13d", regra: "mês em português: ago", entrada: "15-ago-2026", esperado: "2026-08-15" },
    { id: "D13e", regra: "mês em português: set", entrada: "15-set-2026", esperado: "2026-09-15" },
    { id: "D13f", regra: "mês em português: out", entrada: "15-out-2026", esperado: "2026-10-15" },
    { id: "D15", regra: "espaços nas pontas são ignorados", entrada: " 13/01/2026 ", esperado: "2026-01-13" },

    // Data impossível: na dúvida, null, nunca um palpite.
    { id: "D5", regra: "31 de fevereiro não existe", entrada: "31/02/2026", esperado: null },
    { id: "D6a", regra: "mês 13 não existe", entrada: "05/13/2026", esperado: null },
    { id: "D6b", regra: "mês 00 não existe", entrada: "04/00/2026", esperado: null },
    { id: "D6c", regra: "mês 13 também no formato ano-mês-dia", entrada: "2026-13-01", esperado: null },
    { id: "D10", regra: "mês escrito xxx não é mês", entrada: "09-xxx-2026", esperado: null },

    // Ano fora da janela da base: 2016, 2027 e 2062 aparecem em todos os formatos.
    { id: "D9a", regra: "ano 27 com dois dígitos fica fora da janela", entrada: "13/01/27", esperado: null },
    { id: "D9b", regra: "ano 62 com dois dígitos fica fora da janela", entrada: "13/01/62", esperado: null },
    { id: "D9c", regra: "ano 16 com dois dígitos fica fora da janela", entrada: "13/01/16", esperado: null },
    { id: "D11a", regra: "ano 2062 com quatro dígitos fica fora da janela", entrada: "13/01/2062", esperado: null },
    { id: "D11b", regra: "ano 2027 em ano-mês-dia fica fora da janela", entrada: "2027-01-13", esperado: null },
    { id: "D11c", regra: "ano 2016 com mês abreviado fica fora da janela", entrada: "13-jan-2016", esperado: null },

    // Nada para ler.
    { id: "D7a", regra: "texto vazio vira null", entrada: "", esperado: null },
    { id: "D7b", regra: "campo ausente vira null", entrada: undefined, esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarData(caso.entrada, JANELA), caso.esperado);
    });
  }

  // A janela é um parâmetro, não um 2026 escrito no código.
  test("D16: com a janela 2025 a 2026, o ano 25 é aceito", () => {
    const janela: JanelaDeAnos = { primeiro: 2025, ultimo: 2026 };
    assert.equal(normalizarData("13/01/25", janela), "2025-01-13");
    assert.equal(normalizarData("13/01/2025", janela), "2025-01-13");
  });
});
