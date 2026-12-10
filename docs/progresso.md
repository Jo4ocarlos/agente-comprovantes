# Progresso

Prazo: domingo, 13/12/2026, às 14h. Banca: segunda, 14/12, às 16h30.

## Onde parei (10/12/2026, fim do dia)

- Decisões de arquitetura: D1 a D17 em `decisoes.md`.
- **Projeto criado (passo 1):** Node 24 com TypeScript 6.0.3, executor de testes do próprio Node (D16). `npm test` confere os tipos e roda os testes.
- **Normalização pronta (passo 2):** valor, data, protocolo, centro de custo, nome, via e CNPJ no domínio; número de série do Excel e centavos da largura fixa na infra (D17). 93 testes passando.
- Os testes do `normalizarValor` são do João: o arquivo `tests/dominio/normalizacao/valor.test.ts` tem a lista de casos (V1 a V10) e ainda não tem asserções. A função foi conferida por script nesses casos e nos valores dos XML.
- Base conferida por script: formatos de data, valor, CNPJ, protocolo e centro de custo em todos os comprovantes. Defeitos novos no `qualidade-dados.md`.
- Para continuar em outra máquina: `git pull`, `npm install`, `npm test`, e a base de novo em `dados/` (ela não vai para o git).

## Próximos passos

1. **João:** escrever os testes do `normalizarValor` (V1 a V4; V5 a V10 estão listados no mesmo arquivo).
2. Um leitor por layout, todos com a mesma saída (D13): XML v1 e v2, TXT com `;`, TXT com `|`, TXT de largura fixa e Excel com linhas de título. Conferir com `dicionario_layouts.md`. Lembretes:
   - Largura fixa: data em AAAAMMDD, linhas cortadas (cerca de 90) e vazias; o valor usa `centavosDeLarguraFixa`.
   - XML v1: valor com atributo (`<valor moeda="BRL">`) e segunda via no elemento `segundaVia`; XML v2: via no atributo `via`.
   - TXT delimitados: colunas trocadas ou coladas (centro de custo no lugar do CNPJ, protocolo colado com a data).
   - Quando uma função devolver `null`, o leitor registra o defeito com o texto original.
   - A janela de anos (D17) entra pela linha de comando ou por configuração, não dentro do domínio.
3. Com os leitores prontos, contar em toda a base: centro de custo ausente e inexistente nos TXT e Excel, pagamentos sem protocolo, campos que viraram `null` e quantos pedidos caem neles. Conferir as contagens divergentes (valor em branco na largura fixa: 118 contra 175).
4. Leitores dos pedidos (CSV, Slack, e-mail) e extração por regra; medir a cobertura nos 8 mil (D2). Datas parciais e relativas (D12); fuso do timestamp do Slack.
5. Busca e decisão (D11, D15); separar o treino (D14) e calibrar a tolerância nos 150.
6. IA nas exceções e no rascunho; teste de carga no Groq (D10).
7. Medir nos 50, gerar `predicoes.csv`, completar README, `custo.md` e documentos.
8. Conferir o repositório (sem base, sem chaves) e torná-lo público antes do prazo.

## Em aberto

- Pagamentos sem protocolo (175 nos XML): como identificar e agrupar.
- **CNPJ com a letra O no lugar do zero** (392 registros): hoje vira `null`. Converter para zero?
- **Pagamento com campo `null` na busca:** um pagamento sem data não pode sumir em silêncio do filtro de data, senão pode sobrar um outro e o agente enviar o errado.
- Teto de gasto do modelo principal.
- A coluna `area` do CSV e a assinatura do e-mail batem com o cadastro de solicitantes?
