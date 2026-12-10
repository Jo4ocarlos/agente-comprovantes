# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## Onde parei (10/12/2026)

- Decisões de arquitetura praticamente fechadas: D1 a D15 em `decisoes.md`.
- Linguagem: Node com TypeScript (D7). Modelos: DeepSeek e Groq de reserva, com texto-modelo no fim (D10).
- Regra central da busca: normalizar, agrupar as vias pelo protocolo, filtrar e contar os pagamentos que sobram (D11).
- Treino separado em 150 para desenvolver e 50 para medir, por tipo de motivo (D14).
- Base explorada em amostras: cadastros, um caso de cada motivo e os primeiros defeitos dos comprovantes (`qualidade-dados.md`).
- Ainda não há código.

## Próximos passos

1. Projeto Node com TypeScript e o executor de testes.
2. Funções de normalização, com testes: valor (`R$ 5.956,42`, `5926.66`, centavos com zeros), data (número do Excel, `07-jan-2026`, aaaa-mm-dd), protocolo com e sem hífen, centro de custo (`CCMKT01`), nome sem acento.
3. Um leitor por layout, todos com a mesma saída (D13): XML v1 e v2, TXT com `;`, TXT com `|`, TXT de largura fixa e Excel com linhas de título. Conferir com `dicionario_layouts.md`.
4. Com os leitores prontos, contar em toda a base: centro de custo ausente e inexistente nos TXT e Excel, pagamentos sem protocolo e quantos pedidos caem neles.
5. Leitores dos pedidos (CSV, Slack, e-mail) e extração por regra; medir a cobertura nos 8 mil (D2).
6. Busca e decisão (D11, D15); separar o treino (D14) e calibrar a tolerância nos 150.
7. IA nas exceções e no rascunho; teste de carga no Groq (D10).
8. Medir nos 50, gerar `predicoes.csv`, completar README, `custo.md` e documentos.
9. Conferir o repositório (sem base, sem chaves) e torná-lo público antes do prazo.

## Em aberto

- Pagamentos sem protocolo (175 nos XML): como identificar e agrupar.
- Teto de gasto do modelo principal.
- A coluna `area` do CSV e a assinatura do e-mail batem com o cadastro de solicitantes?
