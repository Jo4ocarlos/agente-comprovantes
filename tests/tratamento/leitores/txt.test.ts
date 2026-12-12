import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { lerTxt, layoutDoTxt } from "../../../src/tratamento/leitores/txt.ts";

const JANELA = { primeiro: 2026, ultimo: 2026 };

// Dados sintéticos, imitando os três layouts de TXT do dicionario_layouts.md.
const CABECALHO = "protocolo;data;valor;favorecido;cnpj;centro_custo;forma;conta_destino;via";
const LINHA_PV = "PAG-2026-000123;07-jun-2026;R$ 5.956,42;Pulsar Transportes ME;99.300.111/0001-00;CC-COM-01;Transferência PIX;001/1234/98765-4;1";
const LINHA_BARRA = "2026-06-07|Alvorada Consultoria S.A.|99.300.842/0001-00|5956,42|Transf. TED|CC-RH-04|PAG-2026-000456|2|001/1234/98765-4";
// data(8) valor(13) cnpj(14) favorecido(40) cc(10) protocolo(14) forma(3) via(1) = 103
const LINHA_FIXA = "20260607" + "0000000592666" + "99300241000100" + "AMBAR PRODUCOES LTDA".padEnd(40) + "CC-JUR-03".padEnd(10) + "PAG2026000789".padEnd(14) + "PIX" + "1";

describe("lerTxt", () => {
  test("T1: o layout sai do conteúdo, não do nome do arquivo", () => {
    assert.equal(layoutDoTxt(`${CABECALHO}\n${LINHA_PV}`), "ponto-e-virgula");
    assert.equal(layoutDoTxt(LINHA_BARRA), "barra");
    assert.equal(layoutDoTxt(LINHA_FIXA), "largura-fixa");
  });

  test("T2: TXT com ponto e vírgula lê os campos pelo cabeçalho", () => {
    const [c] = lerTxt(`${CABECALHO}\r\n${LINHA_PV}\r\n`, "a.txt", JANELA).comprovantes;
    assert.deepEqual(
      [c?.protocolo, c?.data, c?.valor, c?.fornecedorNormalizado, c?.centroCusto, c?.forma, c?.contaFinal, c?.via, c?.posicao],
      ["PAG2026000123", "2026-06-07", 595642, "pulsar transportes me", "CC-COM-01", "PIX", "7654", 1, "linha 2"],
    );
  });

  test("T3: TXT com barra lê os campos na ordem fixa", () => {
    const [c] = lerTxt(LINHA_BARRA, "b.txt", JANELA).comprovantes;
    assert.deepEqual([c?.protocolo, c?.data, c?.valor, c?.forma, c?.via], ["PAG2026000456", "2026-06-07", 595642, "TED", 2]);
  });

  test("T4: separador duplicado depois da data é corrigido e registrado", () => {
    const duplicado = LINHA_BARRA.replace("2026-06-07|", "2026-06-07||");
    const { comprovantes, defeitos } = lerTxt(duplicado, "c.txt", JANELA);
    assert.equal(comprovantes[0]?.protocolo, "PAG2026000456");
    assert.ok(defeitos.some((d) => d.motivo.includes("corrigido")));
  });

  test("T5: linha com um campo a menos não é lida e vira defeito, sem a conta no texto", () => {
    const colada = LINHA_PV.replace("R$ 5.956,42;", "R$ 5.956,42");
    const { comprovantes, defeitos } = lerTxt(`${CABECALHO}\n${colada}`, "d.txt", JANELA);
    assert.equal(comprovantes.length, 0);
    assert.equal(defeitos[0]?.campo, "linha");
    assert.equal(defeitos[0]?.original, "");
  });

  test("T6: a linha de TOTAL do fim não é comprovante", () => {
    const { comprovantes, defeitos } = lerTxt(`${LINHA_BARRA}\nTOTAL|1|5956.42\n`, "e.txt", JANELA);
    assert.equal(comprovantes.length, 1);
    assert.equal(defeitos.length, 0);
  });

  test("T7: largura fixa lê data AAAAMMDD, centavos e nome em maiúsculas; não tem conta", () => {
    const [c] = lerTxt(LINHA_FIXA, "f.txt", JANELA).comprovantes;
    assert.deepEqual(
      [c?.data, c?.valor, c?.cnpj, c?.fornecedorNormalizado, c?.centroCusto, c?.protocolo, c?.forma, c?.via, c?.contaFinal],
      ["2026-06-07", 592666, "99300241000100", "ambar producoes ltda", "CC-JUR-03", "PAG2026000789", "PIX", 1, null],
    );
  });

  test("T8: largura fixa cortada não é lida e vira defeito", () => {
    const { comprovantes, defeitos } = lerTxt(LINHA_FIXA.slice(0, 80), "g.txt", JANELA);
    assert.equal(comprovantes.length, 0);
    assert.ok(defeitos[0]?.motivo.includes("80 caracteres"));
  });

  test("T9: valor em branco e negativo na largura fixa viram null e defeito (D17)", () => {
    const branco = LINHA_FIXA.slice(0, 8) + " ".repeat(13) + LINHA_FIXA.slice(21);
    const negativo = LINHA_FIXA.slice(0, 8) + "-000000727004" + LINHA_FIXA.slice(21);
    const { comprovantes, defeitos } = lerTxt(`${branco}\n${negativo}`, "h.txt", JANELA);
    assert.deepEqual(comprovantes.map((c) => c.valor), [null, null]);
    assert.deepEqual(defeitos.map((d) => d.campo), ["valor", "valor"]);
  });

  // D17: R$ 0,00 não é pagamento; é valor que falta, como o negativo. Vira null e o pagamento fica incerto (D18).
  test("T10: valor zerado vira null e defeito nos três layouts de TXT", () => {
    const fixa = LINHA_FIXA.slice(0, 8) + "0000000000000" + LINHA_FIXA.slice(21);
    const pv = `${CABECALHO}\n${LINHA_PV.replace("R$ 5.956,42", "R$ 0,00")}`;
    const barra = LINHA_BARRA.replace("5956,42", "0.00");
    for (const [texto, arquivo] of [[fixa, "z1.txt"], [pv, "z2.txt"], [barra, "z3.txt"]] as const) {
      const { comprovantes, defeitos } = lerTxt(texto, arquivo, JANELA);
      assert.equal(comprovantes[0]?.valor, null, arquivo);
      assert.deepEqual(defeitos.map((d) => [d.campo, d.motivo]), [["valor", "valor zerado"]], arquivo);
    }
  });
});
