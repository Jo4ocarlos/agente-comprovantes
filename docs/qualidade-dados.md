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
| Data sem ano | "21/04" | a decidir |
| Data relativa | "ontem" | calcular a partir da data do pedido |
| Valor em vários formatos | "27.907,02", "R$ 2.289,30" | normalizar para número |
| Valor aproximado | "uns R$ 15,4 mil", "cerca de R$ 8,3 mil" | buscar com tolerância |
| Nome de fornecedor com erro | "Orbitl", "Lóts", "Litorl" | correspondência aproximada com o cadastro |
| Data do pedido em três formatos | `2026-11-24 17:34`, timestamp Unix no Slack, data RFC 2822 no e-mail | converter tudo para o mesmo formato |

## Comprovantes

_A preencher: comparar XML, TXT e Excel com o dicionário de layouts._

## Cadastros

_A preencher._
