# Registro do uso de IA

Ferramentas usadas, principais pedidos e o que aceitei ou rejeitei.

## Ferramentas

- Claude Code (modelo Claude Opus), para discutir a arquitetura, ler amostras da base e organizar o repositório.
- _Modelo usado pelo agente: a definir._

## 09/12/2026: entendimento do case e arquitetura

**O que pedi:** ajuda para entender o case e debater a solução antes de escrever código.

**Minhas hipóteses e o que mudou depois da discussão:**

| Minha ideia inicial | O que ficou | Por quê |
|---|---|---|
| O agente nunca envia; o financeiro sempre decide | O agente decide; em produção, um humano aprova os `enviar` no começo | A avaliação é sobre as decisões do agente, e aprovar tudo à mão não economiza horas |
| Pedir o cargo do solicitante quando faltar | A área vem do cadastro e da identidade do canal | Perguntar à pessoa permitiria que ela mentisse para ganhar acesso |
| A IA compara e processa os dados | A IA só extrai campos do texto e redige a resposta | O código compara sem erro e sem custo |
| IA para extrair todos os pedidos | Regra para os modelos conhecidos, IA para as exceções | Ideia minha, confirmada: os pedidos seguem poucos modelos de frase |

**Aceitei:** a divisão entre código e IA (`decisoes.md`, D1 a D5) e a leitura da amostra dos pedidos.

**Rejeitei:** construir tela de pedidos e envio por WhatsApp agora. Fica como proposta para produção, por causa do prazo.

**Revisei à mão:** _a preencher._
