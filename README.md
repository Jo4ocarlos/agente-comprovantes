# Agente de comprovantes

Agente que atende pedidos de comprovantes de pagamento enviados ao time financeiro por CSV, Slack e e-mail. Para cada pedido, ele decide entre **enviar** o comprovante, **pedir informação** ou **escalar** para um humano, respeitando a política de atendimento.

Todos os dados usados são fictícios.

## Como rodar do zero

Requisito: Node.js 24 ou mais novo. Não há etapa de build: o Node roda o TypeScript direto.

```
npm install
npm test
```

`npm test` confere os tipos (`tsc --noEmit`) e roda os testes com o executor do próprio Node. Os testes usam dados sintéticos escritos à mão e não precisam da base.

A base de dados não está neste repositório. Coloque o conteúdo de `base_candidato.zip` em `dados/` antes de rodar.

Para usar a IA, copie `.env.example` para `.env` e preencha as chaves, os modelos e os preços. Sem o `.env`, rode com `--sem-ia`: as decisões são as mesmas, e as respostas saem do texto-modelo.

Com a base em `dados/`:

```
npm run rodar                # decide os 8.000 pedidos, com IA; grava resultados/predicoes.csv (os 7.800 avaliados)
npm run rodar -- --sem-ia    # o mesmo, só com regras e texto-modelo, sem chamar nenhum modelo
npm run medir                # compara com o gabarito nos 150 de desenvolvimento, com a lista de erros
npm run medir -- --medicao   # os 50 de medição, só com números (usar só no fim)
npm run contar               # contagens de qualidade dos comprovantes
```

## Onde está cada item

| Item da página do case | Pasta |
|---|---|
| Dados de entrada | `dados/`, fora do git: a base vai aqui. Os leitores ficam em `src/infra/leitores/` (comprovantes, cadastro e pedidos) e `src/infra/arquivos/` (zip, xlsx, texto). |
| Código de tratamento | `src/dominio/normalizacao/` (uma função por campo) e os leitores acima, que registram cada defeito. |
| Agente | `src/dominio/`: extração, busca, política, decisão, resposta e as regras da IA (`ia.ts`). `src/infra/ia/`: o cliente dos modelos e a cascata. `src/entrada-saida/rodar.ts`: a linha de comando. |
| Testes | `tests/`, com a mesma estrutura de `src/`. `npm test`; nenhum teste lê a base nem chama um modelo. |
| Resultados | `resultados/predicoes.csv` (os 7.800 avaliados), `resultados/predicoes-treino.csv` (os 200 do treino, para medir) e `resultados/registro-ia.csv` (cada chamada de IA, com tokens e custo). |
| Decisões, qualidade de dados, uso de IA e custo | `docs/` |

## O que foi implementado

- **Leitores** dos 6 layouts de comprovante (XML v1 e v2, TXT com `;`, com `|` e de largura fixa, Excel), do cadastro e dos 3 canais de pedido. Todos têm a mesma saída, e nenhum usa dependência nova.
- **Domínio** em funções puras: normalização, extração por regra, busca, política e decisão, e o texto-modelo da resposta.
- **IA nas pontas (D10, D22):** o DeepSeek lê os pedidos que a regra não cobre e redige as respostas. O Groq é o reserva da leitura, e o texto-modelo é o último degrau. A IA nunca decide a ação nem a permissão, e falha dela escala, nunca envia.
- **Medição** nos 150 pedidos de desenvolvimento: 150 certos e nenhum envio indevido. Os 50 de medição ficam para o fim.

## Fora de escopo

- Tela de acompanhamento dos pedidos e envio real por Slack ou e-mail. A solução gera as decisões e os rascunhos de resposta.

## Documentação

- [Decisões de arquitetura](docs/decisoes.md)
- [Relatório de qualidade de dados](docs/qualidade-dados.md)
- [Registro do uso de IA](docs/uso-de-ia.md)
- [Estimativa de custo](docs/custo.md)
