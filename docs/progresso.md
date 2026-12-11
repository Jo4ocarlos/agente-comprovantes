# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## Onde parei (11/12/2026, fim da tarde)

- Decisões de arquitetura: D1 a D23 em `decisoes.md`, com um resumo de uma linha por decisão no topo.
- **Já no GitHub** (5 commits, até `ed26f7a`): leitores, normalização, contagens, separação do treino, extração, busca, política, decisão e a primeira versão do `predicoes.csv`.
- **Feito depois do push, ainda sem commit:**
  - D18, variante B, e o nome pelo começo, com as duas travas (5 letras; começo ambíguo pergunta);
  - teste de ponta a ponta da regra 4;
  - **IA no agente (D10, D22):** DeepSeek, depois Groq (só na extração), depois texto-modelo, com cache em `.cache/ia/`, tempo limite, `retry-after` e o registro de cada chamada em `registro-ia.csv`;
  - `predicoes.csv` com os 7.800 e `predicoes-treino.csv` com os 200;
  - `npm run medir` por ação, com os envios indevidos;
  - README com o mapa de pastas, `custo.md` com o gasto e a projeção.
- **Medição nos 150:** 150 certos, nenhum envio indevido (sem IA e com IA nos 20 testados).
- **Rodadas reais:**
  - 20 pedidos: US$ 0,0014 e 20 rascunhos aceitos;
  - os 4 pedidos "Faro" pelo DeepSeek e depois com o DeepSeek forçado a falhar: o Groq extraiu os 4, e os 4 escalaram.
- **Investigação dos 118 contra 175 (11/12, tarde):** encerrada; são 118. Na mesma investigação apareceram 323 comprovantes com valor zerado, que agora viram `null` (D17). 6 pedidos dos 7.800 deixam de enviar e passam a perguntar; nos 150, continua 150 de 150.
- `npm test`: 255 testes passando.
- Os 50 de medição não foram abertos.

## Próximos passos

1. **João:**
   - acrescentar ao `.env` os três preços do DeepSeek;
   - anotar o saldo no painel;
   - responder as perguntas do relatório de 11/12;
   - aprovar os commits.
2. **Execução final no sábado (fora do pico):** `npm run rodar` com IA nos 8.000. Anotar o saldo antes e depois e conferir com a soma do `registro-ia.csv`.
3. Medir uma vez nos 50 (`npm run medir -- --medicao`) e registrar o resultado.
4. Commitar o `predicoes.csv` final e o `registro-ia.csv`, se o João aprovar.
5. Conferir o repositório (sem base, sem chaves, sem `.cache/`) e torná-lo público antes do prazo.

## Em aberto

- Teto de gasto do principal: proposto US$ 2.
