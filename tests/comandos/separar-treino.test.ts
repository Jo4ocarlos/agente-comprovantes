import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { separarTreino, tipoDeMotivo, type RespostaTreino } from "../../src/comandos/separar-treino.ts";
import { lerCsv, escreverCsv } from "../../src/tratamento/arquivos/csv.ts";

const resposta = (id: string, acao: string, motivo: string): RespostaTreino => ({ id_pedido: id, acao, protocolo: "", arquivo: "", motivo });
const muitos = (n: number, acao: string, motivo: string, prefixo: string) =>
  Array.from({ length: n }, (_, i) => resposta(`${prefixo}-${i}`, acao, motivo));

describe("separarTreino (D14)", () => {
  // 68 + 25 + 5 = 98 casos sintéticos: a medição fica com round(98/4) = 25 (24 + uma sobra).
  const treino = [
    ...muitos(68, "enviar", "Pagamento único identificado; área dona.", "U"),
    ...muitos(25, "escalar", "Solicitante da área Tech; o centro de custo...", "A"),
    ...muitos(5, "escalar", "Folha: solicitante não é de RH.", "F"),
  ];
  const { desenvolvimento, medicao } = separarTreino(treino);

  test("S1: a medição fica com 1/4 do total e o desenvolvimento com o resto", () => {
    assert.equal(medicao.length, 25);
    assert.equal(desenvolvimento.length, 73);
  });

  test("S2: cada tipo de motivo aparece dos dois lados, inclusive o raro de 5 casos", () => {
    for (const tipo of new Set(treino.map(tipoDeMotivo))) {
      assert.ok(medicao.some((r) => tipoDeMotivo(r) === tipo), `falta ${tipo} na medição`);
      assert.ok(desenvolvimento.some((r) => tipoDeMotivo(r) === tipo), `falta ${tipo} no desenvolvimento`);
    }
  });

  test("S3: a mesma entrada dá sempre a mesma separação, em qualquer ordem", () => {
    const outra = separarTreino([...treino].reverse());
    assert.deepEqual(new Set(outra.medicao.map((r) => r.id_pedido)), new Set(medicao.map((r) => r.id_pedido)));
  });

  test("S4: motivos do mesmo modelo de frase caem no mesmo tipo", () => {
    assert.equal(
      tipoDeMotivo(resposta("1", "escalar", "Solicitante da área Jurídico; o centro de custo CC-FIN-01 pertence a Finanças.")),
      tipoDeMotivo(resposta("2", "escalar", "Solicitante da área Tech; o centro de custo CC-FAC-02 pertence a Facilities.")),
    );
  });
});

describe("CSV", () => {
  test("C1: campo entre aspas com vírgula, aspas dobradas e quebra de linha", () => {
    const texto = 'id,texto\r\nPED-1,"oi, tudo ""bem""?\nlinha 2"\r\nPED-2,simples\r\n';
    assert.deepEqual(lerCsv(texto), [{ id: "PED-1", texto: 'oi, tudo "bem"?\nlinha 2' }, { id: "PED-2", texto: "simples" }]);
  });
  test("C2: escrever põe tudo entre aspas e numa linha só (D9)", () => {
    assert.equal(escreverCsv(["a", "b"], [['x, "y"', "l1\nl2"]]), '"a","b"\n"x, ""y""","l1 l2"\n');
  });
});
