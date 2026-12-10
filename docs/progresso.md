# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## Onde parei (09/12/2026)

- Li o case e uma amostra dos pedidos dos três canais (CSV, Slack e e-mail).
- Defini a divisão entre código e IA (ver `decisoes.md`).
- Estrutura do repositório criada. Ainda não há código.

## Próximos passos

1. Olhar o resto da base: cadastros (solicitantes, centros de custo, fornecedores), 10 linhas do gabarito de treino e um comprovante de cada formato, comparado com o dicionário de layouts.
2. Decidir a linguagem (Python ou Node) e o modelo de IA para as exceções.
3. Leitores dos três canais de pedidos e dos três formatos de comprovante, com testes.
4. Extração por regra dos modelos de frase conhecidos; medir quanto cobre.
5. Regras da política e decisão; medir contra os 200 do gabarito.
6. IA para as exceções e para o rascunho da resposta.
7. Gerar `predicoes.csv`, completar os documentos e o README.
8. Conferir o repositório (sem base, sem chaves) e torná-lo público antes do prazo.

## Em aberto

- Pedido com data sem ano ("21/04"): qual ano assumir?
- A coluna `area` do CSV e a assinatura do e-mail batem com o cadastro de solicitantes?
