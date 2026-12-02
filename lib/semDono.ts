import { and, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { db } from "@/db";
import { caixa, claim, parte, registro } from "@/db/schema";
import { etapaItemNaCaixa, type EtapaItem } from "@/lib/etapas";

// === Seção: Tipos ===
export type ItemSemDono = {
  chave: string;
  id: number;
  parteId: number | null;
  nome: string;
  grupo: string | null;
  membro: string | null;
  situacao: EtapaItem;
  fotoId: string | null;
  proofWhId: string | null;
  preco: number | null;
  nomeCaixa: string;
  // O joiner atual já pediu este item e a GOM ainda não respondeu
  pedidoEnviado: boolean;
};

// === Seção: Texto embaixo do preço ===
// O que ainda falta pagar além do preço depende de onde o item está
export function textoCustosExtras(situacao: EtapaItem) {
  if (situacao === "casa_gom") return "+ frete nacional";
  if (situacao === "otw" || situacao === "brasil") return "+ frete e taxa";
  return "+ fretes e taxa";
}

// === Seção: Itens sem dono ===
// Todos os itens individuais sem dono e cada parte sem dono de um set (com valor individual)
export async function obterItensSemDono(userId: string | null): Promise<ItemSemDono[]> {
  const [individuais, partesLivres] = await Promise.all([
    db
      .select({
        id: registro.id,
        nome: registro.nome,
        grupo: registro.grupo,
        membro: registro.membro,
        situacao: registro.situacao,
        fotoId: registro.fotoId,
        proofWhId: registro.proofWhId,
        preco: registro.precoSemDono,
        nomeCaixa: caixa.nome,
        situacaoCaixa: caixa.situacao,
        caixaCriadaEm: caixa.criadaEm,
      })
      .from(registro)
      .innerJoin(caixa, eq(registro.caixaId, caixa.id))
      .where(
        and(
          eq(registro.semDono, true),
          eq(registro.tipo, "individual"),
          sql`not exists (select 1 from ${claim} where ${claim.registroId} = ${registro.id} and ${claim.parteId} is null and ${claim.status} = 'aceito')`,
        ),
      )
      .orderBy(desc(caixa.criadaEm), registro.id),

    db
      .select({
        id: registro.id,
        parteId: parte.id,
        nome: registro.nome,
        grupo: registro.grupo,
        membro: parte.membro,
        situacao: registro.situacao,
        fotoId: registro.fotoId,
        proofWhId: registro.proofWhId,
        preco: parte.venda,
        nomeCaixa: caixa.nome,
        situacaoCaixa: caixa.situacao,
        caixaCriadaEm: caixa.criadaEm,
      })
      .from(parte)
      .innerJoin(registro, eq(parte.registroId, registro.id))
      .innerJoin(caixa, eq(registro.caixaId, caixa.id))
      .where(
        and(
          isNull(parte.userId),
          sql`not exists (select 1 from ${claim} where ${claim.parteId} = ${parte.id} and ${claim.status} = 'aceito')`,
        ),
      )
      .orderBy(desc(caixa.criadaEm), registro.id, parte.id),
  ]);

  const todos = [
    ...individuais.map((item) => ({ ...item, parteId: null as number | null, chave: `r-${item.id}` })),
    ...partesLivres.map((item) => ({ ...item, chave: `p-${item.parteId}` })),
  ].sort(
    (a, b) =>
      b.caixaCriadaEm.getTime() - a.caixaCriadaEm.getTime() ||
      a.id - b.id ||
      (a.parteId ?? 0) - (b.parteId ?? 0),
  );

  if (todos.length === 0) return [];

  // Pedidos do joiner que ainda esperam resposta da GOM
  const pedidos = userId
    ? await db
        .select({ registroId: claim.registroId, parteId: claim.parteId })
        .from(claim)
        .where(
          and(
            eq(claim.userId, userId),
            eq(claim.status, "pedido"),
            inArray(
              claim.registroId,
              [...new Set(todos.map((item) => item.id))],
            ),
          ),
        )
    : [];

  const pedidosEnviados = new Set(
    pedidos.map((p) => (p.parteId ? `p-${p.parteId}` : `r-${p.registroId}`)),
  );

  return todos.map(({ situacaoCaixa, caixaCriadaEm: _, ...item }) => ({
    ...item,
    situacao: etapaItemNaCaixa(item.situacao, situacaoCaixa),
    preco: item.preco === null ? null : Number(item.preco),
    pedidoEnviado: pedidosEnviados.has(item.chave),
  }));
}