import { formatarReais } from "@/lib/formatacao";
import { formatarPeso, type Categoria, type Quantidades, type RegistroGom } from "@/lib/planilhaCaixa";

// Texto curto para calcular a taxa da caixa: totais por categoria, álbuns e itens pelo nome e uma linha por comprador.
// Só leva o que a conta precisa: nada de valores de venda, compra, pagamentos ou ids.

// === Seção: Categorias oficiais, na ordem do resumo ===
const CATEGORIAS_TAXA: [Categoria, string][] = [
  ["pc", "photocard"],
  ["postcard", "postcard"],
  ["smini", "smini"],
  ["itens", "item"],
  ["album", "album"],
];

const SEM_DONO = "sem dono";
const AVISO_SEM_PESO = " (há itens sem peso)";

// === Seção: Peso em gramas ===
const formatadorGramas = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 });

function gramas(kg: number) {
  return `${formatadorGramas.format(kg * 1000)}g`;
}

// Categorias com quantidade no item. O peso é do item inteiro: só dá para pôr numa categoria quando ele tem uma só.
function categoriasDe(registro: RegistroGom) {
  return CATEGORIAS_TAXA.filter(([id]) => registro.quantidades[id] > 0);
}

function descreverOutras(registro: RegistroGom, menos: Categoria) {
  return categoriasDe(registro)
    .filter(([id]) => id !== menos)
    .map(([id, rotulo]) => `${registro.quantidades[id]} ${rotulo}`)
    .join(", ");
}

function linhaPeso(itens: RegistroGom[]) {
  const total = itens.reduce((t, r) => t + (r.pesoKg ?? 0), 0);
  return `Peso total: ${gramas(total)}${itens.some((r) => r.pesoKg === null) ? AVISO_SEM_PESO : ""}`;
}

// === Seção: Álbuns, com peso unitário e subtotal ===
// Um álbum só tem peso próprio quando o item é só de álbuns; num item misto (ex.: set com photocards) o peso é do conjunto
function linhasAlbuns(registros: RegistroGom[]) {
  type Album = { nome: string; qtd: number; kg: number; qtdComPeso: number; semPeso: boolean; misto: string[] };
  const albuns = new Map<string, Album>();
  for (const r of registros) {
    const qtd = r.quantidades.album;
    if (qtd <= 0) continue;
    const chave = r.nome.trim().toLowerCase();
    const album = albuns.get(chave) ?? { nome: r.nome.trim(), qtd: 0, kg: 0, qtdComPeso: 0, semPeso: false, misto: [] };
    album.qtd += qtd;
    if (categoriasDe(r).length > 1) {
      album.misto.push(`pesado junto com ${descreverOutras(r, "album")}: ${r.pesoKg === null ? "sem peso" : gramas(r.pesoKg)}`);
    } else if (r.pesoKg === null) album.semPeso = true;
    else {
      album.kg += r.pesoKg;
      album.qtdComPeso += qtd;
    }
    albuns.set(chave, album);
  }
  if (albuns.size === 0) return [];

  const lista = [...albuns.values()];
  const geral = lista.reduce((t, a) => t + a.kg, 0);
  const incompleto = lista.some((a) => a.semPeso || a.misto.length > 0);
  const linhas = lista.map((album) => {
    const detalhes = [];
    if (album.qtdComPeso > 0) {
      detalhes.push(`Unitário: ${gramas(album.kg / album.qtdComPeso)}`);
      if (album.qtdComPeso > 1) detalhes.push(`Subtotal: ${gramas(album.kg)}`);
    }
    detalhes.push(...album.misto);
    if (album.semPeso) detalhes.push("sem peso cadastrado");
    return `- ${album.nome}: ${album.qtd}x | ${detalhes.join(" | ")}`;
  });
  return ["", `ÁLBUNS (Peso geral: ${gramas(geral)})${incompleto ? AVISO_SEM_PESO : ""}`, ...linhas];
}

// Soma por nome, mantendo a ordem em que aparecem na caixa
function somarPorNome(lista: { nome: string; qtd: number }[]) {
  const total = new Map<string, { nome: string; qtd: number }>();
  for (const { nome, qtd } of lista) {
    if (qtd <= 0) continue;
    const chave = nome.trim().toLowerCase();
    const atual = total.get(chave);
    if (atual) atual.qtd += qtd;
    else total.set(chave, { nome: nome.trim(), qtd });
  }
  return [...total.values()];
}

function listaComQuantidade(titulo: string, itens: { nome: string; qtd: number }[]) {
  if (itens.length === 0) return [];
  return ["", titulo, ...itens.map(({ nome, qtd }) => `- ${nome}: ${qtd}x`)];
}

// === Seção: Texto do resumo ===
export function montarResumoTaxa(nomeCaixa: string, registros: RegistroGom[]) {
  const linhas = [`RESUMO P/ TAXA · ${nomeCaixa}`];

  const pesos = registros.filter((r) => r.pesoKg !== null);
  if (pesos.length > 0) linhas.push(`Peso total: ${formatarPeso(pesos.reduce((t, r) => t + (r.pesoKg ?? 0), 0))}`);

  const taxas = registros.flatMap((r) => r.partes).filter((p) => p.taxa !== null);
  if (taxas.length > 0) linhas.push(`Taxa total: ${formatarReais(taxas.reduce((t, p) => t + (p.taxa ?? 0), 0))}`);

  // Totais da caixa (contam também o que está sem dono). O peso de cada categoria soma os itens que só têm ela;
  // os itens com mais de uma categoria ficam numa linha à parte, para a soma das linhas bater com o peso total.
  const mistos = registros.filter((r) => categoriasDe(r).length > 1);
  linhas.push("", "POR CATEGORIA");
  for (const [id, rotulo] of CATEGORIAS_TAXA) {
    const quantidade = registros.reduce((t, r) => t + r.quantidades[id], 0);
    const so = registros.filter((r) => categoriasDe(r).length === 1 && r.quantidades[id] > 0);
    const emMistos = mistos.some((r) => r.quantidades[id] > 0) ? " (+ itens mistos)" : "";
    linhas.push(`${rotulo}: ${quantidade}x | ${linhaPeso(so)}${emMistos}`);
  }
  if (mistos.length > 0) {
    linhas.push(`itens mistos (mais de uma categoria): ${mistos.length} ${mistos.length === 1 ? "item" : "itens"} | ${linhaPeso(mistos)}`);
  }

  linhas.push(
    ...linhasAlbuns(registros),
    ...listaComQuantidade("ITENS", somarPorNome(registros.map((r) => ({ nome: r.nome, qtd: r.quantidades.itens })))),
  );

  // === Seção: Uma linha por comprador ===
  const compradores = new Map<string, { quantidades: Quantidades; albuns: { nome: string; qtd: number }[] }>();
  for (const r of registros) {
    for (const parte of r.partes) {
      const quem = parte.user ? `@${parte.user}` : SEM_DONO;
      const atual = compradores.get(quem) ?? { quantidades: { pc: 0, postcard: 0, smini: 0, album: 0, itens: 0 }, albuns: [] };
      for (const [id] of CATEGORIAS_TAXA) atual.quantidades[id] += parte.quantidades[id];
      atual.albuns.push({ nome: r.nome, qtd: parte.quantidades.album });
      compradores.set(quem, atual);
    }
  }

  if (compradores.size > 0) {
    linhas.push("", "POR COMPRADOR");
    // Compradores em ordem alfabética; o que está sem dono fica por último
    const ordem = [...compradores.keys()].sort((a, b) =>
      a === SEM_DONO ? 1 : b === SEM_DONO ? -1 : a.localeCompare(b, "pt-BR"),
    );
    for (const quem of ordem) {
      const { quantidades, albuns } = compradores.get(quem)!;
      const partes = CATEGORIAS_TAXA.filter(([id]) => quantidades[id] > 0).map(([id, rotulo]) => {
        if (id !== "album") return `${quantidades[id]} ${rotulo}`;
        const nomes = somarPorNome(albuns).map(({ nome, qtd }) => (qtd > 1 ? `${nome} ${qtd}x` : nome));
        return `${quantidades[id]} ${rotulo} (${nomes.join(", ")})`;
      });
      linhas.push(`- ${quem}: ${partes.length > 0 ? partes.join(", ") : "sem quantidades"}`);
    }
  }

  return linhas.join("\n") + "\n";
}

// === Seção: Arquivo .txt ===
export function nomeArquivoResumo(nomeCaixa: string) {
  const base = nomeCaixa
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `resumo-taxa-${base || "caixa"}.txt`;
}

// Baixa no navegador; quebras de linha do Windows para abrir certo no Bloco de Notas
export function baixarResumo(nomeCaixa: string, texto: string) {
  const arquivo = new Blob([texto.replace(/\n/g, "\r\n")], { type: "text/plain;charset=utf-8" });
  const endereco = URL.createObjectURL(arquivo);
  const link = document.createElement("a");
  link.href = endereco;
  link.download = nomeArquivoResumo(nomeCaixa);
  link.click();
  setTimeout(() => URL.revokeObjectURL(endereco), 1000);
}
