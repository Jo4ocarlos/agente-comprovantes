/**
 * O registro comum que todo leitor de comprovante entrega (D13).
 * Depois do leitor, nenhuma parte do código sabe de que layout ele veio.
 * Campo que não dá para ler fica null (D17) e continua candidato na busca (D18).
 */
export type Comprovante = {
  protocolo: string | null; // "PAG2026009387"
  fornecedor: string | null; // como veio, para a resposta
  fornecedorNormalizado: string | null; // para comparar (normalizarNome)
  cnpj: string | null; // 14 dígitos
  data: string | null; // aaaa-mm-dd
  valor: number | null; // centavos
  centroCusto: string | null; // null = ausente (D15)
  forma: Forma | null;
  contaFinal: string | null; // só os 4 últimos dígitos da conta (regra 4); boleto: null
  via: number | null;
  arquivo: string;
  posicao: string; // onde está no arquivo: "linha 12", "registro 5", "aba Jan-26, linha 7"
};

export type Forma = "PIX" | "TED" | "BOLETO";

/** Um defeito encontrado na leitura, para o relatório de qualidade. Nunca traz a conta bancária. */
export type Defeito = {
  arquivo: string;
  posicao: string;
  campo: string;
  original: string;
  motivo: string;
};

export type Leitura = { comprovantes: Comprovante[]; defeitos: Defeito[] };

export type CentroDeCusto = { codigo: string; area: string };
export type Fornecedor = { nome: string; nomeNormalizado: string; cnpj: string | null; centroCustoPadrao: string | null };
export type Solicitante = { nome: string; email: string; area: string; idSlack: string };

export type Cadastro = {
  centrosDeCusto: CentroDeCusto[];
  fornecedores: Fornecedor[];
  solicitantes: Solicitante[];
};
