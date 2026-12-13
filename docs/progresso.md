# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## 12/12/2026 (noite): execução final e medições

- **Execução final com IA** (`npm run rodar`), fora do pico: 8.004 chamadas ao DeepSeek (4 extrações e 8.000 rascunhos), nenhuma falha, cerca de 14 minutos, US$ 0,56 pelo `registro-ia.csv`. Saldo de US$ 9,77 para US$ 9,21, conferido no painel (`custo.md`).
- **Ações:** nenhuma mudou em relação à rodada sem IA. Os 4 pedidos lidos pela IA continuaram escalando; só o motivo deles mudou.
- **Privacidade conferida:** o `registro-ia.csv` não tem texto de pedido nem dado bancário, e nenhum rascunho traz conta com mais de 4 dígitos.
- **Medição nos 150:** acerto 150 de 150, linha inteira 147, nenhum envio indevido, motivo idêntico em 150.
- **Medição nos 50, uma vez só, sem ajuste depois:** acerto 50 de 50, linha inteira 48, nenhum envio indevido, motivo idêntico em 50. Os 2 que não batem são perguntas com a lista de candidatos menor que a do gabarito: um candidato com a data ilegível (PED-2555) e um sem protocolo (PED-6330) no arquivo original.

## 12/12/2026: pastas reorganizadas

`src/tratamento/`, `src/agente/` e `src/comandos/`, com os nomes da página do case. Só arquivos movidos e imports: 294 testes e tipos passando, e o `predicoes.csv` sem IA idêntico byte a byte. O resto do progresso abaixo continua valendo; os caminhos citados nos registros antigos são os de antes.

## Onde parei (11/12/2026, noite)

- Decisões de arquitetura: D1 a D24 em `decisoes.md`, com um resumo de uma linha por decisão no topo.
- **Já no GitHub** (até `121f5d9`): leitores, normalização, contagens, separação do treino, extração, busca, política e decisão; D18 variante B e o nome pelo começo; a IA com cascata, cache e registro; o `predicoes.csv` dos 7.800 e a medição por ação; o valor zerado como ilegível; e os documentos.
- **Rodadas reais:**
  - 20 pedidos: US$ 0,0014 e 20 rascunhos aceitos;
  - os 4 pedidos "Faro" pelo DeepSeek e depois com o DeepSeek forçado a falhar: o Groq extraiu os 4, e os 4 escalaram.
- **Investigação dos 118 contra 175:** encerrada; são 118. Na mesma investigação apareceram 323 comprovantes com valor zerado, que agora viram `null` (D17).
- **Revisão do repositório contra a página do case (11/12, noite):**
  - colunas iguais às do treino, sem a `justificativa` repetida, e os protocolos candidatos listados como no treino (D9);
  - permissão conferida antes de perguntar: vários candidatos e nenhum da área de quem pediu escala (D24); a pergunta não diz quantos pagamentos há;
  - "folha" só depois do nome exato (D21); área vazia nunca permite (D3);
  - travas do nome aproximado, aprovadas pelo João (D21): vizinho a menos de 2 letras além do mais próximo pergunta; envio só com campo exato ou com dia e mês junto com o valor. 0 pedidos mudam;
  - os 3 casos dos 150 em que a linha não bate: conferidos nos arquivos brutos, o campo está em branco no original e nenhum outro registro traz o pagamento (`qualidade-dados.md`);
  - teto de gasto com reserva do pior caso, para as chamadas em paralelo (D10); reprodutibilidade com IA registrada na D10;
  - `npm run medir` também confere a linha inteira (ação, protocolo e arquivo);
  - README com a distribuição das ações, os pontos de intervenção humana, o fluxo em produção e a estimativa de horas.
- **Medição nos 150 (sem IA):** 150 certos, nenhum envio indevido; a linha inteira bate em 147 (os 3 restantes não têm como bater, ver D9 e `qualidade-dados.md`).
- **Nos 7.800:** nenhuma ação mudou com a revisão; 1.004 perguntas passaram a trazer a lista de candidatos. As travas do nome não mudaram nenhuma linha.
- `npm test`: 296 testes passando (12/12, com o N4b e o N4c).
- Os 50 de medição não foram abertos.

## Próximos passos

1. ~~**Execução final (fora do pico):** `npm run rodar` com IA nos 8.000.~~ Feita em 12/12: US$ 0,56, saldo de US$ 9,77 para US$ 9,21.
2. ~~Medir uma vez nos 50 (`npm run medir -- --medicao`) e registrar o resultado.~~ Feito: 50 de 50, linha inteira 48.
3. Commitar o `predicoes.csv` final, o `registro-ia.csv` e o `predicoes-treino.csv`, se o João aprovar.
4. ~~Contar os pedidos que caem em centro de custo inexistente (D15, "A conferir").~~ Feito em 12/12: 478 pedidos têm um pagamento assim entre os possíveis, e nenhum sai pelo motivo da D15 (ver D15).
5. Conferir o histórico do repositório (sem base, sem chaves, sem `.cache/`) e torná-lo público antes do prazo.

## Em aberto

- Teto de gasto do principal: proposto US$ 2.
