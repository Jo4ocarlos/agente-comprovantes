# Relatório de qualidade de dados

Defeitos encontrados na base, como cada um foi tratado e o que foi sinalizado ou descartado.

> Em construção. Os pedidos foram olhados numa amostra (11 do CSV, 16 do Slack e 5 e-mails). Nos comprovantes, os formatos de cada campo foram contados por script em 10/12, sem leitor ainda: as contagens por registro vêm com os leitores (passo 4 do progresso).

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

Defeitos vistos em amostras e nos formatos de cada campo. Falta comparar registro a registro com o dicionário de layouts (passo 3).

| Defeito | Exemplo | Tratamento previsto |
|---|---|---|
| Linhas de título antes do cabeçalho no Excel | "Relatório de pagamentos - janeiro/2026", "Gerado pela Tesouraria" | procurar a linha do cabeçalho pelos nomes das colunas |
| Data do Excel como número de série | `46042` = 20/01/2026 | converter a partir da data base do Excel (`dataDeSerialExcel`) |
| Valor em formatos diferentes no mesmo arquivo | `5926.66` e `R$ 5.956,42` | normalizar para centavos (`normalizarValor`) |
| Valor em centavos com zeros à esquerda na largura fixa | `0000000592666` | ler como centavos (`centavosDeLarguraFixa`) |
| Via escrita de jeitos diferentes | `1` no fim da linha de largura fixa, `2ª via` no Excel | normalizar para número (`normalizarVia`) |
| Protocolo com e sem hífen | `PAG2026009387`, `PAG-2026-009387` | comparar sem hífen (`normalizarProtocolo`) |
| Centro de custo ausente | XML v1: 147 sem a tag e 147 com a tag vazia; XML v2: 199 com a tag vazia | `null`; centro de custo padrão do fornecedor (regra 2, D15) |
| Centro de custo fora do padrão | `CCMKT01`, `MKT-03`, `CCRH01`, `RH-03`, `cc-mkt-01` | normalizar para `CC-MKT-01` (`normalizarCentroCusto`) |
| Centro de custo inexistente | `CC-FAC-99`, `CC-PRD-98`: 272 no XML v1 e 247 no v2, todos com número de 90 a 99 | escalar (D15) |
| Pagamento sem protocolo | 175 nos XML, como um PIX da Trilha Gráfica EPP em `export_banco_003.xml` | `null`; a decidir |
| Mesmo pagamento em vários arquivos | via 1 em `CNAB_2001.txt`, 2ª via em `conciliacao_02.xlsx` | agrupar pelo protocolo (D11) |

### Defeitos encontrados em 10/12, ao escrever a normalização

Contagem por script nos arquivos, olhando só o campo em questão. O tratamento de todos é o mesmo: a função devolve `null` e o leitor registra o defeito com o texto original.

| Campo | Defeito | Exemplo | Onde e quanto |
|---|---|---|---|
| Data | Ano fora da base em todos os formatos | `13/01/62`, `13/01/2062`, `2027-01-13`, `13-jan-2016` | anos 2016, 2027 e 2062: cerca de 30 de cada formato; `9999` em 4 linhas de largura fixa |
| Data | Ano com dois dígitos | `13/01/26` | XML v1: 10.581; XML v2: 8.029; TXT: 5.425. Lido como 20aa, dentro da janela de anos |
| Data | Mês trocado por `xxx` | `09-xxx-2026` | 19 nos XML, 15 nos TXT |
| Data | Data impossível | mês `00` e `13` (`05/13/2026`), `30-fev-2026`, `31-fev-2026` | algumas dezenas, em todos os formatos |
| Data | Data em branco na largura fixa | 8 espaços | 98 linhas |
| Valor | Negativo | `-1.234,56`, `R$ -1.234,56`, `-000000727004` | 155 nos XML, 52 na largura fixa |
| Valor | Em branco | `<valor moeda="BRL"/>`, `vlr=""`, 13 espaços | XML: 99 no v1 e 161 no v2; largura fixa: 118 |
| CNPJ | Letra O no lugar do zero | `99.3O1.212/0001-00` | 221 nos XML, 171 nos TXT |
| CNPJ | Um dígito a menos | `99.300.776/0001-0` | 233 nos XML, 161 nos TXT |
| CNPJ | Espaço depois da barra | `99.300.776/ 0001-00` | 232 nos XML, 211 nos TXT; lido normalmente |
| CNPJ | Em branco | | 280 nos XML, 470 nos TXT |
| Colunas | Centro de custo na coluna do CNPJ ou do protocolo | `CC-MKT-99` no lugar do CNPJ | algumas dezenas, nos TXT delimitados |
| Protocolo | Protocolo colado com a data | `PAG-2026-0312012026-03-05` | 14 nos TXT delimitados |
| Protocolo | Arquivo XML quebrado dentro do protocolo | `PAG-<?xml version=` | 1 nos XML |
| Linha | Linha de largura fixa cortada ou vazia | linhas com 60 a 94 caracteres, em vez de 103 | cerca de 90 cortadas e 12 vazias, em 15 arquivos |
| Centro de custo | Um dígito só | `CC-PRD-0`, `CC-RH-0`, `CC-FIN-0` | 3, todos em linhas cortadas. O `CC-MKT-1` não apareceu |

Não é defeito, mas a normalização precisa aceitar: o RH tem área de duas letras (`CC-RH-01`); os meses abreviados vêm em português (`fev`, `abr`, `mai`, `ago`, `set`, `out`); os nomes têm `&` (7.990 nos XML) e pontos (`S.A.`, `Ltda.`); a largura fixa escreve o nome em maiúsculas, sem acento; o XML v1 traz o valor com atributo (`<valor moeda="BRL">`).

**Divergências com a conferência manual de 10/12:** as datas dd/mm/aaaa (6.598) e dd/mm/aa (10.581) batem com o XML v1; somando XML v2, TXT e Excel, há mais. Na largura fixa, contei 118 valores em branco nas linhas completas, não 175; a diferença pode estar nas linhas cortadas. Fica para conferir com o leitor.

## Cadastros

`centros_de_custo.xlsx` tem três abas: `centros_de_custo`, `fornecedores` e `solicitantes`.

- **Fornecedores:** 1.805, com razão social, CNPJ formatado (`99.300.776/0001-00`) e centro de custo padrão. Nenhum CNPJ repetido ou malformado.
- **Nomes que só mudam no sufixo:** "Alvorada Consultoria EPP", "Alvorada Consultoria Ltda" e "Alvorada Consultoria S.A." são três fornecedores, com centros de custo padrão diferentes (`CC-FIN-06`, `CC-FIN-06` e `CC-RH-04`). Por isso a normalização mantém o sufixo.
- **Depois de normalizar os nomes:** os 1.805 continuam distintos. A normalização não junta dois fornecedores.
- **Áreas:** COM, FAC, FIN, JUR, MKT, PRD, RH e TEC. Só o RH tem duas letras.
