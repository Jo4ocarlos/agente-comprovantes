# Registro do uso de IA

Ferramentas usadas, principais pedidos e o que aceitei ou rejeitei.

## Ferramentas

- Claude Code (modelo Claude Opus), para discutir a arquitetura, ler amostras da base e organizar o repositório.
- Modelo usado pelo agente: DeepSeek (principal) e Groq (reserva), ver `decisoes.md`, D10.

## 09/12/2026: entendimento do case e arquitetura

**O que pedi:** ajuda para entender o case e debater a solução antes de escrever código.

**Minhas hipóteses e o que mudou depois da discussão:**

| Ideia inicial | Decisão | Motivo |
|---|---|---|
| O agente nunca envia; o financeiro sempre decide | O agente decide; em produção, um humano aprova os `enviar` no começo | A avaliação é sobre as decisões do agente, e aprovar tudo à mão não economiza horas |
| Pedir o cargo do solicitante quando faltar | A área vem do cadastro e da identidade do canal | Perguntar à pessoa permitiria que ela mentisse para ganhar acesso |
| A IA compara e processa os dados | A IA só extrai campos do texto e redige a resposta | O código compara sem erro e sem custo |
| IA para extrair todos os pedidos | Regra para os modelos conhecidos, IA para as exceções | Ideia minha, confirmada: os pedidos seguem poucos modelos de frase |

**Aceitei:** a divisão entre código e IA (`decisoes.md`, D1 a D5) e a leitura da amostra dos pedidos.

**Rejeitei:** construir a tela de pedidos agora, por causa do prazo; fica como proposta para produção (D8). O envio por WhatsApp foi descartado de vez.

**Revisei à mão:** _a preencher._

## 10/12/2026: decisões de busca, dados e custo

**Ideias minhas que viraram decisão:** a cascata de modelos com texto-modelo no fim e o teste de carga no reserva (D10); centro de custo inexistente escala, separando dado com defeito de falha do agente (D15); data sem ano como filtro de dia e mês, perguntando se sobrar mais de um ano (D12); colunas em minúsculas (D9).

**Rejeitei:**
- Mandar e-mail ao programa sobre a divergência das colunas. Resolvi olhando os dados: duas fontes contra uma.
- Seguir as maiúsculas da página, pelo mesmo motivo.

**Erros da IA que corrigi:**
- Disse que o meu `CLAUDE.md` estava errado nas colunas. Conferi a página: as fontes é que divergiam.
- Exagerou o risco de chamar a solução de "fluxo". A página diz "Estruture um fluxo e construa um agente".
- Explicou a tolerância numa ordem que permitiria escolher o pagamento "mais parecido". A ordem certa é filtrar e contar quantos sobram (D11).

**Conferido nos dados, não aceito por confiança:** os formatos de data foram contados nos 8 mil pedidos, sem nenhum mês/dia americano (D12); o centro de custo foi contado nos XML (294 ausentes, 271 fora do padrão, 272 inexistentes), o que levou à D15. Leitura à mão só em amostras; contagem por script em tudo.

**Dados que passaram pela IA:** para explorar a base, o Claude Code leu amostras de comprovantes com a conta bancária completa. Os dados são fictícios, e a regra da D4 vale para o agente. Com dados reais, a exploração usaria um modelo aprovado pela empresa ou os campos já mascarados.
