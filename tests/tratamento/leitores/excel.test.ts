import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { lerExcel } from "../../../src/tratamento/leitores/excel.ts";
import { lerCadastro } from "../../../src/tratamento/leitores/cadastro.ts";
import { criarXlsx } from "../../ajuda/criar-xlsx.ts";

const JANELA = { primeiro: 2026, ultimo: 2026 };

describe("lerExcel", () => {
  test("E6: linhas de título antes do cabeçalho são puladas; o cabeçalho é achado pelos nomes", () => {
    const planilha = criarXlsx({
      "Mar-26": [
        ["Relatório de pagamentos - março/2026"],
        ["Gerado pela Tesouraria"],
        [],
        ["ID", "Dt. Pagamento", "Valor (R$)", "Fornecedor", "CNPJ/CPF", "C. Custo", "Meio de pagamento", "Dados bancários", "Emissão"],
        ["PAG-2026-000123", "16/03/2026", 476.52, "Cerrado Soluções ME", "99.300.460/0001-00", "CC-MKT-01", "pix", "260/4521/12345-2", "1ª via"],
      ],
    });
    const [c] = lerExcel(planilha, "a.xlsx", JANELA).comprovantes;
    assert.deepEqual(
      [c?.protocolo, c?.data, c?.valor, c?.fornecedorNormalizado, c?.cnpj, c?.centroCusto, c?.forma, c?.contaFinal, c?.via, c?.posicao],
      ["PAG2026000123", "2026-03-16", 47652, "cerrado solucoes me", "99300460000100", "CC-MKT-01", "PIX", "3452", 1, "aba Mar-26, linha 5"],
    );
  });

  test("E7: colunas em outra ordem e outro vocabulário; data como número de série do Excel", () => {
    const planilha = criarXlsx({
      "Jan-26": [
        ["via", "tipo", "data_pgto", "vlr", "protocolo", "cc", "cnpj", "destino", "razao_social"],
        ["2ª via", "TED", 46042, "R$ 5.956,42", "PAG2026000456", "ccrh01", "99300586000100", "", "Pioneira Sistemas S.A."],
      ],
    });
    const [c] = lerExcel(planilha, "b.xlsx", JANELA).comprovantes;
    assert.deepEqual([c?.data, c?.valor, c?.via, c?.centroCusto, c?.fornecedor], ["2026-01-20", 595642, 2, "CC-RH-01", "Pioneira Sistemas S.A."]);
  });

  // D17: R$ 0,00 não é pagamento; é valor que falta, como o negativo. Vira null e o pagamento fica incerto (D18).
  test("E10: valor zerado, em texto ou em número, vira null e defeito", () => {
    const planilha = criarXlsx({
      "Jan-26": [
        ["via", "tipo", "data_pgto", "vlr", "protocolo", "cc", "cnpj", "destino", "razao_social"],
        ["1", "TED", 46042, "R$ 0,00", "PAG2026000456", "ccrh01", "99300586000100", "", "Pioneira Sistemas S.A."],
        ["1", "TED", 46042, 0, "PAG2026000457", "ccrh01", "99300586000100", "", "Pioneira Sistemas S.A."],
      ],
    });
    const { comprovantes, defeitos } = lerExcel(planilha, "z.xlsx", JANELA);
    assert.deepEqual(comprovantes.map((c) => c.valor), [null, null]);
    assert.deepEqual(defeitos.map((d) => [d.campo, d.motivo]), [["valor", "valor zerado"], ["valor", "valor zerado"]]);
  });

  test("E8: aba auxiliar sem cabeçalho de comprovante é ignorada", () => {
    const planilha = criarXlsx({ aux: [["forma", "codigo"], ["Pix", "PIX"]] });
    assert.deepEqual(lerExcel(planilha, "c.xlsx", JANELA), { comprovantes: [], defeitos: [] });
  });

  test("E9: linha em branco e linha de total no fim não são comprovantes", () => {
    const planilha = criarXlsx({
      "Fev-26": [
        ["Protocolo", "Data", "Valor", "Favorecido", "CNPJ", "Centro de Custo", "Forma", "Conta destino", "Via"],
        ["PAG2026000789", "2026-02-10", 100, "Raiz Engenharia EPP", "99301395000100", "CC-FIN-03", "Bol.", "", "1"],
        [],
        ["Total", null, 100],
      ],
    });
    assert.equal(lerExcel(planilha, "d.xlsx", JANELA).comprovantes.length, 1);
  });
});

describe("lerCadastro", () => {
  test("K1: lê áreas, fornecedores e solicitantes pelos nomes das colunas", () => {
    const cadastro = lerCadastro(criarXlsx({
      centros_de_custo: [["codigo", "descricao", "area_dona", "restrito"], ["CC-RH-02", "Folha", "RH", "sim"]],
      fornecedores: [["razao_social", "cnpj", "centro_custo_padrao"], ["Dados & Co Consultoria Ltda", "99.105.205/0001-00", "CC-TEC-01"]],
      solicitantes: [["nome", "email", "area", "id_slack"], ["Camila Rocha", "Camila.Rocha@empresa.example", "Marketing", "U001FICT01"]],
    }));
    assert.deepEqual(cadastro.centrosDeCusto, [{ codigo: "CC-RH-02", area: "RH" }]);
    assert.deepEqual(cadastro.fornecedores, [{ nome: "Dados & Co Consultoria Ltda", nomeNormalizado: "dados & co consultoria ltda", cnpj: "99105205000100", centroCustoPadrao: "CC-TEC-01" }]);
    assert.deepEqual(cadastro.solicitantes, [{ nome: "Camila Rocha", email: "camila.rocha@empresa.example", area: "Marketing", idSlack: "U001FICT01" }]);
  });
});
