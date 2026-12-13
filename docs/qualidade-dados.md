# Relatório de qualidade de dados

Defeitos encontrados na base, como cada um foi tratado e o que foi sinalizado ou descartado.

As contagens dos comprovantes vêm dos leitores, registro a registro (`npm run contar`), e as dos pedidos, do leitor dos três canais.

## Pedidos

### Identificação do solicitante

| Canal | Como identifica | Área |
|---|---|---|
| CSV | nome, e-mail, coluna `area` | coluna `area` (conferir contra o cadastro) |
| Slack | ID de usuário (ex.: `U005FICT05`) e nome | não traz |
| E-mail | remetente (`From:`) | só na assinatura, que é texto livre |

Tratamento: a área sempre vem do cadastro de solicitantes (ver `decisoes.md`, D3).

**Conferido em 11/12 com o leitor de pedidos:** 8.000 pedidos (3.000 CSV, 3.000 Slack, 2.000 e-mails), 8.000 ids distintos, todos com o solicitante achado no cadastro pela identidade do canal. A coluna `area` do CSV bate com o cadastro nas 3.000 linhas; mesmo assim, não é usada. Os 2.000 e-mails são texto puro em UTF-8, sem codificação de transferência, com a data em -0300. Os pedidos vão de 02/11 a 27/11/2026.

### Modelos de frase

| Exemplo (resumido) | Traz | Como o agente trata |
|---|---|---|
| "comprovante do pix para X do 16/10? O valor foi 27.907,02" | fornecedor, data, valor | buscar |
| "pagamento de R$ 2.289,30 para a X, feito em 12/03" | fornecedor, data, valor | buscar |
| "da X, de 2026-08-10, uns R$ 15,4 mil" | fornecedor, data, valor aproximado | buscar com tolerância |
| "da X referente a julho" | fornecedor, mês | busca no mês; sobrando mais de um pagamento, pergunta (D11) |
| "da X (R$ 3.644,26) para a prestação de contas" | fornecedor, valor | buscar |
| "da X que saiu ontem" | fornecedor, data relativa | calcular a partir da data do pedido |
| "Podem me mandar o comprovante da X?" | só fornecedor | um pagamento só envia; vários, pergunta a data e o valor (regra 6) |
| "do fornecedor X, é urgente" | só fornecedor | "urgente" não muda a regra |

### Defeitos

| Defeito | Exemplo | Tratamento aplicado |
|---|---|---|
| Data em vários formatos | "16/10", "1 de janeiro", "2026-01-01" | normalizar para ano-mês-dia |
| Data sem ano | "21/04" (1.546 pedidos) | filtro de dia e mês (D12) |
| Data relativa | "ontem" | calcular a partir da data do pedido |
| Valor em vários formatos | "27.907,02", "R$ 2.289,30" | normalizar para número |
| Valor aproximado | "uns R$ 15,4 mil", "cerca de R$ 8,3 mil" | buscar com tolerância |
| Nome de fornecedor com erro | "Orbitl", "Lóts", "Litorl" | correspondência aproximada com o cadastro |
| Empresa fora do cadastro e sem sufixo | "para a Sirius Comunicação? Foi em outubro." (cerca de 300 pedidos) | escalar: nenhum comprovante correspondente (regra 5, D21) |
| Nome sem sufixo de empresa que existe | "Qual o comprovante da NuvemBR?" | acha pelo começo do nome, com 5 letras ou mais; começo de mais de um fornecedor pergunta (D21) |
| Nome curto demais | "comprovante do pagamento da Faro de abril" (4 pedidos, os únicos que a regra não lê) | vai para a IA (D22); "Faro" não está no cadastro: escala |
| Data do pedido em três formatos | `2026-11-24 17:34`, timestamp Unix no Slack, data RFC 2822 no e-mail | converter tudo para o mesmo formato |

## Comprovantes

Defeitos de formato, vistos em amostras e tratados nos leitores. As contagens, registro a registro, estão em "Contagens com os leitores".

| Defeito | Exemplo | Tratamento aplicado |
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
| Pagamento sem protocolo | 895 registros: 311 no XML, 287 no TXT e 297 no Excel | `null`; vira um pagamento sozinho na busca (D21) |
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
| Valor | Em branco | `<valor moeda="BRL"/>`, `vlr=""`, 13 espaços | XML: 99 no v1 e 161 no v2; largura fixa: 118. O leitor conta 1.147 em toda a base (ver abaixo) |
| Valor | Zerado | `0,00`, `0.00`, `R$ 0,00`, `0000000000000` | 323: 102 nos XML, 104 nos TXT (34 na largura fixa), 117 no Excel. Nenhum outro valor fica abaixo de R$ 10,00 |
| CNPJ | Letra O no lugar do zero | `99.3O1.212/0001-00` | 221 nos XML, 171 nos TXT |
| CNPJ | Um dígito a menos | `99.300.776/0001-0` | 233 nos XML, 161 nos TXT |
| CNPJ | Espaço depois da barra | `99.300.776/ 0001-00` | 232 nos XML, 211 nos TXT; lido normalmente |
| CNPJ | Em branco | | 280 nos XML, 470 nos TXT |
| Colunas | Centro de custo na coluna do CNPJ ou do protocolo | `CC-MKT-99` no lugar do CNPJ | algumas dezenas, nos TXT delimitados |
| Protocolo | Protocolo colado com a data | `PAG-2026-0312012026-03-05` | 14 nos TXT delimitados |
| Protocolo | Arquivo XML quebrado dentro do protocolo | `PAG-<?xml version=` | 1 nos XML |
| Linha | Linha de largura fixa cortada | linhas com 60 a 94 caracteres, em vez de 103: perdem o fim (centro de custo, protocolo, forma, via), nunca o valor | 68 |
| Centro de custo | Um dígito só | `CC-PRD-0`, `CC-RH-0`, `CC-FIN-0` | 3, todos em linhas cortadas. O `CC-MKT-1` não apareceu |

Não é defeito, mas a normalização precisa aceitar: o RH tem área de duas letras (`CC-RH-01`); os meses abreviados vêm em português (`fev`, `abr`, `mai`, `ago`, `set`, `out`); os nomes têm `&` (7.990 nos XML) e pontos (`S.A.`, `Ltda.`); a largura fixa escreve o nome em maiúsculas, sem acento; o XML v1 traz o valor com atributo (`<valor moeda="BRL">`).

**Divergências com a conferência manual de 10/12:** as datas dd/mm/aaaa (6.598) e dd/mm/aa (10.581) batem com o XML v1; somando XML v2, TXT e Excel, há mais. Na largura fixa, o script achou 118 valores em branco, não 175 (ver "Outros achados").

## Contagens com os leitores (11/12)

Os leitores leram 149.849 comprovantes: 49.990 do XML, 49.851 do TXT e 50.008 do Excel. Registraram 8.471 defeitos.

| Contagem | XML | TXT | Excel | Total |
|---|---|---|---|---|
| Centro de custo ausente | 495 | 559 | 507 | 1.561 |
| Centro de custo inexistente no cadastro | 519 | 493 | 474 | 1.486 |
| Sem protocolo | 311 | 287 | 297 | 895 |
| Sem data legível | 772 | 708 | 773 | 2.253 |
| Sem valor legível | 621 | 667 | 644 | 1.932 |
| Sem CNPJ legível | 1.013 | 1.034 | 1.094 | 3.141 |
| Folha (CC-RH-02) | 0 | 2 | 2 | 4 |

| Defeito registrado | Ocorrências | Tratamento |
|---|---|---|
| CNPJ em branco | 1.716 | `null`; o nome decide o fornecedor (D21) |
| CNPJ sem 14 dígitos (inclui a letra O no lugar do zero) | 1.425 | `null` (D17) |
| Data em branco | 1.204 | `null`; pagamento incerto na busca (D18) |
| Valor em branco | 1.147 | `null`; pagamento incerto na busca (D18) |
| Data ilegível ou fora da janela de anos | 1.049 | `null` (D17) |
| Protocolo em branco | 886 | pagamento sozinho (D21) |
| Valor ilegível ou negativo | 462 | `null` (D17) |
| Valor zerado (R$ 0,00) | 323 | `null`; pagamento incerto na busca (D17, D18) |
| Linha de TXT delimitado com campos a mais ou a menos | 93 | não lida (D19) |
| Separador duplicado depois da data no TXT com barra | 68 | corrigido e registrado (D19) |
| Linha de largura fixa cortada | 68 | não lida (D19) |
| Protocolo fora do formato | 9 | `null` (D17) |
| Via ilegível | 9 | `null`; conta como 1ª via |
| Arquivo fora de UTF-8 | 8 | lido como windows-1252 (D19) |
| Registro de XML sem fechamento | 3 | não lido (D19) |
| Fornecedor em branco | 1 | `null` |

**Outros achados:**
- **A folha tem só 4 registros**, de julho a outubro de 2026, com o fornecedor "Folha de pagamento - Colaboradores". Todo pedido de folha de outro mês escala por falta de comprovante (regra 5).
- **Os pagamentos vão de 01/01 a 31/10/2026**, cerca de 15 mil por mês. Um pedido de "ontem" (feito em novembro) nunca acha pagamento e escala. São 99 pedidos fora da medição: 40 escalam por "nenhum comprovante" e 59 por "comprovante com dado ilegível", porque o fornecedor tem pagamentos com a data em branco, que continuam candidatos (D18). A ação e a linha são as mesmas; só o motivo muda (medido em 12/12, ver D18).
- **O número do protocolo cresce com a data** (conferido em 12/12). Nos 144.914 pagamentos com protocolo e data legíveis, ordenados pelo protocolo, a data nunca volta. Há 2.230 pagamentos sem data em nenhuma via. Os que são candidatos nos 59 pedidos acima ficam, pelos protocolos vizinhos, entre janeiro e outubro (um deles não tem protocolo). O agente não usa isso para estimar datas (D18).
- **1.838 protocolos têm mais de um registro** (as 500 segundas vias e cópias do mesmo pagamento em arquivos diferentes). Em só 1 deles o valor, a data ou o CNPJ diferem entre os registros.
- **Valor em branco na largura fixa: são 118, e a divergência com os 175 da contagem manual foi encerrada em 11/12.** Das 14.936 linhas completas, 14.766 têm 13 dígitos, 118 estão em branco e 52 são negativas. As 68 linhas cortadas têm o valor preenchido: o corte leva o fim da linha, nunca o valor. Nenhuma forma de contar dá 175 na largura fixa (no texto cru, com as linhas cortadas, começando com espaço, zerados ou negativos). Na conferência de 10/12, 175 também era o número de pagamentos sem protocolo nos XML; pode ter sido uma troca de anotação.
- **Valor zerado, achado na mesma investigação:** 323 comprovantes têm R$ 0,00, nos três formatos. Até 11/12 o leitor aceitava como um valor legível, e o pagamento saía da busca sempre que o pedido citava um valor. Agora vira `null` e o pagamento fica incerto (D17, D18), como o negativo. Efeito nos 7.950 pedidos fora da medição: 6 deixam de enviar e passam a perguntar, porque o pagamento zerado do mesmo fornecedor (em 4 deles, também sem data) pode ser o pedido. Nenhum envio novo; nos 150, continua 150 de 150.
- **Três candidatos do treino que nenhum arquivo traz legíveis (conferido em 11/12).** Nos 150, a linha inteira bate com o gabarito em 147. Nos 3 que não batem, a ação está certa (`pedir_informacao`), mas a lista de protocolos do gabarito tem um candidato que o agente não lista. Em cada um, o pagamento existe num único registro, com o campo em branco no arquivo original:

  | Pedido | Protocolo do gabarito | O registro, no arquivo bruto | O que o agente lista |
  |---|---|---|---|
  | PED-0622 | PAG-2026-070713 | `relatorio_tesouraria_12.xlsx`, aba `Mai-26''`, linha 570: a célula de ID está vazia. As linhas 569 e 571 têm PAG-2026-070710 e PAG-2026-070717. | os 3 de protocolo legível |
  | PED-4179 | PAG-2026-130957 | `remessa_2509_2909.xml`, linha 1959: `<protocolo/>` vazio. | os 4 de protocolo legível |
  | PED-6136 | PAG-2026-055161 | `Controle de pagamentos v10.xlsx`, aba `Abr-26`, linha 638: o protocolo está legível e a célula da data está vazia. | os 3 de data legível (D9: com dois ou mais legíveis, os de campo ilegível ficam fora) |

  **Prova de que não são vias de outro registro:**
  - Nenhum dos 149.849 comprovantes lidos tem os protocolos PAG-2026-070713 ou PAG-2026-130957.
  - O PAG-2026-055161 aparece só na linha sem data.
  - Os dígitos dos três protocolos (`070713`, `130957`, `055161`) foram procurados em todos os arquivos XML e TXT e em todas as células das 25 planilhas. Só aparece o `055161`, na mesma linha 638.
  - Procurando pelo valor em centavos, qualquer fornecedor e qualquer protocolo:
    - os valores de R$ 2.777,66 e de R$ 11.492,63 aparecem só no próprio registro;
    - o de R$ 8.492,71 aparece também num pagamento de março de outro fornecedor, com outro protocolo.

  Não há defeito no agrupamento das vias. O gabarito conhece esses protocolos porque foi gerado antes de a base receber os defeitos. **Como o agente trata:** lista só os candidatos que consegue ler. Os 3 casos continuam fora da linha inteira.

  **Mais 2 nos 50 de medição** (conferidos em 12/12, depois da medição única; nada foi mudado por causa deles):

  | Pedido | Protocolo do gabarito | O registro, no arquivo bruto | O que o agente lista |
  |---|---|---|---|
  | PED-2555 | PAG-2026-039032 | `pagamentos_mar_27.xml`, linha 643: a data está escrita `23/03/62`, ano fora da janela (D17), e vira `null`. | os 2 de data legível |
  | PED-6330 | PAG-2026-134454 | `pagamentos_046.txt` (largura fixa), linha 309: a coluna do protocolo está em branco; o fornecedor, a data (05/10/2026) e o centro de custo estão legíveis. | os 3 de protocolo legível |

  Os dígitos `134454` não aparecem como protocolo em nenhum arquivo: só dentro de um código de barras de uma planilha, sem relação com o pagamento.

  **O nome da aba não serve de data.** Nas planilhas, a aba tem o mês no nome ("Abr-26"), e a do PED-6136 diria abril. Mas, nos 49.235 registros de planilha com data legível, o mês da aba é diferente do mês da data em 4.325 (8,8%); por exemplo, a aba `Abr-26'` do mesmo arquivo tem pagamentos de 01/05/2026. O agente não usa o nome da aba como data (D18).

## Cadastros

`centros_de_custo.xlsx` tem três abas: `centros_de_custo`, `fornecedores` e `solicitantes`.

- **Fornecedores:** 1.805, com razão social, CNPJ formatado (`99.300.776/0001-00`) e centro de custo padrão. Nenhum CNPJ repetido ou malformado.
- **Nomes que só mudam no sufixo:** "Alvorada Consultoria EPP", "Alvorada Consultoria Ltda" e "Alvorada Consultoria S.A." são três fornecedores, com centros de custo padrão diferentes (`CC-FIN-06`, `CC-FIN-06` e `CC-RH-04`). Por isso a normalização mantém o sufixo.
- **Depois de normalizar os nomes:** os 1.805 continuam distintos. A normalização não junta dois fornecedores.
- **Nomes a 2 letras de distância:** 88 pares de fornecedores (ex.: "Alvorada Telecom ME" e "Alvorada Telecom S.A."; "Araújo & Moura Comunicação S.A." e "Araújo & Souza Comunicação S.A."). Nenhum par a 1 letra. Com a tolerância de 2 letras no nome (D21), um erro de grafia pode cair perto de dois fornecedores. As travas de margem e de confirmação estão na D21: 25 pedidos dos 7.800 têm o nome perto de dois fornecedores, e nenhum muda de decisão.
- **Áreas:** COM, FAC, FIN, JUR, MKT, PRD, RH e TEC. Só o RH tem duas letras.
