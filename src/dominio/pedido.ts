export type Canal = "csv" | "slack" | "email";

/**
 * Um pedido, do jeito que todo leitor de pedido entrega.
 * A identidade vem do canal (D3): e-mail no CSV e no e-mail, id de usuário no Slack.
 */
export type Pedido = {
  id: string;
  canal: Canal;
  data: string; // aaaa-mm-dd, no horário de Brasília
  email: string | null;
  idSlack: string | null;
  nome: string;
  texto: string;
};
