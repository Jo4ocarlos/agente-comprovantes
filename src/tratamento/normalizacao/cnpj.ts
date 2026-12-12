/**
 * Normaliza o CNPJ para os 14 dígitos, como texto ("99.300.776/0001-00" vira "99300776000100").
 *
 * É a chave que liga o comprovante ao cadastro de fornecedores e, por ele, ao centro de
 * custo padrão (D15, regra 2). Um CNPJ lido errado pode apontar outro fornecedor, por isso
 * só pontuação e espaços são removidos. Qualquer outra coisa vira null: 13 dígitos,
 * a letra O no lugar do zero, ou outra coluna no lugar do CNPJ.
 *
 * Os dígitos verificadores não são conferidos: a base avisa que os CNPJs são inválidos.
 */
export function normalizarCnpj(texto: string | null | undefined): string | null {
  if (texto == null) return null;
  const digitos = texto.replace(/[.\/\-\s]/g, "");
  return /^\d{14}$/.test(digitos) ? digitos : null;
}
