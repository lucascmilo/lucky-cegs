// === Seção: Inter e taxa em lote ===
// A GOM informa um valor por unidade de cada categoria (e de cada álbum, pelo título). O inter e a taxa de cada parte
// viram a soma de quantidade × valor de tudo o que ela tem, então itens mistos somam as categorias em vez de sobrescrever.

// Valores em centavos, pela chave da categoria ("pc", "postcard", "smini", "itens" ou "album:<título>")
export type Unitarios = Record<string, number>;
export type UnitariosLote = { inter: Unitarios; taxa: Unitarios };

export const CATEGORIAS_LOTE = [
  { chave: "pc", rotulo: "Photocard" },
  { chave: "postcard", rotulo: "Postcard" },
  { chave: "smini", rotulo: "Smini" },
  { chave: "itens", rotulo: "Item" },
] as const;

export function chaveAlbum(titulo: string) {
  return `album:${titulo.trim().toLowerCase()}`;
}

export type QuantidadesParte = {
  nomeRegistro: string;
  qtdPc: number;
  qtdPostcard: number;
  qtdSmini: number;
  qtdItens: number;
  qtdAlbum: number;
};

function quantidadesPorChave(parte: QuantidadesParte): [string, number][] {
  const lista: [string, number][] = [
    ["pc", parte.qtdPc],
    ["postcard", parte.qtdPostcard],
    ["smini", parte.qtdSmini],
    ["itens", parte.qtdItens],
    [chaveAlbum(parte.nomeRegistro), parte.qtdAlbum],
  ];
  return lista.filter(([, qtd]) => qtd > 0);
}

// Novo valor da parte em centavos, ou null quando nenhum campo preenchido agora vale para ela (aí nada muda).
// Com o valor por unidade de todas as categorias da parte (o de agora ou o último lançado), soma tudo do zero.
// Se faltar o de alguma categoria, mantém o valor atual e só troca a parte das categorias preenchidas agora.
export function calcularValorParte(
  parte: QuantidadesParte,
  novos: Unitarios,
  anteriores: Unitarios,
  atualCentavos: number | null,
): number | null {
  const itens = quantidadesPorChave(parte);
  if (!itens.some(([chave]) => chave in novos)) return null;

  if (itens.every(([chave]) => chave in novos || chave in anteriores)) {
    return itens.reduce((soma, [chave, qtd]) => soma + qtd * (novos[chave] ?? anteriores[chave]), 0);
  }
  const ajuste = itens.reduce(
    (soma, [chave, qtd]) => (chave in novos ? soma + qtd * (novos[chave] - (anteriores[chave] ?? 0)) : soma),
    0,
  );
  return Math.max(0, (atualCentavos ?? 0) + ajuste);
}
