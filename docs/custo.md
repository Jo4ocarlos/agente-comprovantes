# Estimativa de custo

## Saldo e como o custo é conferido

- **Saldo inicial do DeepSeek:** US$ 9,77 em 11/12/2026. Antes do projeto já havia US$ 0,22 de uso, que não entram nesta conta.
- **Duas fontes que precisam bater:** a soma da coluna `custo_usd` do `registro-ia.csv` (cada chamada registrada pelo agente) e a diferença de saldo no painel do DeepSeek, anotada antes e depois de cada rodada.
- **Groq:** camada gratuita, custo zero.

## Preços usados

Página de preços do DeepSeek, lida em 11/12/2026. Modelo `deepseek-flash`, em US$ por milhão de tokens.

| | Pico | Fora do pico |
|---|---|---|
| Entrada já em cache no provedor | 0,006 | 0,003 |
| Entrada sem cache | 0,30 | 0,15 |
| Saída | 1,20 | 0,60 |

O pico vai das 01h às 04h e das 06h às 10h UTC, de segunda a sexta. O fim de semana é todo fora do pico. O `.env` guarda os preços de pico, e o código aplica a metade fora do pico (D10).

## Gasto medido

Rodadas de 11/12/2026, sexta-feira, por volta das 15h UTC (fora do pico):

| Rodada | Pedidos | Chamadas | Entrada sem cache / em cache | Saída | Custo no registro |
|---|---|---|---|---|---|
| 20 pedidos de desenvolvimento (rascunhos) | 20 | 20 ao DeepSeek | 4.818 / 2.176 tokens | 1.126 tokens | US$ 0,001405 |
| Cascata com o DeepSeek | 4 | 8 ao DeepSeek (4 extrações e 4 rascunhos) | 2.085 / 640 tokens | 305 tokens | US$ 0,000498 |
| Cascata com o DeepSeek forçado a falhar | 4 | 4 ao Groq (extrações) | 1.712 / 0 tokens | 287 tokens | US$ 0 |
| **Total** | | **32** | | | **US$ 0,001903** |

**Conferido no painel em 11/12:** 28 chamadas e 11.150 tokens nos últimos 30 dias, exatamente os números do registro (28 chamadas; 2.816 + 6.903 + 1.431 tokens). O custo aparece como "menos de US$ 0,01", e o saldo continua em US$ 9,77: abaixo de um centavo, o painel não mostra a diferença. A conferência em dólar fica para a execução final.

**Saldo antes da execução final:** US$ 9,77, anotado pelo João em 11/12, por volta das 14h45 (Brasília).

### Execução final (12/12/2026, fora do pico)

| Tarefa | Chamadas | Entrada sem cache / em cache | Saída | Custo no registro |
|---|---|---|---|---|
| Extração (DeepSeek) | 4 | 856 / 512 tokens | 123 tokens | US$ 0,000204 |
| Rascunho (DeepSeek) | 8.000 | 1.868.444 / 1.022.976 tokens | 463.561 tokens | US$ 0,561440 |
| **Total** | **8.004** | | | **US$ 0,561644** |

- **Custo real: US$ 0,56**, pela soma da coluna `custo_usd` do `registro-ia.csv`. Todas as 8.004 chamadas foram fora do pico, nenhuma falhou e nenhuma veio do cache por pedido. O Groq e o texto-modelo não foram usados. A rodada levou cerca de 14 minutos.
- **Conferido no painel do DeepSeek:** o saldo foi de US$ 9,77 para US$ 9,21, os mesmos US$ 0,56 do registro.
- **Contra a projeção:** a projeção fora do pico era de US$ 0,56 e cerca de 20 minutos.

## Projeção para a execução final (8.000 pedidos)

- **Por pedido:** um rascunho custa em média US$ 0,00007 fora do pico (rodada de 20). A extração pela IA só acontece em 4 pedidos: é desprezível.
- **Fora do pico (fim de semana):** 8.000 × US$ 0,00007 ≈ **US$ 0,56**.
- **No pico:** cerca de US$ 1,12.
- **Teto de gasto proposto:** US$ 2 (`--teto-usd`). Passou dele, os rascunhos vão para o texto-modelo.
- **Tempo:** cerca de 1,3 s por chamada; com 8 chamadas em paralelo, cerca de 20 minutos.

## Em produção

- **Volume:** os 8.000 pedidos da base cobrem de 02/11 a 27/11/2026 e caem em 20 dias úteis: cerca de 400 por dia útil, ou 8.000 por mês. É a mesma convenção da estimativa de horas economizadas, no README.
- **Custo do modelo:** 8.000 rascunhos por mês dão de cerca de US$ 0,57 (fora do pico) a US$ 1,13 (no pico) por mês. A extração pela IA fica em cerca de 0,05% dos pedidos.
- **O que já reduz o custo:** regra primeiro (a extração por regra é de graça); cache por pedido (rodar de novo não paga); cache de prefixo do provedor (a instrução de sistema é igual em todas as chamadas, e 2.176 dos 6.994 tokens de entrada da rodada de 20 vieram do cache, a 2% do preço); modo pensando desligado; e o texto-modelo como último degrau.
- **O que pesa mais em produção não é o modelo:** é a revisão humana dos envios no começo (D6) e a aprovação do provedor pela governança de IA da empresa.

## Assistente de programação

Claude Code, modelo Claude Opus 5.5, no plano Pro anual, que eu já tinha antes do case. O uso semanal do plano passou de 12% (10/12/2026, 10h42) para 30% (11/12/2026), conforme prints da tela de uso. Parte desse uso foi em outras atividades, fora do case. Não houve custo adicional à assinatura.

**Custo de construir e custo de operar:** construir usou uma fração de uma assinatura que já existia; operar é a API do modelo, em centavos por mês.
