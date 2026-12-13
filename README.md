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

Com a base em `dados/`, comece sem IA. Não precisa de chave nem de `.env`:

```
npm run rodar -- --sem-ia    # decide os 8.000 pedidos só com regras e texto-modelo; grava resultados/predicoes.csv (os 7.800 avaliados)
```

Sem IA, as respostas saem do texto-modelo e os 4 pedidos que a regra não lê escalam; as outras decisões são as mesmas. Para usar a IA, copie `.env.example` para `.env` e preencha as chaves, os modelos e os preços. Depois:

```
npm run rodar                # o mesmo, com IA: a IA lê os pedidos que a regra não cobre e redige as respostas
npm run medir                # compara com o gabarito nos 150 de desenvolvimento: acerto, linha inteira e a lista de erros
npm run medir -- --medicao   # os 50 de medição, só com números (usar só no fim)
npm run contar               # contagens de qualidade dos comprovantes
```

## Onde está cada item

| Item da página do case | Pasta |
|---|---|
| Dados de entrada | `dados/`, fora do git: a base vai aqui. |
| Código de tratamento | `src/tratamento/`: `arquivos/` (zip, xlsx, texto e CSV), `leitores/` (um leitor por layout de comprovante, o cadastro e os 3 canais de pedido, que registram cada defeito) e `normalizacao/` (uma função por campo). |
| Agente | `src/agente/`: extração, busca, política, decisão, resposta e as regras da IA (`ia.ts`), em funções puras. `src/agente/ia/`: o cliente dos modelos e a cascata. |
| Linha de comando | `src/comandos/`: `rodar.ts` (o lote), `medir.ts`, `contar-base.ts` e `separar-treino.ts`. Os tipos comuns ficam em `src/tipos.ts`. |
| Testes | `tests/`, com a mesma estrutura de `src/`. `npm test`; nenhum teste lê a base nem chama um modelo. |
| Resultados | `resultados/predicoes.csv` (os 7.800 avaliados, com as colunas do treino: `id_pedido,acao,protocolo,arquivo,motivo,resposta_rascunho`; a coluna `motivo` é a justificativa que a página pede, com o nome do CSV de treino, que a página manda seguir; D9), `resultados/predicoes-treino.csv` (os 200 do treino, para medir) e `resultados/registro-ia.csv` (cada chamada de IA, com tokens e custo). |
| Decisões, qualidade de dados, uso de IA e custo | `docs/` |

## O que foi implementado

- **Leitores** dos 6 layouts de comprovante (XML v1 e v2, TXT com `;`, com `|` e de largura fixa, Excel), do cadastro e dos 3 canais de pedido. Todos têm a mesma saída, e nenhum usa dependência nova.
- **Normalização e decisão em funções puras** (não leem arquivo nem chamam a IA): normalização, extração por regra, busca, política e decisão, e o texto-modelo da resposta.
- **IA nas pontas (D10, D22):** o DeepSeek lê os pedidos que a regra não cobre e redige as respostas. O Groq é o reserva da leitura, e o texto-modelo é o último degrau. A IA nunca decide a ação nem a permissão, e falha dela escala, nunca envia.
- **Medição** sobre o resultado final com IA, nos 150 de desenvolvimento e nos 50 de medição, separados (ver "Resultado" abaixo). Nenhum envio indevido nos dois.
- **Permissão antes da pergunta (D24):** com vários pagamentos possíveis e nenhum da área de quem pediu, o agente escala sem perguntar; a pergunta nunca diz quantos pagamentos há.
- **Nome com erro de grafia (D21):** até 2 letras de diferença. Se outro fornecedor estiver a menos de 2 letras além do mais próximo, só um pagamento do mais próximo pode ser enviado; senão, o agente pergunta o nome completo. Com nome aproximado, só envia com um campo exato ou com dia e mês junto com o valor.

## Resultado

Execução final com IA, em 12/12/2026, nos 8.000 pedidos: 8.004 chamadas ao modelo, nenhuma falha, US$ 0,56 (`docs/custo.md`). Os 4 pedidos que a IA leu continuaram escalando ("Faro" não está no cadastro), então nenhuma ação mudou em relação à rodada sem IA.

### Medição contra o gabarito

Os 150 de desenvolvimento e os 50 de medição são medidos separados. As regras foram ajustadas olhando os 150. Os 50 ficaram fechados até o fim (D14) e foram medidos uma vez só, sobre o resultado final; nada foi ajustado depois.

| | 150 de desenvolvimento | 50 de medição |
|---|---|---|
| Acerto (a ação e, ao enviar, também o protocolo e o arquivo) | 150 (100%) | 50 (100%) |
| Linha inteira (ação, protocolo e arquivo, em todas as ações) | 147 (98%) | 48 (96%) |
| Envios indevidos | 0 | 0 |
| Motivo idêntico ao do gabarito | 150 | 50 |

As linhas que não batem (3 nos 150 e 2 nos 50) são perguntas com a ação certa, em que a lista de candidatos do gabarito tem um pagamento a mais. Esse pagamento está, no arquivo original, sem protocolo ou com a data em branco ou ilegível; o agente lista só os candidatos que consegue ler (D9, `docs/qualidade-dados.md`).

### Distribuição das ações nos 7.800

Comparada com o gabarito dos 150 de desenvolvimento.

| Ação | 7.800 avaliados | % | 150 do treino (gabarito) | % |
|---|---|---|---|---|
| `enviar` | 3.862 | 49,5% | 75 | 50,0% |
| `pedir_informacao` | 1.974 | 25,3% | 38 | 25,3% |
| `escalar` | 1.964 | 25,2% | 37 | 24,7% |

A distribuição dos 7.800 fica a menos de 1 ponto da do treino em cada ação.

## Onde entra o humano

- **Escalados:** vão ao time financeiro com o motivo, que separa dado com defeito (centro de custo inexistente, campo ilegível) de falha do agente (pedido que nem a IA conseguiu ler). D6, D10, D15.
- **Perguntas:** quem pediu responde, e a resposta entra como um pedido novo, que passa de novo pela busca e pela permissão (D24).
- **Envios:** em produção, no começo, uma pessoa aprova cada envio antes de sair. Conforme o acerto for comprovado, os casos de baixo risco (um pagamento só, área dona, prova forte) passam a sair sozinhos (D6).
- **Rascunhos:** o texto da IA é conferido pelo código (D22) e, no começo, revisado junto com o envio.
- **Cadastro:** a área de quem pede vem só do cadastro (D3). Um centro de custo inexistente ou uma área vazia escala, e quem corrige o cadastro é o financeiro: o agente nunca adivinha.

## Em produção (D8)

Fluxo: pedido (formulário, e-mail, Slack ou lote) → leitura (regra; IA nas exceções) → busca e permissão (código) → `enviar`, `pedir_informacao` ou `escalar` → rascunho (IA, conferido pelo código) → aprovação humana dos envios no começo → resposta.

- Formulário guiado na origem (fornecedor, valor ou valor aproximado, data), com a identidade vinda do login, o que reduz os pedidos incompletos.
- Envio em lote por CSV ou JSON.
- Escuta da caixa de e-mail e do Slack, com a IA classificando se a mensagem é um pedido de comprovante.
- O código decide, a IA redige e o financeiro recebe os escalados.

## Estimativa de horas economizadas

Hipóteses de operação, minhas:
- **Volume:** 8.000 pedidos por mês, cerca de 400 por dia útil (os 8.000 da base caem em 20 dias úteis).
- **Tempo manual:** 5 minutos por pedido completo e 10 por pedido com ida e volta ou sem comprovante.
- **Economia contada só em `enviar` e `pedir_informacao`:** o escalado continua com uma pessoa.

| Ação | Pedidos por mês | Minutos cada | Horas por mês |
|---|---|---|---|
| `enviar` | 3.962 | 5 | 330,2 |
| `pedir_informacao` | 2.024 | 10 | 337,3 |
| **Economia** | | | **667,5 (cerca de 33 h por dia útil)** |
| `escalar` (continua manual) | 2.014 | 10 | 335,7 |

As quantidades são as da rodada dos 8.000 pedidos da base. No começo, a aprovação humana dos envios (D6) consome parte dessa economia. O custo do modelo fica em `docs/custo.md`.

## Fora de escopo

- Tela de acompanhamento dos pedidos e envio real por Slack ou e-mail. A solução gera as decisões e os rascunhos de resposta.

## Documentação

- [Decisões de arquitetura](docs/decisoes.md)
- [Relatório de qualidade de dados](docs/qualidade-dados.md)
- [Registro do uso de IA](docs/uso-de-ia.md)
- [Estimativa de custo](docs/custo.md)
