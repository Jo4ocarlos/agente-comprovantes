# Registro do uso de IA

Ferramentas usadas, principais pedidos e o que aceitei ou rejeitei.

## Ferramentas

- Claude Code (modelo Claude Opus), para discutir a arquitetura, ler amostras da base e organizar o repositório.
- Modelo usado pelo agente: DeepSeek (principal) e Groq (reserva), ver `decisoes.md`, D10.

## 09/12/2026: entendimento do case e arquitetura

**O que pedi:** ajuda para entender o case e debater a solução antes de escrever código.

**Minhas hipóteses e o que mudou depois da discussão:**

| Ideia inicial | Decisão | Motivo |
|---|---|---|
| O agente nunca envia; o financeiro sempre decide | O agente decide; em produção, um humano aprova os `enviar` no começo | A avaliação é sobre as decisões do agente, e aprovar tudo à mão não economiza horas |
| Pedir o cargo do solicitante quando faltar | A área vem do cadastro e da identidade do canal | Perguntar à pessoa permitiria que ela mentisse para ganhar acesso |
| A IA compara e processa os dados | A IA só extrai campos do texto e redige a resposta | O código compara sem erro e sem custo |
| IA para extrair todos os pedidos | Regra para os modelos conhecidos, IA para as exceções | Ideia minha, confirmada: os pedidos seguem poucos modelos de frase |

**Aceitei:** a divisão entre código e IA (`decisoes.md`, D1 a D5) e a leitura da amostra dos pedidos.

**Rejeitei:** construir a tela de pedidos agora, por causa do prazo; fica como proposta para produção (D8). O envio por WhatsApp foi descartado de vez.

**Revisei à mão:** _a preencher._

## 10/12/2026: decisões de busca, dados e custo

**Ideias minhas que viraram decisão:** a cascata de modelos com texto-modelo no fim e o teste de carga no reserva (D10); centro de custo inexistente escala, separando dado com defeito de falha do agente (D15); data sem ano como filtro de dia e mês, perguntando se sobrar mais de um ano (D12); colunas em minúsculas (D9).

**Rejeitei:**
- Mandar e-mail ao programa sobre a divergência das colunas. Resolvi olhando os dados: duas fontes contra uma.
- Seguir as maiúsculas da página, pelo mesmo motivo.

**Erros da IA que corrigi:**
- Disse que o meu `CLAUDE.md` estava errado nas colunas. Conferi a página: as fontes é que divergiam.
- Exagerou o risco de chamar a solução de "fluxo". A página diz "Estruture um fluxo e construa um agente".
- Explicou a tolerância numa ordem que permitiria escolher o pagamento "mais parecido". A ordem certa é filtrar e contar quantos sobram (D11).

**Conferido nos dados, não aceito por confiança:** os formatos de data foram contados nos 8 mil pedidos, sem nenhum mês/dia americano (D12); o centro de custo foi contado nos XML (294 ausentes, 271 fora do padrão, 272 inexistentes), o que levou à D15. Leitura à mão só em amostras; contagem por script em tudo.

**Dados que passaram pela IA:** para explorar a base, o Claude Code leu amostras de comprovantes com a conta bancária completa. Os dados são fictícios, e a regra da D4 vale para o agente. Com dados reais, a exploração usaria um modelo aprovado pela empresa ou os campos já mascarados.

## 10/12/2026 (tarde): projeto, testes e normalização

**O que pedi:** o plano do projeto Node com TypeScript e a lista de casos da normalização, para aprovar antes de qualquer arquivo. Depois de aprovar, pedi o projeto, a D16, os testes e as funções, nessa ordem.

**Aceitei:** o executor de testes do próprio Node, sem Vitest (D16); a estrutura em três partes; as conversões de um layout só ficando na infra; a lista de casos, com os acréscimos abaixo.

**Corrigi ou rejeitei:**
- A IA propôs o TypeScript 7 (o compilador novo). Pedi a versão estável: ficou a 6.0.3.
- Acrescentei casos que a IA não tinha: data dd/mm/aa, a função `normalizarCnpj`, valor em branco e negativo na largura fixa, `CCRH01` e `CC-MKT-1`, e o `&` nos nomes.
- Decidi os pontos em aberto: `"5.956"` é milhar; código de centro de custo fora do padrão volta como veio, para escalar; o sufixo da empresa fica para a busca.
- Os testes do `normalizarValor` eu mesmo escrevo; a IA deixou só a lista de casos no arquivo.

**Conferido nos dados, nos dois sentidos:** eu conferi na base as perguntas da IA (meses em português, datas com barra, largura fixa, centro de custo), e a IA reconferiu por script. Confirmou tudo e achou três diferenças: as minhas contagens de data eram só do XML v1; na largura fixa achou 118 valores em branco, não 175; e o `CC-MKT-1` não aparece na base. Achou também defeitos novos (anos 2016, 2027 e 2062 em todos os formatos, CNPJ com a letra O, protocolo colado com a data), que estão no `qualidade-dados.md`.

**Decisões que a IA tomou sozinha, pela regra do `CLAUDE.md`, e que eu revisei:** estão na D17 (janela de anos como parâmetro, negativo vira `null`, protocolo e CNPJ estritos, `&` mantido).

**Dados que passaram pela IA:** os scripts de conferência mostraram só as formas dos campos (dígitos trocados por 9), contagens e campos sem conta bancária (data, valor, CNPJ fictício, nome, centro de custo, protocolo). Nenhuma conta bancária completa apareceu na saída.

## 11/12/2026: leitores, primeiro `predicoes.csv` e medição nos 150

**O que pedi:** que a IA escrevesse também os testes do `normalizarValor` e provasse que cada arquivo de teste confere o resultado, trocando de propósito um esperado e vendo o teste falhar. Depois, seguir o progresso na ordem (leitores, contagens, pedidos, busca e decisão), com prioridade para o caminho de ponta a ponta: o primeiro `predicoes.csv`, mesmo imperfeito, medido nos 150.

**Respostas que dei às perguntas de 10/12:** CNPJ com a letra O continua `null`; um pagamento com campo ilegível continua candidato e impede o envio (D18).

**O que a IA fez:** os leitores dos comprovantes, do cadastro e dos pedidos; a separação do treino; a extração, a busca, a política e a decisão por regra; o texto-modelo da resposta; a linha de comando que grava o `predicoes.csv` e o script de medição. Os testes são de dados sintéticos escritos à mão, e cada arquivo passou pela prova de falha.

**Decisões que a IA tomou sozinha, pela regra do `CLAUDE.md`, para eu revisar:** D19 (leitores sem dependência, conta mascarada no leitor, reparo do `||`), D20 (como o treino é separado) e D21 (extração e busca por regra). Em todas, o caso de dúvida vai para `null` ou para escalar.

**Feito fora da ordem combinada, para eu revisar:** pela prioridade do ponta a ponta, a IA escreveu os testes da política (`tests/dominio/decisao.test.ts`) sem me mostrar antes a lista de casos. Cada teste cita a regra que protege. Falta eu aprovar ou mudar algum caso.

**Medição nos 150 (D14):** 136 certos (90,7%), nenhum envio indevido. 12 dos 14 erros vêm da D18. A IA testou duas variantes numa cópia fora do repositório, sem mudar a decisão: as duas dão 149 de 150, sem envio indevido. Ficou como pergunta para mim (ver "Em aberto" no `decisoes.md`).

**Dados que passaram pela IA:** contagens; uma amostra de registro por família de arquivo, já com a conta reduzida aos 4 últimos dígitos; textos de pedidos fora dos 50 de medição; o gabarito dos 150 de desenvolvimento. Dos 50 de medição, só a contagem por tipo de motivo. Nenhuma conta bancária completa apareceu na saída.
