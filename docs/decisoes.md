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

**A confirmar:** medir quantos pedidos a regra cobre.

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

## Fora de escopo

Tela de pedidos e envio real por Slack, WhatsApp ou e-mail. Ficam como proposta para produção.

## Em aberto

- Modelo de IA para as exceções e o rascunho.
- Tolerância para valores aproximados ("uns R$ 15,4 mil") e para nomes com erro de digitação.
