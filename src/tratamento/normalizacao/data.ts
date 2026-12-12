/** Anos aceitos para uma data de pagamento. Entra como parâmetro: o domínio não lê relógio. */
export type JanelaDeAnos = { primeiro: number; ultimo: number };

const MESES: Readonly<Record<string, number>> = {
  jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6,
  jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12,
};

/**
 * Converte uma data escrita como texto para "aaaa-mm-dd".
 *
 * Formatos aceitos, todos vistos nos comprovantes:
 * - "2026-01-20" (ano-mês-dia)
 * - "20/01/2026" e "20/01/26" (dia/mês/ano, D12; dois dígitos viram 20aa)
 * - "20-jan-2026" (mês abreviado em português)
 *
 * Devolve null para data impossível (31/02, mês 13), mês desconhecido ("xxx")
 * ou ano fora da janela (2016, 2027 e 2062 aparecem na base como defeito).
 * O resultado é texto, não Date: o Date tem fuso, e o texto aaaa-mm-dd ordena certo.
 */
export function normalizarData(texto: string | null | undefined, janela: JanelaDeAnos): string | null {
  if (texto == null) return null;
  const t = texto.trim();

  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(t);
  if (iso) return montarData(Number(iso[1]), Number(iso[2]), Number(iso[3]), janela);

  const barraAnoLongo = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (barraAnoLongo) return montarData(Number(barraAnoLongo[3]), Number(barraAnoLongo[2]), Number(barraAnoLongo[1]), janela);

  const barraAnoCurto = /^(\d{2})\/(\d{2})\/(\d{2})$/.exec(t);
  if (barraAnoCurto) return montarData(2000 + Number(barraAnoCurto[3]), Number(barraAnoCurto[2]), Number(barraAnoCurto[1]), janela);

  const mesAbreviado = /^(\d{2})-([a-z]{3})-(\d{4})$/i.exec(t);
  if (mesAbreviado) {
    const mes = MESES[(mesAbreviado[2] ?? "").toLowerCase()];
    if (mes === undefined) return null;
    return montarData(Number(mesAbreviado[3]), mes, Number(mesAbreviado[1]), janela);
  }

  return null;
}

function montarData(ano: number, mes: number, dia: number, janela: JanelaDeAnos): string | null {
  if (ano < janela.primeiro || ano > janela.ultimo) return null;
  if (mes < 1 || mes > 12) return null;
  if (dia < 1 || dia > diasNoMes(ano, mes)) return null;
  return `${ano}-${doisDigitos(mes)}-${doisDigitos(dia)}`;
}

/** Dia 0 do mês seguinte é o último dia deste mês. Em UTC, sem fuso. */
function diasNoMes(ano: number, mes: number): number {
  return new Date(Date.UTC(ano, mes, 0)).getUTCDate();
}

function doisDigitos(n: number): string {
  return String(n).padStart(2, "0");
}
