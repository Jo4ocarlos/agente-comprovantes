# Agente de comprovantes

Agente que atende pedidos de comprovantes de pagamento enviados ao time financeiro por CSV, Slack e e-mail. Para cada pedido, ele decide entre **enviar** o comprovante, **pedir informação** ou **escalar** para um humano, respeitando a política de atendimento.

Todos os dados usados são fictícios.

> Em construção. Este README será completado ao longo do projeto.

## Como rodar do zero

_A preencher: requisitos, instalação e comandos._

A base de dados não está neste repositório. Coloque o conteúdo de `base_candidato.zip` em `dados/` antes de rodar.

## O que foi implementado

_A preencher._

## Fora de escopo

- Tela de acompanhamento dos pedidos e envio real por Slack ou e-mail. A solução gera as decisões e os rascunhos de resposta.

## Documentação

- [Decisões de arquitetura](docs/decisoes.md)
- [Relatório de qualidade de dados](docs/qualidade-dados.md)
- [Registro do uso de IA](docs/uso-de-ia.md)
- [Estimativa de custo](docs/custo.md)
