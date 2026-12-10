# Decisões de arquitetura

Cada decisão traz o porquê, a alternativa descartada e onde entra o humano.

## Princípio

Regra no código para o que precisa ser exato, IA só onde o código não resolve, humano com a palavra final e tudo registrado.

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

**A confirmar antes de fechar esta decisão:** os modelos de frase saíram de uma amostra de 32 pedidos. Rodar a extração por regra nos 8 mil e contar quantos ela cobre e quantos sobram para a IA. Se sobrar muito, a divisão entre regra e IA muda.

## D3. A permissão vem do cadastro e da identidade do canal

Quem pediu é quem enviou: o remetente do e-mail, o usuário do Slack, o e-mail na linha do CSV. A área vem do cadastro de solicitantes, nunca do que a pessoa escreve (a assinatura do e-mail é texto livre).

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

## D9. Colunas do `predicoes.csv` em minúsculas, no padrão dos dados

Cabeçalho: `id_pedido,acao,protocolo,arquivo,justificativa,motivo,resposta_rascunho`.

As fontes divergem. A página do case pede `Id_pedido`, `Protocolo` e `Arquivo` com maiúscula, "conforme o padrão do CSV de treino". O README da base e o `respostas_treino.csv` usam tudo em minúsculas, e o treino chama a explicação de `motivo`. Sigo as duas fontes que vêm com os dados e o padrão comum em tecnologia: nomes em minúsculas.

- `justificativa` é a coluna pedida pela página; `motivo` repete o mesmo texto para casar com o CSV de treino.
- `protocolo` e `arquivo` ficam vazios quando não há comprovante, como no treino.
- Textos entre aspas e numa linha só, gravados por uma biblioteca de CSV, porque a justificativa e o rascunho têm vírgulas.

**Descartado:** seguir as maiúsculas da página, que diverge das outras duas fontes. A divergência se resolve olhando os próprios dados.

## D10. Modelo barato, um reserva e texto-modelo como último degrau

A IA só extrai os pedidos que a regra não cobre e redige respostas. Não precisa de modelo caro.

- **Principal:** DeepSeek, modelo intermediário, pelo custo.
- **Reserva:** Groq, na camada gratuita, se o principal falhar ou passar do teto de gasto. Já uso no portfólio.
- **Teste de carga antes da execução final:** rodar o volume real de chamadas no reserva e conferir se ele aguenta sem travar nem estourar o limite. Se não aguentar, o último degrau assume.
- **Último degrau:** o código preenche um texto-modelo de resposta (nome, fornecedor, data, valor), sem chamar a IA.
- A chamada ao modelo fica num lugar só do código: trocar de provedor é mudar uma configuração.
- Cada resposta da IA fica em cache por pedido; rodar de novo não paga de novo.
- A chave fica no `.env`, fora do repositório.

**Modo de falha seguro:** o texto-modelo resolve o rascunho, mas não a extração. Se nenhum modelo conseguir interpretar um pedido que a regra não cobre, a ação é `escalar`, com o motivo "não foi possível interpretar o pedido". Nunca `enviar`. Também não `pedir_informacao`: a falha é do sistema, não de quem pediu. Na execução final, os pedidos que caírem aqui são reprocessados antes de gerar o `predicoes.csv`.

**Por quê:** o custo precisa ficar em centavos, e o resultado não pode depender de um único provedor estar no ar. Quando o sistema não tem certeza, ele não envia: escala para uma pessoa.

**Descartado:** um modelo grande para tudo, porque custaria mais sem ganho nas tarefas simples; e a IA redigindo os 8 mil rascunhos sem teto, porque os limites de chamadas poderiam travar o processamento.

**Em produção:** o modelo seria um dos aprovados pela empresa. Com dados reais, o provedor precisa passar pela governança de IA; aqui os dados são fictícios.

## D11. Uma regra decide a busca: normalizar, filtrar e contar

1. **Normalizar** comprovantes e pedido para o mesmo formato: protocolo sem hífen, nome sem acento e em minúsculas, valor em centavos, data em ano-mês-dia.
2. **Agrupar as vias pelo protocolo.** O mesmo protocolo é um pagamento só (regra 3); o `arquivo` informado é o da via mais recente.
3. **Filtrar** os pagamentos que cabem no pedido. Cada informação do pedido vira um filtro, com a sua tolerância: o nome aceita erro de digitação, o valor aproximado vira uma faixa e a data aceita dia e mês sem ano ou só o mês.
4. **Contar os pagamentos que sobraram:** nenhum, `escalar`; exatamente um, conferir a permissão e `enviar`; mais de um, `pedir_informacao`.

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

**A conferir:** nenhum pedido do treino cai num desses pagamentos dos XML, e os motivos de `escalar` do treino não incluem "dado inconsistente". Quando os leitores estiverem prontos, contar quantos pedidos dos 8 mil caem neles. Se forem muitos, rever.

## Fora de escopo

Tela de pedidos e envio real por Slack ou e-mail. Ficam como proposta para produção (ver D8).

## Em aberto

- Teto de gasto do modelo principal.
- **Pagamentos sem protocolo:** 175 pagamentos dos XML não trazem protocolo. Sem ele, não dá para agrupar as vias (D11): decidir como identificá-los.

