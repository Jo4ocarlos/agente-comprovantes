/**
 * Converte um valor em reais escrito como texto para centavos inteiros.
 *
 * Aceita "R$ 5.956,42", "5926.66", "27.907,02" e "R$ 1.234.567,89".
 * O último separador seguido de 1 ou 2 dígitos é o decimal; seguido de 3 dígitos,
 * é separador de milhar ("5.956" é cinco mil novecentos e cinquenta e seis reais).
 *
 * A conta é feita sobre o texto, nunca com parseFloat × 100:
 * em JavaScript, 2289.30 * 100 dá 228930.00000000003.
 *
 * Devolve null quando não há valor para ler ou quando ele é negativo (defeito da base).
 */
export function normalizarValor(texto: string | null | undefined): number | null {
  if (texto == null) return null;

  const semMoeda = texto.trim().replace(/^R\$\s*/i, "");
  if (!/^\d[\d.,]*$/.test(semMoeda)) return null; // inclui o negativo: "-" não passa

  const posicaoSeparador = Math.max(semMoeda.lastIndexOf("."), semMoeda.lastIndexOf(","));
  if (posicaoSeparador === -1) return centavos(semMoeda, "00");

  const separador = semMoeda.charAt(posicaoSeparador);
  const depois = semMoeda.slice(posicaoSeparador + 1);

  if (depois.length === 1 || depois.length === 2) {
    const parteInteira = semMoeda.slice(0, posicaoSeparador);
    const milhar = separador === "," ? "." : ",";
    const digitos = semSeparadorDeMilhar(parteInteira, milhar);
    return digitos === null ? null : centavos(digitos, depois.padEnd(2, "0"));
  }

  if (depois.length === 3) {
    const digitos = semSeparadorDeMilhar(semMoeda, separador);
    return digitos === null ? null : centavos(digitos, "00");
  }

  return null;
}

/** Tira o separador de milhar, conferindo os grupos de 3 dígitos ("1.234.567"). */
function semSeparadorDeMilhar(texto: string, separador: string): string | null {
  if (/^\d+$/.test(texto)) return texto;
  const s = separador === "." ? "\\." : ",";
  const agrupado = new RegExp(`^\\d{1,3}(${s}\\d{3})+$`);
  return agrupado.test(texto) ? texto.split(separador).join("") : null;
}

function centavos(reais: string, decimais: string): number {
  return Number(reais) * 100 + Number(decimais);
}
