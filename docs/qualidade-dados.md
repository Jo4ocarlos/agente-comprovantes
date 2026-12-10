# Relatório de qualidade de dados

Defeitos encontrados na base, como cada um foi tratado e o que foi sinalizado ou descartado.

> Em construção. Até agora só os pedidos foram olhados, numa amostra (11 do CSV, 16 do Slack e 5 e-mails).

## Pedidos

### Identificação do solicitante

| Canal | Como identifica | Área |
|---|---|---|
| CSV | nome, e-mail, coluna `area` | coluna `area` (conferir contra o cadastro) |
| Slack | ID de usuário (ex.: `U005FICT05`) e nome | não traz |
| E-mail | remetente (`From:`) | só na assinatura, que é texto livre |

Tratamento previsto: a área sempre vem do cadastro de solicitantes (ver `decisoes.md`, D3).

### Modelos de frase

| Exemplo (resumido) | Traz | Decisão provável |
|---|---|---|
| "comprovante do pix para X do 16/10? O valor foi 27.907,02" | fornecedor, data, valor | buscar |
| "pagamento de R$ 2.289,30 para a X, feito em 12/03" | fornecedor, data, valor | buscar |
| "da X, de 2026-08-10, uns R$ 15,4 mil" | fornecedor, data, valor aproximado | buscar com tolerância |
| "da X referente a julho" | fornecedor, mês | pode haver mais de um resultado |
| "da X (R$ 3.644,26) para a prestação de contas" | fornecedor, valor | buscar |
| "da X que saiu ontem" | fornecedor, data relativa | calcular a partir da data do pedido |
| "Podem me mandar o comprovante da X?" | só fornecedor | provavelmente pedir informação |
| "do fornecedor X, é urgente" | só fornecedor | "urgente" não muda a regra |

### Defeitos

| Defeito | Exemplo | Tratamento previsto |
|---|---|---|
| Data em vários formatos | "16/10", "1 de janeiro", "2026-01-01" | normalizar para ano-mês-dia |
| Data sem ano | "21/04" (1.546 pedidos) | filtro de dia e mês (D12) |
| Data relativa | "ontem" | calcular a partir da data do pedido |
| Valor em vários formatos | "27.907,02", "R$ 2.289,30" | normalizar para número |
| Valor aproximado | "uns R$ 15,4 mil", "cerca de R$ 8,3 mil" | buscar com tolerância |
| Nome de fornecedor com erro | "Orbitl", "Lóts", "Litorl" | correspondência aproximada com o cadastro |
| Data do pedido em três formatos | `2026-11-24 17:34`, timestamp Unix no Slack, data RFC 2822 no e-mail | converter tudo para o mesmo formato |

## Comprovantes

Primeiros defeitos, vistos numa amostra. Falta comparar todos os arquivos com o dicionário de layouts.

| Defeito | Exemplo | Tratamento previsto |
|---|---|---|
| Linhas de título antes do cabeçalho no Excel | "Relatório de pagamentos - janeiro/2026", "Gerado pela Tesouraria" | procurar a linha do cabeçalho pelos nomes das colunas |
| Data do Excel como número de série | `46042` = 20/01/2026 | converter a partir da data base do Excel |
| Valor em formatos diferentes no mesmo arquivo | `5926.66` e `R$ 5.956,42` | normalizar para centavos |
| Valor em centavos com zeros à esquerda na largura fixa | `0000000592666` | ler como centavos |
| Via escrita de jeitos diferentes | `1` no fim da linha de largura fixa, `2ª via` no Excel | normalizar para número |
| Protocolo com e sem hífen | `PAG2026009387`, `PAG-2026-009387` | comparar sem hífen |
| Centro de custo ausente | 147 pagamentos sem a tag e 147 com a tag vazia, nos XML | centro de custo padrão do fornecedor (regra 2) |
| Centro de custo fora do padrão | `CCMKT01`, `MKT-03` (271 nos XML) | normalizar para `CC-MKT-01` |
| Centro de custo inexistente | `CC-FAC-99`, `CC-PRD-98` (272 nos XML) | escalar (D15) |
| Pagamento sem protocolo | 175 nos XML, como um PIX da Trilha Gráfica EPP em `export_banco_003.xml` | a decidir |
| Mesmo pagamento em vários arquivos | via 1 em `CNAB_2001.txt`, 2ª via em `conciliacao_02.xlsx` | agrupar pelo protocolo (D11) |

## Cadastros

_A preencher._
