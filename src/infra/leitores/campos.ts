import type { Comprovante, Defeito } from "../../dominio/tipos.ts";
import type { JanelaDeAnos } from "../../dominio/normalizacao/data.ts";
import { normalizarData } from "../../dominio/normalizacao/data.ts";
import { normalizarValor } from "../../dominio/normalizacao/valor.ts";
import { normalizarProtocolo } from "../../dominio/normalizacao/protocolo.ts";
import { normalizarCentroCusto } from "../../dominio/normalizacao/centro-custo.ts";
import { normalizarNome } from "../../dominio/normalizacao/nome.ts";
import { normalizarCnpj } from "../../dominio/normalizacao/cnpj.ts";
import { normalizarVia } from "../../dominio/normalizacao/via.ts";
import { normalizarForma } from "../../dominio/normalizacao/forma.ts";

/** Os campos de um comprovante como vieram do arquivo, antes de normalizar. */
export type CamposBrutos = {
  protocolo?: string | undefined;
  data?: string | undefined;
  dataNormalizada?: string | null | undefined; // quando o leitor já converteu (largura fixa, Excel)
  valor?: string | undefined;
  valorEmCentavos?: number | null | undefined; // quando o leitor já converteu (largura fixa, Excel)
  fornecedor?: string | undefined;
  cnpj?: string | undefined;
  centroCusto?: string | undefined;
  forma?: string | undefined;
  conta?: string | undefined;
  via?: string | undefined;
  viaNumero?: number | undefined; // quando o layout já diz a via (XML)
};

/**
 * Normaliza os campos brutos e registra um defeito para cada campo que virou null
 * tendo algum texto. A conta bancária nunca vai para o defeito nem para o registro:
 * só os 4 últimos dígitos (regra 4).
 */
export function montarComprovante(
  bruto: CamposBrutos,
  local: { arquivo: string; posicao: string },
  janela: JanelaDeAnos,
  defeitos: Defeito[],
): Comprovante {
  const defeito = (campo: string, original: string | undefined, motivo: string): void => {
    defeitos.push({ ...local, campo, original: original ?? "", motivo });
  };
  const conferir = <T>(campo: string, original: string | undefined, valor: T | null, motivo: string): T | null => {
    if (valor === null && original !== undefined && original.trim() !== "") defeito(campo, original, motivo);
    if (valor === null && (original === undefined || original.trim() === "")) defeito(campo, "", `${campo} em branco`);
    return valor;
  };

  const protocolo = conferir("protocolo", bruto.protocolo, normalizarProtocolo(bruto.protocolo), "protocolo fora do formato");
  const data =
    bruto.dataNormalizada !== undefined
      ? conferir("data", bruto.data, bruto.dataNormalizada, "data ilegível ou fora da janela de anos")
      : conferir("data", bruto.data, normalizarData(bruto.data, janela), "data ilegível ou fora da janela de anos");
  const centavos = bruto.valorEmCentavos !== undefined ? bruto.valorEmCentavos : normalizarValor(bruto.valor);
  // R$ 0,00 não é pagamento: é o valor que falta, como o negativo (D17). Vira null, e o pagamento fica incerto (D18).
  const valor =
    centavos === 0
      ? conferir("valor", bruto.valor ?? "0", null, "valor zerado")
      : conferir("valor", bruto.valor, centavos, "valor ilegível ou negativo");
  const cnpj = conferir("cnpj", bruto.cnpj, normalizarCnpj(bruto.cnpj), "CNPJ sem 14 dígitos");
  const fornecedorNormalizado = conferir("fornecedor", bruto.fornecedor, normalizarNome(bruto.fornecedor), "fornecedor em branco");

  // Centro de custo: em branco é AUSENTE, não defeito de leitura (D15); vira null sem registro aqui.
  const centroCusto = normalizarCentroCusto(bruto.centroCusto);
  const via = bruto.viaNumero ?? normalizarVia(bruto.via);
  if (via === null && bruto.via !== undefined && bruto.via.trim() !== "") defeito("via", bruto.via, "via ilegível");

  return {
    protocolo,
    fornecedor: bruto.fornecedor?.trim() || null,
    fornecedorNormalizado,
    cnpj,
    data,
    valor,
    centroCusto,
    forma: normalizarForma(bruto.forma),
    contaFinal: quatroUltimosDigitos(bruto.conta),
    via,
    ...local,
  };
}

/** Só os 4 últimos dígitos da conta (regra 4). Código de barras não entra: é omitido. */
export function quatroUltimosDigitos(conta: string | undefined): string | null {
  if (conta === undefined) return null;
  const digitos = conta.replace(/\D/g, "");
  if (digitos.length < 4 || digitos.length > 20) return null; // vazio, ou código de barras
  return digitos.slice(-4);
}
