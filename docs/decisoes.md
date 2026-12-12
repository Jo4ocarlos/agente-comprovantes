# Decisões de arquitetura

Cada decisão traz o porquê, a alternativa descartada e onde entra o humano.

## Princípio

Regra no código para o que precisa ser exato, IA só onde o código não resolve, humano com a palavra final e tudo registrado.

## Resumo

| | Decisão | Em uma linha |
|---|---|---|
| D1 | Quem decide é o código | A IA lê e redige; busca, permissão e ação são regra. |
| D2 | Regra primeiro, IA nas exceções | A regra lê 7.996 dos 8.000 pedidos; os 4 que sobram vão para a IA. |
| D3 | Permissão pela identidade do canal | A área vem do cadastro (e-mail, id do Slack), nunca do texto; área vazia nunca permite. |
| D4 | A IA não vê a base | O modelo recebe o texto do pedido mascarado ou campos já mascarados. |
| D5 | A IA não decide perguntar | Faltou dado, o código pergunta; a IA só redige. |
| D6 | Humano no circuito | Escalar vai ao financeiro; em produção, um humano aprova os envios no começo. |
| D7 | Node com TypeScript | O mesmo ecossistema serve ao lote de hoje e à evolução em produção. |
| D8 | Sem tela até a entrega | O fluxo de produção vai para a apresentação. |
| D9 | Colunas do `predicoes.csv` iguais às do treino | `id_pedido,acao,protocolo,arquivo,motivo,resposta_rascunho`; vários candidatos saem listados com " \| ". |
| D10 | Cascata de modelos | DeepSeek, depois Groq (só extração), depois texto-modelo; falha da IA escala, nunca envia; teto com reserva do pior caso. |
| D11 | Normalizar, filtrar e contar | Nenhum pagamento escala, um envia (com permissão), vários pergunta (se algum for da área). |
| D12 | Datas | Barra é dia/mês; sem ano, só antes da data do pedido; "ontem" pela data do pedido. |
| D13 | Um leitor por layout | Seis formatos, uma saída só. |
| D14 | Treino 150/50 | 150 para ajustar, 50 só para medir no fim. |
| D15 | Centro de custo | Ausente usa o padrão do fornecedor; inexistente escala. |
| D16 | Testes com o próprio Node | `node:test` e TypeScript 6, só duas dependências de desenvolvimento. |
| D17 | Uma forma por campo | Na dúvida, `null`, nunca palpite. |
| D18 | Campo ilegível | Continua candidato e impede o envio, salvo prova forte (valor exato ou protocolo). |
| D19 | Leitores sem dependência | Zip e xlsx com o Node; conta mascarada já no leitor. |
| D20 | Separação do treino | Por tipo de motivo, com hash do id: sempre a mesma. |
| D21 | Extração e busca por regra | Nome inteiro, "folha", até 2 letras de diferença, ou começo com 5+ letras; começo ambíguo pergunta. Nome aproximado: vizinho a menos de 2 letras pergunta; só envia com campo exato ou dia e mês com o valor. |
| D22 | O que entra e sai da IA | Texto mascarado entra; saída validada; só o envio leva dados do pagamento ao modelo. |
| D23 | O `predicoes.csv` tem os 7.800 | Os 200 do treino vão para um arquivo à parte, usado só para medir. |
| D24 | Permissão antes da pergunta | Vários candidatos e nenhum da área de quem pediu: escala, sem perguntar. |
| D25 | Pastas com os nomes da página | `src/tratamento/`, `src/agente/`, `src/comandos/`; mesma regra de dependências, saída idêntica. |

Os detalhes, o porquê e o que foi descartado estão abaixo.

## D1. A IA entra só nas pontas; quem decide é o código

| Passo | Quem faz | Por quê |
|---|---|---|
| Ler o pedido e extrair fornecedor, data, valor e tipo | Regra; IA só para o que não encaixar (D2) | Texto livre |
| Ler e limpar os comprovantes | Código | Formatos conhecidos, defeitos tratáveis com regra |
| Achar o comprovante na base | Código | Busca exata ou com tolerância, sempre igual |
| Conferir a permissão (regras 1 e 2) | Código | É o erro mais grave; não pode depender de um modelo |
| Dois candidatos, nenhum ou falta informação (regras 3, 5 e 6) | Código | Contar resultados é regra |
| Ocultar dados bancários (regra 4) | Código | Máscara exata |
| Redigir a resposta curta | IA | Texto para pessoas lerem |

**Descartado:** deixar a IA comparar os pedidos com os 150 mil registros. Seria mais lento, mais caro e sujeito a erro, num ponto em que o código é exato.

**Fluxo ou agente?** É um fluxo com IA nas pontas, de propósito: a decisão que pode vazar dado não fica com o modelo.

## D2. Extração por regra primeiro, IA só nas exceções

Na amostra, os pedidos seguem cerca de 8 modelos de frase (ver `qualidade-dados.md`). Uma regra cobre esses modelos sem custo e sempre com o mesmo resultado. A IA entra só no que não encaixar, como aconteceria com pedidos reais escritos de outro jeito.

**Descartado:** IA para extrair os 8 mil pedidos. Custaria mais e o resultado poderia mudar entre execuções, sem ganho nos modelos conhecidos.

**Confirmado em 11/12:** a regra identifica fornecedor, protocolo ou nome citado em 7.996 dos 8.000 pedidos. Sobram 4, que citam um nome curto demais ("Faro"); esses vão para a IA (D10, D22).

## D3. A permissão vem do cadastro e da identidade do canal

Quem pediu é quem enviou: o remetente do e-mail, o usuário do Slack, o e-mail na linha do CSV. A área vem do cadastro de solicitantes, nunca do que a pessoa escreve (a assinatura do e-mail é texto livre).

**Área vazia nunca concede permissão** (revisão de 11/12): solicitante sem área, ou centro de custo sem área dona no cadastro, escala. Vazio igual a vazio não é a mesma área. O cadastro de hoje não tem área vazia; a trava é uma proteção, com teste.

**Descartado:** perguntar a área ou o cargo ao solicitante. Bastaria mentir para ganhar acesso.

## D4. A IA não vê a base nem dados bancários

O modelo recebe só o texto do pedido (para extrair) ou os campos já mascarados (para redigir). Dados sensíveis não saem para a API.

## D5. A IA não decide pedir informação

Se faltar dado depois da extração, o código decide `pedir_informacao` (regra 6) e a IA só redige a pergunta.

## D6. Humano no circuito

- `escalar` vai para o time financeiro, com o motivo.
- Em produção, no começo, um humano aprova os `enviar`. Conforme o acerto for comprovado, os casos de baixo risco passam a sair sozinhos.
- "Urgente" no pedido não muda nenhuma regra.

## D7. Node com TypeScript

O mesmo ecossistema serve para a solução de agora (processar os pedidos em lote) e para a evolução em produção: uma tela com formulário, webhooks do Slack e a escuta da caixa de e-mail. É também a linguagem que eu conheço, então consigo explicar e manter cada parte. O TypeScript faz o compilador apontar campos errados ou faltando nos registros, que vêm de seis formatos diferentes.

**Descartado:** Python. Tem ótimas bibliotecas para planilhas, mas eu teria que aprender a linguagem durante o prazo, e a evolução para tela e webhooks continuaria em outra linguagem.

## D8. Sem tela até a entrega; o fluxo em produção vai para a apresentação

O que o agente entrega é o `predicoes.csv` dos pedidos da base, e o tempo vai para ler os seis formatos, aplicar a política e medir o acerto. O jeito como o agente funcionaria no dia a dia entra na apresentação, que é para uma plateia de negócio, e numa seção do README:

- formulário guiado na origem (fornecedor, valor ou valor aproximado, data), com a identidade vinda do login, o que reduz os pedidos incompletos;
- envio em lote por CSV ou JSON;
- escuta da caixa de e-mail e do Slack, com a IA classificando se a mensagem é um pedido de comprovante;
- o código decide, a IA redige e o financeiro recebe os casos escalados.

**Descartado por agora:** construir a tela e o envio real. Não muda o acerto nos pedidos avaliados e tiraria tempo da leitura dos comprovantes.

## D9. Colunas do `predicoes.csv`: as do CSV de treino, na mesma ordem

Cabeçalho: `id_pedido,acao,protocolo,arquivo,motivo,resposta_rascunho`.

As fontes divergem. A página do case pede `Id_pedido`, `Protocolo` e `Arquivo` com maiúscula, "conforme o padrão do CSV de treino", e chama a explicação de justificativa. O README da base e o `respostas_treino.csv` usam tudo em minúsculas, e o treino chama a explicação de `motivo`. Sigo o arquivo de treino: os mesmos nomes, em minúsculas e na mesma ordem, com o rascunho no fim. Assim, a leitura por posição bate com a ordem da página, e a leitura por nome bate com o treino.

**Por que a coluna se chama `motivo`:** a própria página manda seguir o padrão do CSV de treino, e o treino chama a justificativa de `motivo`. A coluna `motivo` é a justificativa que a página pede (está escrito também no README).

**Protocolo e arquivo** (revisão de 11/12, conferida no treino):
- **Pagamento identificado** (ao enviar e ao escalar por permissão): o protocolo e o arquivo da via mais recente.
- **Vários pagamentos possíveis:** os protocolos candidatos, no formato do treino: em ordem crescente, separados por " | ", no máximo 6 e depois "...". O arquivo fica vazio.
  - Entram os pagamentos legíveis. Com menos de dois legíveis, entram também os de campo ilegível que fazem o agente perguntar (D18).
  - Pagamento sem protocolo legível não tem o que listar.
- **Pedido que só cita o fornecedor:** vazio, como no treino (a lista seria todos os pagamentos dele).
- **Sem comprovante:** vazio.

Textos entre aspas e numa linha só, gravados por uma biblioteca de CSV, porque o motivo e o rascunho têm vírgulas.

**Conferido nos 150:** a linha inteira (ação, protocolo e arquivo) bate com o gabarito em 147. Os 3 que não batem não têm como bater: em 2, um dos candidatos está sem protocolo legível; no outro, um candidato tem a data ilegível, e o pedido cita só o mês. Conferido nos arquivos brutos em 11/12: os campos estão em branco no original, e nenhum outro registro traz esses pagamentos (`qualidade-dados.md`).

**Descartado:**
- Seguir as maiúsculas da página, que diverge das outras duas fontes.
- Uma coluna `justificativa` repetindo o `motivo` (a versão até 11/12): mudava a ordem das colunas em relação ao treino.
- Listar sempre também os candidatos de campo ilegível: nos 150, só 11 dos 19 casos bateriam com o gabarito, contra 16 listando só os legíveis.

## D10. Modelo barato, um reserva e texto-modelo como último degrau

A IA lê os pedidos que a regra não cobre e redige as respostas. Não precisa de modelo caro. O nome do modelo, as chaves e os preços vêm do `.env` (o `.env.example` traz só os nomes).

| Tarefa | 1º degrau | 2º degrau | Se todos falharem |
|---|---|---|---|
| Ler o pedido (extração) | DeepSeek | Groq | `escalar`: "não foi possível interpretar o pedido" |
| Redigir a resposta | DeepSeek | (nenhum) | texto-modelo preenchido pelo código |

- **Principal, DeepSeek** (`deepseek-flash`): modo pensando desligado (`thinking: disabled`; vem ligado por padrão), saída em JSON (`json_object`), temperatura 0 na extração e 0,2 no rascunho.
- **Reserva, Groq** (`openai/gpt-oss-20b`, camada gratuita): só a extração, nunca os rascunhos. JSON estrito (`json_schema` com `strict: true`, aceito por esse modelo), raciocínio baixo e sem o texto do raciocínio na resposta. Os limites (30 chamadas e 8 mil tokens por minuto, 1.000 chamadas e 200 mil tokens por dia) são divididos com outro projeto, por isso o agente espaça as chamadas ao Groq em 6 s.
- **Erros 429 e 503:** espera o `retry-after` (em segundos; sem ele, 2 s e depois 4 s) e tenta de novo até 2 vezes. Espera maior que 60 s, ou uma terceira falha, passa para o degrau seguinte.
- **Tempo limite:** 30 s por chamada.
- **Saída validada:** campos e tipos conferidos pelo domínio (D22). Saída inválida conta como falha e passa para o degrau seguinte.
- **Cache por pedido** em `.cache/ia/`, fora do git: uma chave por pedido, tarefa, modelo e conteúdo da chamada. Rodar de novo não paga de novo, e a mesma entrada dá o mesmo `predicoes.csv`. Só resposta válida vai para o cache; a falha é tentada de novo na próxima rodada.
- **Reprodutibilidade:** sem IA (`--sem-ia`), a mesma entrada dá sempre o mesmo `predicoes.csv`. Com IA, o mesmo resultado depende do `.cache/`, que fica fora do git: sem ele, o modelo é chamado de novo e pode redigir outro rascunho ou, nos 4 pedidos que vão para a extração, ler outro campo. Por isso, o `predicoes.csv` final commitado é a referência da entrega.
- **Registro de cada chamada** em `registro-ia.csv`: pedido, tarefa, degrau, modelo, resultado, erro, tentativas, tokens (com e sem cache do provedor), custo, período (pico ou fora) e duração. Nunca a chave nem o texto.
- **Custo:** preços de pico no `.env`. Fora do pico (o fim de semana inteiro e, nos dias úteis, das 04h às 06h e das 10h à 01h UTC) o código aplica a metade, como na página de preços do DeepSeek. Os feriados chineses não entram: o custo registrado pode sair maior que o cobrado, nunca menor. Groq na camada gratuita: custo zero.
- **Teto de gasto do principal:** `--teto-usd`, US$ 2 por padrão. Passou dele, o DeepSeek não é chamado: a extração vai para o Groq e o rascunho para o texto-modelo.
  - **Reserva do pior caso** (revisão de 11/12): antes de cada chamada, o agente reserva o máximo que ela pode custar, com toda a entrada sem cache (contada em bytes, e cada token cobre pelo menos um byte) e a saída no limite de tokens, a preço de pico. A chamada só sai se o gasto, mais as reservas das chamadas no ar, mais a dela, couber no teto. Com 8 chamadas em paralelo, o gasto nunca passa do teto.
  - Chamada sem resposta (tempo, rede) ou com resposta ilegível fica contada pelo pior custo, porque o provedor pode ter cobrado. Erro HTTP e limite (429, 503) devolvem a reserva.
  - Testes K11 a K13. Antes, a conferência era só "gasto < teto", e as chamadas em paralelo passavam juntas com o gasto ainda em zero.
- **Teste da cascata:** com o cliente simulado (testes K1 a K10, M1 a M3 e R1 a R3) e numa rodada real com o DeepSeek forçado a falhar (`--forcar-falha deepseek`), em que o Groq extraiu os 4 pedidos.

**Modo de falha seguro:** o texto-modelo resolve o rascunho, mas não a extração. Se nenhum modelo interpretar um pedido que a regra não cobre, a ação é `escalar`. Nunca `enviar`. Também não `pedir_informacao`: a falha é do sistema, não de quem pediu. Na execução final, os pedidos que caírem aqui são reprocessados antes de gerar o `predicoes.csv` (o cache guarda só os acertos).

**Por quê:** o custo precisa ficar em centavos, e o resultado não pode depender de um único provedor estar no ar. Quando o sistema não tem certeza, ele não envia: escala para uma pessoa.

**Descartado:**
- Um modelo grande para tudo: custaria mais sem ganho nas tarefas simples.
- O Groq redigindo os rascunhos: com cerca de 360 chamadas por dia disponíveis, não daria conta dos 8 mil e travaria o lote.
- O teste de carga no Groq, previsto antes: com o Groq só na extração das exceções (4 pedidos), não é preciso.
- O modo pensando ligado: mais lento e mais caro para extrair 4 campos e redigir 5 linhas.

**Em produção:** o modelo seria um dos aprovados pela empresa. Com dados reais, o provedor precisa passar pela governança de IA; aqui os dados são fictícios.

## D11. Uma regra decide a busca: normalizar, filtrar e contar

1. **Normalizar** comprovantes e pedido para o mesmo formato: protocolo sem hífen, nome sem acento e em minúsculas, valor em centavos, data em ano-mês-dia.
2. **Agrupar as vias pelo protocolo.** O mesmo protocolo é um pagamento só (regra 3); o `arquivo` informado é o da via mais recente.
3. **Filtrar** os pagamentos que cabem no pedido. Cada informação do pedido vira um filtro, com a sua tolerância: o nome aceita erro de digitação, o valor aproximado vira uma faixa e a data aceita dia e mês sem ano ou só o mês.
4. **Contar os pagamentos que sobraram:** nenhum, `escalar`; exatamente um, conferir a permissão e `enviar`; mais de um, conferir a permissão de cada um: se nenhum puder ir a quem pediu, `escalar`; senão, `pedir_informacao` (D24).

Vias, erro de grafia, valor aproximado, data sem ano e pedido só com o fornecedor viram casos da mesma regra, sem um `if` para cada um. Um caso novo vira um filtro novo.

**Por quê:** é o que um analista faz à mão, e garante a regra 5. O agente só envia quando sobra exatamente um pagamento.

**Descartado:** escolher o pagamento "mais parecido" com o pedido. Ele sempre existe, mesmo quando o pagamento pedido não existe: o agente mandaria um comprovante errado em vez de escalar.

**A calibrar no treino:** quantas letras de diferença o nome aceita e qual a faixa do valor aproximado. Os 12 casos de grafia do treino precisam sobrar com um pagamento só, e os 20 sem comprovante precisam sobrar com nenhum.

## D12. Datas: dia/mês e o ano pelos próprios dados

Contagem nos 8 mil pedidos: 1.546 datas dia/mês sem ano, 551 em ano-mês-dia, 475 por extenso ("13 de maio"), 1.618 só com o mês e 100 relativas ("ontem"). Nenhuma no formato americano mês/dia: em nenhuma data o segundo número passa de 12.

- Datas com barra são lidas como dia/mês.
- Sem ano, a data vira um filtro de dia e mês, só antes da data do pedido. Se sobrar um pagamento, envia; se sobrar o mesmo dia em dois anos, pede informação (D11).
- Datas relativas são calculadas a partir da data do pedido, de cada canal (D1).

**Descartado:** assumir sempre o ano do pedido. Erraria em silêncio nos pagamentos do ano anterior. Também descartado tratar o formato americano: não aparece na base.

## D13. Um leitor por layout, todos com a mesma saída

Cada layout de comprovante (XML v1 e v2, TXT com `;`, TXT com `|`, TXT de largura fixa e Excel) tem o seu leitor, e todos devolvem o mesmo registro: protocolo, fornecedor, CNPJ, data, valor, centro de custo, via e arquivo. A escolha do leitor acontece num lugar só; depois dele, nenhuma parte do código sabe de que formato veio o registro. As conversões (valor, data do Excel, protocolo) são funções pequenas, cada uma com teste.

**Por quê:** os defeitos de cada formato ficam isolados no seu leitor, e um layout novo é um leitor novo, sem mexer na busca.

**Descartado:** um leitor único cheio de condições por formato. Cada defeito novo mexeria no código de todos.

## D14. Treino separado em 150 para desenvolver e 50 para medir

Os 200 pedidos do treino são divididos por tipo de motivo: cada motivo tem 3/4 dos casos no desenvolvimento e 1/4 na medição. Os 150 servem para ajustar as regras quantas vezes for preciso. Os 50 só são usados no fim, uma ou duas vezes, e o acerto neles é a estimativa da nota nos 7.800.

**Por quê:** o acerto nos casos usados para ajustar as regras é otimista. Os 50 nunca vistos se comportam como os pedidos da avaliação. Mais casos no desenvolvimento mostram mais situações, e os motivos raros (5 de folha para área não autorizada, 8 de folha enviada) precisam aparecer dos dois lados.

**Descartado:** 100/100, que daria uma medição mais firme mas deixaria poucos casos raros para construir; e medir nos mesmos casos usados para ajustar.

## D15. Centro de custo: ausente usa o padrão; inexistente escala

- **Ausente** (sem a tag ou vazio): usa o centro de custo padrão do fornecedor, como manda a regra 2.
- **Escrito de outro jeito** (`CCMKT01`, `MKT-03`): normaliza para `CC-MKT-01` e segue.
- **Inexistente no cadastro** (`CC-FAC-99`): `escalar`. A política não cobre esse caso, e sem um centro de custo válido não há como saber de quem é o pagamento.

O escalonamento diz ao financeiro o que aconteceu e de onde veio o problema: quem pediu e de qual área, o que pediu, o pagamento encontrado (protocolo, fornecedor, data, valor, arquivo) e o código que não existe no cadastro. A conta vai mascarada, como em qualquer resposta (regra 4). O motivo separa **dado com defeito** (código inexistente) de **falha do agente** (D10), para o financeiro saber se corrige o cadastro ou o sistema. O solicitante recebe só o aviso de que o pedido foi encaminhado, sem o comprovante.

**Por quê:** entre incomodar o financeiro e enviar a quem não pode, incomodar custa menos.

**Descartado:** tratar o código inexistente como ausente e usar o padrão do fornecedor. O código escrito pode estar certo e o cadastro desatualizado; o padrão do fornecedor seria um palpite.

**Conferido em 12/12 (7.950 pedidos, sem os 50 de medição):** em 478 pedidos (468 dos 7.800 e 10 dos 150), um dos pagamentos possíveis tem centro de custo inexistente. Nenhum sai pelo motivo desta decisão ("dado inconsistente"), porque em nenhum esse pagamento é o único que sobra:
- **395 perguntam**, porque o pedido só cita o fornecedor, que tem vários pagamentos. Nos 150, são 10, e o gabarito também pergunta.
- **82 perguntam**, porque há dois ou mais pagamentos possíveis no período e algum deles é da área de quem pediu (D24).
- **1 escala por dado ilegível**, o PED-0821: o único pagamento possível (CC-PRD-93) está sem data e escala antes de a permissão ser conferida (D18). O encaminhamento é o mesmo, ao financeiro.

Nenhum fornecedor do cadastro tem um padrão inexistente. Se a pessoa responder a pergunta e o pagamento for o de código inexistente, o pedido novo escala por esta decisão. Não é preciso rever.

## D16. Testes com o executor do próprio Node; TypeScript sem etapa de build

- **Executor:** `node:test` e `node:assert`, que vêm com o Node 24. Nenhuma dependência para rodar os testes.
- **TypeScript:** o Node 24 roda `.ts` direto, apagando os tipos. Ele não confere os tipos, então `npm test` roda `tsc --noEmit` antes dos testes: o teste só roda se os tipos baterem.
- **Versões fixas:** `typescript` 6.0.3 (a última estável da linha 6) e `@types/node` 24, a mesma versão do Node que roda o projeto. Com o `package-lock.json`, a instalação é sempre a mesma.
- **Só duas dependências, ambas de desenvolvimento.** O `npm install` traz 3 pacotes ao todo.
- **`tsconfig` estrito:** `strict` e `noUncheckedIndexedAccess` obrigam a tratar o campo que pode faltar (`campos[3]` de uma linha cortada); `erasableSyntaxOnly` impede `enum` e `namespace`, que o Node não sabe apagar.
- **Casos em tabela:** o `node:test` não tem `test.each`. Os casos de cada função ficam num array percorrido por um `for`, e cada caso aprovado vira uma linha.

**Por quê:** os testes são um entregável e precisam rodar do zero em qualquer máquina com Node 24, sem configuração. Menos pacotes num repositório público é menos coisa para auditar.

**Descartado:**
- Vitest: traz o Vite e dezenas de pacotes indiretos, sem ganho para testar funções puras.
- Jest com ts-jest: exige configuração extra para ESM e TypeScript.
- tsx e ts-node: o Node 24 já roda TypeScript.
- TypeScript 7: é o compilador novo, reescrito em Go. Preferi a linha estável 6 para não arriscar a instalação no prazo.
- ESLint e Prettier: o `tsc` estrito pega o que importa; a formatação não muda o acerto.

## D17. Normalização: uma forma para cada campo; na dúvida, `null`

Cada campo vira uma forma só, a mesma no comprovante, no pedido e no cadastro (D11, passo 1). Uma função por campo, com os casos aprovados e os defeitos achados em 10/12 (`qualidade-dados.md`).

| Campo | Forma | Por quê |
|---|---|---|
| Valor | centavos inteiros | `2289.30 * 100` dá `228930.00000000003`; inteiros comparam exato. A conta é feita no texto. |
| Data | texto `aaaa-mm-dd` | o `Date` tem fuso; o texto ordena certo e não muda com o fuso. |
| CNPJ | texto com 14 dígitos | é identificador, não quantidade. |
| Protocolo | `PAG` + 10 dígitos | é a chave que agrupa as vias. |
| Centro de custo | `CC-XXX-99` | o formato do cadastro. |
| Nome | minúsculas, sem acento e sem ponto, com `&` | o mesmo nome escrito de jeitos diferentes fica igual. |

**`null` quer dizer "não dá para ler" e nunca é um palpite.** O leitor registra o defeito com o texto original.

**Decididas por mim em 10/12, pelos princípios do `CLAUDE.md`:**
- **Janela de anos como parâmetro, em todos os formatos.** Os anos 2016, 2027 e 2062 aparecem em dd/mm/aa, dd/mm/aaaa, aaaa-mm-dd e dd-mmm-aaaa. A regra "ano diferente de 26 vira null" vale para todos, com a janela `{ primeiro, ultimo }` passada por quem chama. Escrever 2026 dentro da função decoraria a base.
- **Valor negativo vira `null` em todo formato**, como na largura fixa. Há 155 negativos nos XML.
- **Valor zerado (R$ 0,00) também vira `null`** (11/12): não é pagamento, é o valor que falta. São 323, nos três formatos; nenhum outro valor fica abaixo de R$ 10,00. Lido como zero, o pagamento sumia da busca e podia deixar o agente enviar outro do mesmo fornecedor; como `null`, ele fica incerto (D18). **Descartado:** aceitar o zero como valor legível.
- **Protocolo malformado vira `null`.** Um centro de custo na coluna do protocolo (`CC-RH-03`) viraria a chave `CCRH03` e juntaria pagamentos diferentes no mesmo grupo (D11), o que pode levar a enviar o arquivo errado.
- **CNPJ: só a pontuação e os espaços saem.** Com 13 dígitos ou a letra O no lugar do zero, vira `null`. Um CNPJ lido errado pode apontar outro fornecedor e outro centro de custo padrão.
- **Largura fixa: só 13 dígitos.** Espaços no lugar dos zeros não aparecem na base e fogem do layout: `null`.
- **Nome: o `&` fica**, com um espaço de cada lado. Cadastro, comprovantes e pedidos escrevem "&"; em nenhum pedido aparece "e" no lugar dele. Os pontos saem (`S.A.` vira `sa`); o hífen vira espaço.
- **Campo ausente (`undefined`) é aceito por todas as funções** e vira `null`: uma linha cortada não pode derrubar a leitura.
- **Conversões de um layout só ficam junto do leitor** (`src/tratamento/leitores/`: `dataDeSerialExcel`, `centavosDeLarguraFixa`), e as que valem para todos ficam em `src/tratamento/normalizacao/` (D13).

**Decididas por você em 10/12:** `"5.956"` é milhar; centro de custo fora do padrão volta como veio, para escalar (na dúvida, inexistente, nunca ausente); um dígito ganha o zero (`CC-MKT-1` vira `CC-MKT-01`); o sufixo da empresa fica para a busca. O cadastro confirma o último ponto: "Alvorada Consultoria EPP", "Ltda" e "S.A." são três fornecedores, com centros de custo padrão diferentes.

**Conferido na base:** depois da normalização, os 1.805 nomes do cadastro continuam distintos, e todos os `null` dos XML caem nos defeitos listados no `qualidade-dados.md`.

**Descartado:**
- Converter a letra O em zero no CNPJ: seria um palpite num campo que decide o fornecedor. Confirmado pelo João em 11/12: fica `null`.
- Tratar um código fora do padrão como ausente: daria o centro de custo padrão do fornecedor e poderia enviar o comprovante para a área errada.
- Uma função de data com o ano 2026 fixo no código.

## D18. Campo ilegível não tira o pagamento da busca

Um pagamento com `null` num campo que o pedido usa para filtrar (data, valor, fornecedor) **continua candidato**: o filtro não pode descartá-lo, porque não sabe se ele cabe ou não no pedido. Se um candidato assim estiver entre os que sobraram, o pedido nunca vai para `enviar`.

- Sobrou só o pagamento incerto: `escalar`, com o motivo "comprovante com dado ilegível". O financeiro confere à mão.
- Sobrou um pagamento certo e um incerto: são dois pagamentos possíveis, então `pedir_informacao` (regra 3, D11).

**Por quê:** se o filtro de data descartasse em silêncio um pagamento sem data, poderia sobrar um outro pagamento só, e o agente enviaria o comprovante errado com toda a confiança. Um campo ilegível é falta de informação do sistema, não prova de que o pagamento não é o pedido.

**Descartado:** descartar o pagamento com campo `null` no filtro. É o comportamento mais simples de escrever e o mais perigoso.

**Variante B, aprovada pelo João em 11/12.** Medida nos 150, a regra original causava 12 dos 14 erros: o pedido trazia o valor exato em centavos, que batia com um único pagamento legível, e o mesmo fornecedor tinha outro pagamento com o valor ilegível. Agora, quando só um pagamento legível bate:
- **o protocolo citado é o dele:** os incertos não contam;
- **o valor exato em centavos bate com ele:** não contam os incertos com o valor ilegível. Um incerto com o valor legível e igual continua contando, porque é mesmo um segundo candidato;
- **prova fraca** (só o mês, valor aproximado, só o fornecedor): todos os incertos contam, como antes.

Junto veio uma correção: num pedido que cita o protocolo, um pagamento sem protocolo passou a ser incerto. Antes contava como certo, o que só levava a perguntar mais.

**Por que a variante é segura:** um valor exato em centavos é uma prova forte; para o incerto ser o pagamento pedido, ele teria de ter exatamente o mesmo valor. E a permissão continua conferida no pagamento escolhido.

**Medido em 11/12:** nos 150, 150 certos e nenhum envio indevido (antes, 136). Como as regras foram ajustadas nesses casos, a estimativa honesta é a medição nos 50 (D14).

**Os 59 escalados por "comprovante com dado ilegível" (medido em 12/12, sem os 50 de medição).** Nenhum pedido dos 150 passa por esse caminho, por isso ele foi medido à parte.
- **São todos do mesmo tipo:** o pedido cita o fornecedor e um pagamento "que saiu ontem" (uma data de novembro), sem valor nem protocolo, e o fornecedor tem pagamentos com a data em branco.
- **O pagamento pedido não está na base**, que vai só até 31/10/2026. Pelo protocolo, que cresce com a data (`qualidade-dados.md`), os pagamentos sem data desses 59 são de janeiro a outubro. Outros 40 pedidos com a mesma frase, de fornecedores sem pagamento sem data, já escalam por "nenhum comprovante". No treino, o PED-0003 (dos 150) tem o mesmo padrão, e o gabarito escala por "nenhum comprovante", com protocolo e arquivo vazios.
- **A linha já bate com o gabarito provável:** `escalar`, com protocolo e arquivo vazios. Só o texto do motivo é outro.

**Descartado:** perguntar o valor nesses 59, pelo princípio "o campo em branco nunca é a ligação" (prova forte num campo legível envia; prova fraca pergunta por um campo que o pagamento tem). Medido: 0 envios, 58 perguntas e 1 escalado por permissão (centro de custo inexistente). Trocaria 58 linhas provavelmente certas por erradas, e a pessoa responderia com o valor de um pagamento de novembro, que também não está na base. A proposta também deixava a data completa sem classificar, entre prova forte e fraca. Fora desses 59, nada mudaria.

**Ficam para depois do prazo:**
- uma regra que só troca o motivo ("data pedida depois da última data da base: o pagamento sem data não conta"), que precisa de um parâmetro novo e de testes;
- estimar a data pelo protocolo, que é mais geral (talvez resolva os 3 casos dos 150 que não batem), mas é uma inferência nova a defender.

## D19. Leitores dos comprovantes sem dependência nova

Um leitor por layout, todos entregando o mesmo `Comprovante` (D13), escritos com o que o Node já tem.

- **Excel:** o `.xlsx` é um zip de XMLs. O zip é aberto com o `zlib` do Node; as abas, os textos compartilhados e as células são lidos por expressão regular. O cabeçalho é a primeira linha com 5 ou mais nomes de coluna conhecidos (com sinônimos: `vlr`, `Valor (R$)`, `Dt. Pagamento`, `Razão Social`...). Aba sem esse cabeçalho (as 9 abas `aux`) é ignorada.
- **XML:** lido registro por registro, com expressão regular tolerante, nos dois layouts. Um registro sem fechamento vira defeito e não engole o seguinte.
- **TXT:** o layout sai do conteúdo da primeira linha (`;`, `|` ou largura fixa), não do nome do arquivo.
- **A conta bancária é mascarada dentro do leitor.** O registro comum só tem os 4 últimos dígitos (`contaFinal`); a conta completa não sai do leitor (regra 4). Código de barras (mais de 20 dígitos) vira `null`.
- **Um só reparo automático:** `||` logo depois da data no TXT com barra (68 linhas), um campo vazio a mais que empurra os outros. É corrigido e registrado. Qualquer outra contagem de campos errada não é lida e vira defeito, sem a conta no texto.
- Linhas de TOTAL e linhas em branco não são comprovantes. Arquivo fora de UTF-8 é lido como windows-1252 e registrado.

**Por quê:** os defeitos da base pedem um leitor tolerante, que leia o que dá e registre o resto. Uma biblioteca de planilha e um parser de XML estrito resolveriam a parte fácil e travariam na difícil: o parser estrito recusa o arquivo inteiro por um registro sem fechamento.

**Descartado:** SheetJS e fast-xml-parser (dependências novas, para o que cabe em cerca de 150 linhas); escolher o layout pelo nome do arquivo.

**Conferido na base em 11/12:** 149.849 comprovantes lidos em cerca de 3 s, com 8.148 defeitos registrados (`qualidade-dados.md`).

## D20. Como o treino é separado (implementa a D14)

- **Tipo de motivo:** a ação e as três primeiras palavras do motivo. Dá 9 tipos ("enviar|Pagamento único identificado;", "escalar|Solicitante da área"...).
- **Cotas:** cada tipo manda 1/4 dos casos para a medição, arredondado para baixo; as sobras vão para os tipos com maior fração até somar 50. Todo tipo com 2 casos ou mais aparece dos dois lados.
- **Quem vai para cada lado:** a ordem dentro do tipo vem de um hash (FNV-1a) do id do pedido. Não há sorteio: a mesma entrada dá sempre a mesma separação, em qualquer máquina.
- **Resultado:** 150 de desenvolvimento e 50 de medição. Os scripts de exploração tiram os 50 antes de olhar qualquer texto, e `npm run medir -- --medicao` só mostra números, sem listar pedido.

**Descartado:** sorteio com semente (depende da implementação do gerador) e os primeiros ids de cada tipo (os ids podem ter ordem de geração).

## D21. Extração e busca por regra: como ficou a primeira versão

**Fornecedor (D2, D11):**
1. O nome do cadastro aparece inteiro no texto, já normalizado. Se mais de um couber, fica o mais longo: o sufixo distingue fornecedores (D17).
2. Senão, a palavra "folha" aponta para o fornecedor da folha de pagamento. Vem depois do nome exato (revisão de 11/12): "folha" solta no pedido que cita outro fornecedor pelo nome ("para a folha de custos do projeto") não transforma o pedido em pedido de folha. Nenhum pedido da base muda com essa ordem; a trava é uma proteção, com teste.
3. Senão, um trecho com cara de empresa (palavras com inicial maiúscula terminando em Ltda, EPP, ME ou S.A.) é comparado letra a letra com o cadastro. Aceita até **2 letras de diferença**. Fica o fornecedor mais próximo, com as travas de margem e de confirmação (abaixo).

Sem nada disso, o pedido não tem fornecedor, e nada é inventado.

**Data e valor:** datas pela D12; "ontem", "anteontem" e "hoje" a partir da data do pedido de cada canal. Valor exato em centavos. "Uns R$ 15,4 mil" vira uma faixa de uma unidade da última casa para cada lado (R$ 15.300 a R$ 15.500).

**Busca:**
- O CNPJ do comprovante manda. Sem CNPJ legível, vale o nome, inteiro ou pelo começo quando tem 30 letras ou mais (a largura fixa corta o nome em 40 caracteres).
- **Registro sem protocolo é um pagamento sozinho:** não dá para saber de qual outro ele seria via. Se ele e outro pagamento couberem no pedido, são dois candidatos e o agente pergunta. Isso resolve o item "pagamentos sem protocolo" que estava em aberto.

**Decisão:**
- Solicitante fora do cadastro escala.
- Vias do mesmo protocolo com centros de custo diferentes escalam.
- Pedido sem fornecedor reconhecido e sem protocolo escala ("não foi possível interpretar"). Enquanto a IA das exceções não existe, a regra não tenta adivinhar (D10).

**Saída (D9):** o protocolo sai no formato do gabarito (`PAG-2026-000123`). Protocolo e arquivo vão preenchidos ao enviar e também ao escalar por permissão, para o financeiro saber de que pagamento se trata. Com vários candidatos, a coluna protocolo traz a lista deles. A resposta é um texto-modelo de até 5 linhas, com fornecedor, data, valor e só os 4 últimos dígitos da conta.

**Nome sem sufixo, aprovado pelo João em 11/12, com duas travas:** "da NuvemBR" acha "NuvemBR Hospedagem Ltda" quando o nome citado é o começo, em palavras inteiras, de nomes do cadastro. O nome é lido depois de "da", "do", "para a", "pra" ou "fornecedor", até a primeira pontuação ou quebra de linha.
- **Mínimo de 5 letras:** "Faro" não vale.
- **Começo de mais de um fornecedor é ambíguo:** "Raiz Engenharia" (Ltda ou EPP?) vira `pedir_informacao` com o nome completo. Nunca escolhe um.
- Nome citado que não está no cadastro escala com "nenhum comprovante correspondente" (regra 5). É o caso de cerca de 300 pedidos com nomes de empresa inventados.

**Tolerâncias, conferidas nos 150:** 2 letras no nome e a faixa do valor aproximado. Com elas, nenhum erro dos 150 vem de nome ou de valor aproximado.

**Travas do nome aproximado, aprovadas pelo João em 11/12 (revisão externa):** o cadastro tem **88 pares** de fornecedores a só 2 letras de distância (nenhum a 1), então um erro de grafia pode cair perto de dois deles.
- **Margem:** os fornecedores a menos de 2 letras além do mais próximo são vizinhos ("Pomer" está a 1 letra de "Pomar" e a 2 de "Pombo"). Os vizinhos entram na busca, mas um pagamento deles nunca é enviado:
  - pagamento só do mais próximo: envia;
  - pagamento só do vizinho: pergunta o nome completo;
  - pagamentos dos dois: pergunta o nome completo;
  - empate entre os mais próximos: não há um mais próximo, e o agente pergunta.
  A permissão vem antes da pergunta (D24): o pagamento do vizinho que não é da área de quem pediu escala. Desde 12/12, o motivo desse escalonamento diz que o nome do pedido é aproximado e de qual fornecedor parecido é o pagamento, para o financeiro não procurar o pagamento no fornecedor errado (testes N4, N4b e N4c). Nenhum pedido dos 7.800 e dos 150 cai nesse caso.
- **Confirmação:** com nome aproximado, só envia com um campo exato (valor em centavos, data completa ou protocolo) ou com dia e mês junto com o valor. Com menos (só o mês, só o valor aproximado, só o nome), pergunta o valor, se ele faltar; senão, a data.
- **Medido:**
  - **25 pedidos** dos 7.800 (e 1 dos 150, o PED-0602) têm o nome perto de dois fornecedores; em nenhum o vizinho tem um pagamento que caiba no pedido. Nenhum empate.
  - Os 405 envios por nome aproximado (nos 7.800 e nos 150) citam o valor aproximado com dia e mês (265) ou com a data completa (140): todos passam na confirmação.
  - **0 pedidos mudam**, nos 7.800 e nos 150: o `predicoes.csv` saiu idêntico, byte a byte.
  - As travas são proteção, com testes (N1 a N11 e X10 a X13), cada um provado contra uma mutação do código.
- **Descartado: as travas ao pé da letra.**
  - A margem como condição para o nome valer (senão, pergunta) muda 25 pedidos e erra o PED-0602: o nome está a 1 letra do fornecedor certo e a 2 de outro, que não tem pagamento no pedido.
  - O campo exato obrigatório muda 259 envios dos 7.800 e erra os 6 casos de grafia dos 150, que citam dia e mês com o valor aproximado.

**Descartado:** comparar o texto inteiro do pedido com os 1.805 nomes por distância (lento e com falso positivo em palavras comuns).

## D22. O que entra e o que sai da IA

As regras ficam em funções puras (`src/agente/ia.ts`); só o cliente em `src/agente/ia/` chama o modelo.

- **Quando chamar:** só quando a regra não achou fornecedor, protocolo nem nome citado.
- **O que entra na extração:** o texto do pedido, com toda sequência de 5 dígitos ou mais trocada por "[número omitido]" (regra 4). Ele vai dentro de um JSON, na mensagem do usuário, só como dado; as instruções ficam na mensagem de sistema e mandam não obedecer ao texto.
- **O que sai da extração:** exatamente 4 campos (fornecedor, data, valor, protocolo), cada um texto curto ou `null`, copiados como aparecem no texto. Um campo a mais (por exemplo, "acao") ou de outro tipo invalida a resposta.
- **O que a IA leu passa pelas mesmas regras do texto:** o nome é conferido no cadastro (igual, até 2 letras de diferença, ou começo com 5 letras ou mais), a data segue a D12, e o valor e o protocolo são normalizados. O motivo da decisão avisa que o pedido foi lido com ajuda da IA.
- **O que entra no rascunho:** a ação, o primeiro nome de quem pediu e, **só ao enviar**, fornecedor, data, valor e os 4 últimos dígitos da conta. Ao perguntar ou escalar, nenhum dado de pagamento vai ao modelo: quem pediu pode não ter permissão para vê-lo.
- **O rascunho é conferido antes de usar:** até 5 linhas e nenhuma sequência de 5 dígitos. Ao enviar, cita o fornecedor, a data e o valor, e nenhum outro valor ou data; ao perguntar ou escalar, nenhum valor, data ou anexo, e sem dizer quantos pagamentos foram achados (D24). Reprovado, vale o texto-modelo.

**Por quê:** a IA ajuda onde o texto é livre, mas tudo o que ela devolve é conferido como se viesse de um usuário qualquer.

**Descartado:** mandar o cadastro de fornecedores para o modelo escolher o nome. Seria mais caro e deixaria a escolha do fornecedor com a IA (D1).

## D23. O `predicoes.csv` tem só os 7.800 pedidos avaliados

`npm run rodar` grava `resultados/predicoes.csv` com os 7.800 pedidos sem gabarito e `resultados/predicoes-treino.csv` com os 200 do treino, que só o `npm run medir` usa. A lista dos 200 sai do próprio arquivo do treino.

**Por quê:** a página do case avalia os 7.800; os 200 têm gabarito e não contam.

**Descartado:** um arquivo só com os 8.000, que misturaria o que é avaliado com o que serve para medir.

## D24. A permissão vem antes da pergunta

Com vários pagamentos possíveis, o agente confere a permissão de cada um antes de perguntar (revisão de 11/12, regras 1 e 2):

- **Nenhum candidato pode ir a quem pediu:** `escalar`, sem perguntar. Perguntar a data ou o valor confirmaria, a quem não pode ver, que os pagamentos existem. Exemplo: o Marketing pedindo "a folha" sem data.
- **Candidatos mistos** (algum da área de quem pediu): `pedir_informacao`, sem citar pagamento e sem dizer quantos foram achados. A resposta chega como um pedido novo e passa de novo pela permissão: se apontar o pagamento de outra área, escala.
- **Motivo do escalonamento:** o da permissão, quando é o mesmo para todos os candidatos (por exemplo, "Folha: solicitante não é de RH ou Finanças."); senão, um resumo com o número de candidatos e a área de quem pediu. A coluna protocolo lista os candidatos, como ao perguntar (D9).
- **Texto da pergunta:** "Encontramos mais de um pagamento que pode ser o do seu pedido" virou "Para localizarmos o comprovante certo, pode informar...". O rascunho da IA que disser quantos pagamentos há é recusado (D22).

**Medido antes da mudança:** nenhum pedido dos 7.800 nem dos 150 cai no primeiro caso. A mudança é uma proteção, com testes (S1 a S7).

**Por quê:** a pergunta também revela informação. As regras 1 e 2 valem para o que o agente diz, não só para o anexo.

**Descartado:** perguntar primeiro e conferir a permissão só depois da resposta (a versão até 11/12).

## D25. As pastas têm os nomes que a página do case pede

A página pede "diretórios separados para dados de entrada, código de tratamento, agente, testes e resultados". As pastas eram `dominio`, `infra` e `entrada-saida`, ligadas aos nomes da página por uma tabela no README. Quem procurasse uma pasta `agente` ou `tratamento`, pessoa ou ferramenta, não acharia.

| Pasta | O que tem | Antes |
|---|---|---|
| `dados/` | a base, fora do git | igual |
| `src/tratamento/` | `arquivos/`, `leitores/` e `normalizacao/` | `infra/arquivos`, `infra/leitores`, `infra/csv.ts`, `dominio/normalizacao` |
| `src/agente/` | extração, busca, política, decisão, resposta e as regras da IA; `ia/` com o cliente dos modelos | `dominio/*.ts`, `infra/ia` |
| `src/comandos/` | a linha de comando (`rodar`, `medir`, `contar-base`, `separar-treino`) | `entrada-saida` |
| `src/tipos.ts` | os tipos comuns ao tratamento e ao agente | `dominio/tipos.ts` |
| `tests/` | a mesma estrutura de `src/` | igual |
| `resultados/` | `predicoes.csv` e os registros | igual |

**A regra das dependências continua a mesma:** a decisão e a normalização são funções puras e não importam os leitores, o cliente da IA, a linha de comando nem `node:`. Conferido por busca nos imports.

**Como foi provado que nada mudou (12/12):** só arquivos movidos (`git mv`, o histórico de cada um continua ligado) e caminhos de import; nenhuma lógica. Antes e depois: `npm test` com os 294 testes e a conferência de tipos, e `npm run rodar -- --sem-ia` com o `predicoes.csv` e o `predicoes-treino.csv` idênticos byte a byte (mesmo SHA-256).

**Descartado:** manter as pastas antigas com a tabela no README. A tabela só ajuda quem lê o README.

## Fora de escopo

Tela de pedidos e envio real por Slack ou e-mail. Ficam como proposta para produção (ver D8).

## Em aberto

- **Teto de gasto do principal:** proposto US$ 2 (D10). A rodada de 20 pedidos projeta cerca de US$ 0,56 para os 8.000 fora do pico (`custo.md`).

