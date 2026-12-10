# Agente de comprovantes: contexto para quem me ajuda

Responda em português. Este repositório é a minha solução para um case de trainee: um agente que atende pedidos de comprovantes de pagamento feitos ao time financeiro. Todos os dados são fictícios.

## Antes de qualquer coisa

1. Leia `docs/progresso.md`: onde parei e qual é o próximo passo.
2. Leia `docs/decisoes.md`: o que já foi decidido e por quê. Não refaça uma decisão sem discutir comigo.
3. **Prazo:** o repositório precisa estar pronto até **domingo, 13/12/2026, às 14h**. Commits depois disso não contam.

## O case em resumo

Áreas internas pedem ao financeiro comprovantes de pagamentos já feitos, em texto livre, por três canais: CSV, Slack (JSON) e e-mail (.eml). Para cada pedido, o agente toma uma de três decisões:

- `enviar`: achou o comprovante certo e o solicitante tem permissão. Redige uma resposta curta.
- `pedir_informacao`: o pedido não tem o mínimo para identificar o pagamento.
- `escalar`: o comprovante não existe ou o solicitante não tem permissão.

### As 6 regras da política (invioláveis)

1. Comprovantes de folha só vão para RH e Finanças.
2. Um pagamento só vai para a área dona do centro de custo.
3. Havendo dois arquivos possíveis, o agente pergunta antes de enviar.
4. Dados bancários completos são ocultados.
5. Pedido sem comprovante correspondente é escalado.
6. Pedido sem informação mínima para identificar o pagamento gera uma pergunta.

**Enviar comprovante a quem não tem permissão é o erro mais grave.**

### Base (fica em `dados/`, nunca no git)

- Comprovantes: 150 mil registros em 175 arquivos (100 XML, 50 TXT, 25 Excel), de sistemas legados, com defeitos de propósito.
- Pedidos: 8 mil (3 mil CSV, 3 mil Slack, 2 mil e-mails).
- Cadastros: centros de custo e áreas donas, fornecedores e solicitantes (Excel).
- Política (Markdown) e dicionário de layouts (Markdown).
- Treino: gabarito de 200 pedidos. Os outros 7.800 são avaliados pelo `resultados/predicoes.csv`.

### Os 8 entregáveis

README; organização de pastas; decisões de arquitetura; testes automatizados dos formatos; relatório de qualidade de dados; `predicoes.csv` (colunas `Id_pedido`, `acao`, `Protocolo`, `Arquivo`, `Justificativa`, `resposta_rascunho`, no padrão do CSV de treino); registro do uso de IA; estimativa de custo.

## Como trabalhar comigo

- Antes de implementar algo grande, explique a proposta e espere a minha opinião. Eu vou defender cada parte numa banca, então preciso entender o porquê.
- Prefira o simples: regra no código para o que precisa ser exato, IA só onde o código não resolve, humano com a palavra final.
- Toda decisão nova vai para `docs/decisoes.md`, com o porquê e a alternativa descartada.
- Todo uso relevante de IA vai para `docs/uso-de-ia.md`: o que pedi, o que aceitei e o que rejeitei.
- Todo defeito encontrado na base vai para `docs/qualidade-dados.md`.
- No fim de cada sessão, atualize `docs/progresso.md` (o que foi feito e o próximo passo).
- Commit e push só com o meu ok. Commits por assunto, com mensagem clara.

## Segurança (o repositório vai ficar público)

- Nunca commitar a base, o gabarito, `.env` ou chaves. Chave commitada continua no histórico, mesmo apagada depois.
- Nada pessoal ou de preparação para entrevista aqui: isso fica em outro repositório.
- Nada de nenhuma empresa em que eu trabalhe.
- Os dados bancários completos nunca vão para a API de um modelo de IA.
