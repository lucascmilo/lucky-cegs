// === Seção: Nome da caixa ===
// O nome é sempre "Caixa <número> <origem>". O número aceita pontos, traços, barras e espaços (ex.: 5.1, 5-2, 5/A).

const PADRAO_NOME = /^caixa\s+(.+?)\s+([a-z]{2})$/i;
const PADRAO_NUMERO = /^(?=.*\d)[0-9a-z][0-9a-z./ -]{0,19}$/i;
export const ERRO_NUMERO_CAIXA = "Use o número da caixa, como 7 ou 5.1.";

// Tira o "Caixa" e a origem se vierem junto (ex.: "Caixa 5.1 JP" vira "5.1") e junta espaços repetidos
export function limparNumeroCaixa(texto: string, sigla: string) {
  return texto
    .trim()
    .replace(/^caixa\s+/i, "")
    .replace(new RegExp(`\\s+${sigla}$`, "i"), "")
    .replace(/\s+/g, " ")
    .trim();
}

export function numeroCaixaValido(numero: string) {
  return PADRAO_NUMERO.test(numero);
}

// "Caixa 5.1 JP" → { numero: "5.1", sigla: "JP" }
export function lerNomeCaixa(nome: string) {
  const partes = PADRAO_NOME.exec(nome.trim());
  return partes ? { numero: partes[1], sigla: partes[2].toUpperCase() } : null;
}

// Números do nome para ordenar: "Caixa 5.10 JP" → [5, 10], que vem depois de [5, 2]
export function numerosDoNome(nome: string) {
  return (nome.match(/\d+/g) ?? []).map(Number);
}

export function compararNumeros(a: number[], b: number[]) {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    if (a[i] === undefined) return -1;
    if (b[i] === undefined) return 1;
    if (a[i] !== b[i]) return a[i] - b[i];
  }
  return 0;
}
