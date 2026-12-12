import { describe, test } from "node:test";
import assert from "node:assert/strict";
import { normalizarNome } from "../../../src/tratamento/normalizacao/nome.ts";

// Contrato: normalizarNome(texto) devolve o nome sem acento, em minúsculas,
// sem pontos, com espaços simples, ou null se não houver nome.
// D11, passo 1. A tolerância a erro de digitação ("Orbitl") é da busca, não daqui.

type Caso = { id: string; regra: string; entrada: string | undefined; esperado: string | null };

describe("normalizarNome", () => {
  const casos: Caso[] = [
    { id: "N1", regra: "acento sai e tudo vai para minúsculas", entrada: "Trilha Gráfica EPP", esperado: "trilha grafica epp" },
    { id: "N2", regra: "nome com erro de grafia só perde o acento", entrada: "Lóts", esperado: "lots" },
    { id: "N3", regra: "espaços repetidos e nas pontas somem", entrada: "  Trilha   Gráfica  ", esperado: "trilha grafica" },
    { id: "N4", regra: "cedilha vira c e o ponto sai", entrada: "Construção Ltda.", esperado: "construcao ltda" },
    { id: "N8", regra: "S.A. vira sa", entrada: "Cavalcanti & Macedo Representações S.A.", esperado: "cavalcanti & macedo representacoes sa" },
    { id: "N10", regra: "nome em maiúsculas da largura fixa fica igual ao do cadastro", entrada: "RIBEIRO & BASTOS", esperado: "ribeiro & bastos" },
    { id: "N11", regra: "hífen entre palavras vira espaço", entrada: "Folha de pagamento - Colaboradores", esperado: "folha de pagamento colaboradores" },

    // O "&" fica: cadastro, comprovantes e pedidos escrevem "&".
    { id: "N5", regra: "o & é mantido", entrada: "Dados & Co", esperado: "dados & co" },
    { id: "N6", regra: "o & é mantido entre sobrenomes", entrada: "Lacerda & Pinheiro", esperado: "lacerda & pinheiro" },
    { id: "N7", regra: "o & sem espaços ganha espaços", entrada: "Lacerda&Pinheiro", esperado: "lacerda & pinheiro" },

    // O sufixo fica: no cadastro, Alvorada Consultoria EPP, Ltda e S.A. são três
    // fornecedores, com centros de custo padrão diferentes. Tirar o sufixo é decisão da busca.
    { id: "N9a", regra: "sufixo Ltda é mantido", entrada: "Alvorada Consultoria Ltda", esperado: "alvorada consultoria ltda" },
    { id: "N9b", regra: "sufixo EPP é mantido", entrada: "Alvorada Consultoria EPP", esperado: "alvorada consultoria epp" },

    { id: "N12a", regra: "nome vazio vira null", entrada: "", esperado: null },
    { id: "N12b", regra: "nome ausente vira null", entrada: undefined, esperado: null },
  ];

  for (const caso of casos) {
    test(`${caso.id}: ${caso.regra}`, () => {
      assert.equal(normalizarNome(caso.entrada), caso.esperado);
    });
  }
});
