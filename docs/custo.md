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

**Diferença de saldo no painel:** a conferir. O gasto até aqui (0,2 centavo de dólar) fica abaixo do que o painel mostra; a conferência entre as duas fontes vale para a execução final.

## Projeção para a execução final (8.000 pedidos)

- **Por pedido:** um rascunho custa em média US$ 0,00007 fora do pico (rodada de 20). A extração pela IA só acontece em 4 pedidos: é desprezível.
- **Fora do pico (fim de semana):** 8.000 × US$ 0,00007 ≈ **US$ 0,56**.
- **No pico:** cerca de US$ 1,12.
- **Teto de gasto proposto:** US$ 2 (`--teto-usd`). Passou dele, os rascunhos vão para o texto-modelo.
- **Tempo:** cerca de 1,3 s por chamada; com 8 chamadas em paralelo, cerca de 20 minutos.

## Em produção

- **Volume:** os 8.000 pedidos da base cobrem de 02/11 a 27/11/2026, cerca de 300 por dia ou 9.200 por mês.
- **Custo do modelo:** 9.200 rascunhos por mês dão de US$ 0,65 (fora do pico) a US$ 1,30 (no pico) por mês. A extração pela IA fica em cerca de 0,05% dos pedidos.
- **O que já reduz o custo:** regra primeiro (a extração por regra é de graça); cache por pedido (rodar de novo não paga); cache de prefixo do provedor (a instrução de sistema é igual em todas as chamadas, e 2.176 dos 6.994 tokens de entrada da rodada de 20 vieram do cache, a 2% do preço); modo pensando desligado; e o texto-modelo como último degrau.
- **O que pesa mais em produção não é o modelo:** é a revisão humana dos envios no começo (D6) e a aprovação do provedor pela governança de IA da empresa.

## Assistente de programação

_A preencher: plano pessoal._
