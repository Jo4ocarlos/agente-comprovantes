# Agente de comprovantes

Agente que atende pedidos de comprovantes de pagamento enviados ao time financeiro por CSV, Slack e e-mail. Para cada pedido, ele decide entre **enviar** o comprovante, **pedir informação** ou **escalar** para um humano, respeitando a política de atendimento.

Todos os dados usados são fictícios.

> Em construção. Este README será completado ao longo do projeto.

## Como rodar do zero

Requisito: Node.js 24 ou mais novo. Não há etapa de build: o Node roda o TypeScript direto.

```
npm install
npm test
```

`npm test` confere os tipos (`tsc --noEmit`) e roda os testes com o executor do próprio Node. Os testes usam dados sintéticos escritos à mão e não precisam da base.

A base de dados não está neste repositório. Coloque o conteúdo de `base_candidato.zip` em `dados/` antes de rodar.

Com a base em `dados/`:

```
npm run rodar                # decide os 8.000 pedidos e grava resultados/predicoes.csv
npm run medir                # compara com o gabarito nos 150 de desenvolvimento, com a lista de erros
npm run medir -- --medicao   # os 50 de medição, só com números (usar só no fim)
npm run contar               # contagens de qualidade dos comprovantes
```

## O que foi implementado

- **Leitores** dos 6 layouts de comprovante (XML v1 e v2, TXT com `;`, com `|` e de largura fixa, Excel), do cadastro e dos 3 canais de pedido. Todos têm a mesma saída e nenhum usa dependência nova.
- **Domínio** em funções puras: normalização, extração por regra, busca, política e decisão, e o texto-modelo da resposta.
- **Linha de comando** que grava `resultados/predicoes.csv`, e um script de medição contra o gabarito.
- **Primeira medição** nos 150 pedidos de desenvolvimento: 90,7% de acerto e nenhum envio indevido. A IA para as exceções ainda não entrou.

## Fora de escopo

- Tela de acompanhamento dos pedidos e envio real por Slack ou e-mail. A solução gera as decisões e os rascunhos de resposta.

## Documentação

- [Decisões de arquitetura](docs/decisoes.md)
- [Relatório de qualidade de dados](docs/qualidade-dados.md)
- [Registro do uso de IA](docs/uso-de-ia.md)
- [Estimativa de custo](docs/custo.md)
