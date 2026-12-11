# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## Onde parei (11/12/2026)

- Decisões de arquitetura: D1 a D21 em `decisoes.md`.
- **Caminho de ponta a ponta funcionando:** `npm run rodar` lê a base, decide os 8.000 pedidos e grava `resultados/predicoes.csv` em cerca de 6 s. A mesma entrada dá o mesmo arquivo, byte a byte.
- **Medição nos 150 de desenvolvimento** (`npm run medir`): 136 certos (90,7%), **nenhum envio indevido**. 12 dos 14 erros vêm da D18; os outros 2 são o nome sem sufixo ("NuvemBR"), que conta duas vezes. As duas estão como pergunta em "Em aberto".
- Feito em 11/12:
  - testes do `normalizarValor`;
  - prova de falha em todos os arquivos de teste;
  - leitores dos comprovantes, do cadastro e dos pedidos (D19);
  - contagens na base inteira (`qualidade-dados.md`);
  - separação do treino (D20);
  - extração, busca, política e decisão por regra (D21);
  - texto-modelo da resposta.
- `npm test`: 202 testes passando.
- Os 50 de medição não foram abertos.
- Nada de 11/12 está commitado ainda.

## Próximos passos

1. **João:** responder as duas perguntas em aberto (D18 com valor exato; nome sem sufixo) e revisar os testes da política em `tests/dominio/decisao.test.ts`.
2. Aplicar as respostas, rodar de novo e medir nos 150.
3. Melhorar o motivo dos pedidos de empresa fora do cadastro e sem sufixo (cerca de 300): hoje a ação está certa (escalar), mas o motivo diz "não foi possível interpretar".
4. IA nas exceções (os pedidos que a regra não interpreta: 379 nos 8.000) e no rascunho; teste de carga no Groq (D10). Falha da IA escala.
5. Medir uma vez nos 50 (`npm run medir -- --medicao`) e registrar o resultado.
6. Completar o README, o `custo.md` e os documentos; commitar o `predicoes.csv` final.
7. Conferir o repositório (sem base, sem chaves) e torná-lo público antes do prazo.

## Em aberto

- Refinar a D18 quando o pedido traz o valor exato ou o protocolo (ver `decisoes.md`).
- Nome de empresa sem sufixo (ver `decisoes.md`).
- Teto de gasto do modelo principal.
- Valor em branco na largura fixa: o leitor confirma 118; a diferença para os 175 da contagem manual continua sem explicação.
