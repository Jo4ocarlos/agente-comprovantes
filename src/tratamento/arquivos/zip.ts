import { inflateRawSync } from "node:zlib";

const ASSINATURA_FIM = 0x06054b50; // fim do diretório central
const ASSINATURA_CENTRAL = 0x02014b50; // entrada do diretório central
const ASSINATURA_LOCAL = 0x04034b50; // cabeçalho local de cada arquivo

/**
 * Lê um arquivo .zip e devolve o conteúdo de cada arquivo interno, pelo nome.
 *
 * Basta para o .xlsx, que é um zip de arquivos XML. Usa só o zlib do Node:
 * aceita os métodos "guardado" (0) e "deflate" (8), sem zip64 nem criptografia.
 */
export function lerZip(bytes: Uint8Array): Map<string, Uint8Array> {
  const dados = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const fim = acharFimDoDiretorio(dados);
  const totalDeEntradas = dados.getUint16(fim + 10, true);
  let posicao = dados.getUint32(fim + 16, true);

  const arquivos = new Map<string, Uint8Array>();
  for (let i = 0; i < totalDeEntradas; i++) {
    if (dados.getUint32(posicao, true) !== ASSINATURA_CENTRAL) throw new Error("zip: diretório central inválido");
    const metodo = dados.getUint16(posicao + 10, true);
    const tamanhoComprimido = dados.getUint32(posicao + 20, true);
    const tamanhoNome = dados.getUint16(posicao + 28, true);
    const tamanhoExtra = dados.getUint16(posicao + 30, true);
    const tamanhoComentario = dados.getUint16(posicao + 32, true);
    const inicioLocal = dados.getUint32(posicao + 42, true);
    const nome = new TextDecoder().decode(bytes.subarray(posicao + 46, posicao + 46 + tamanhoNome));

    if (dados.getUint32(inicioLocal, true) !== ASSINATURA_LOCAL) throw new Error(`zip: cabeçalho local inválido em ${nome}`);
    const inicioDados = inicioLocal + 30 + dados.getUint16(inicioLocal + 26, true) + dados.getUint16(inicioLocal + 28, true);
    const comprimido = bytes.subarray(inicioDados, inicioDados + tamanhoComprimido);

    if (metodo === 0) arquivos.set(nome, comprimido);
    else if (metodo === 8) arquivos.set(nome, new Uint8Array(inflateRawSync(comprimido)));
    else throw new Error(`zip: método de compressão ${metodo} não suportado em ${nome}`);

    posicao += 46 + tamanhoNome + tamanhoExtra + tamanhoComentario;
  }
  return arquivos;
}

function acharFimDoDiretorio(dados: DataView): number {
  // O registro de fim tem 22 bytes, mais um comentário de até 65.535 bytes.
  const limite = Math.max(0, dados.byteLength - 22 - 65_535);
  for (let i = dados.byteLength - 22; i >= limite; i--) {
    if (dados.getUint32(i, true) === ASSINATURA_FIM) return i;
  }
  throw new Error("zip: fim do diretório central não encontrado");
}
