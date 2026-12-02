"use server";

import { and, eq, isNull, ne } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { claim, parte, registro } from "@/db/schema";
import { inserirNotificacoes, notificar, obterIdsDaGom, type NovaNotificacao } from "@/lib/notificacoes";
import { obterUsuarioAtual } from "@/lib/sessao";

type ResultadoPedido = { ok: true } | { ok: false; erro: string };

// === Seção: Pedir um item sem dono ("Quero esse") ===
// Só joiners logados. Não dá para desistir depois; a GOM confirma por ordem dos pedidos.
export async function pedirItemSemDono(
  registroId: number,
  parteId: number | null = null,
): Promise<ResultadoPedido> {
  const usuario = await obterUsuarioAtual();
  if (!usuario) return { ok: false, erro: "Entre na sua conta para pedir um item." };
  if (!Number.isInteger(registroId)) return { ok: false, erro: "Item inválido." };

  let nomeItem = "";
  if (parteId !== null) {
    const [p] = await db
      .select({ userId: parte.userId, membro: parte.membro, nome: registro.nome })
      .from(parte)
      .innerJoin(registro, eq(parte.registroId, registro.id))
      .where(and(eq(parte.id, parteId), eq(parte.registroId, registroId)));
    if (!p || p.userId !== null) return { ok: false, erro: "Esse item não está mais sem dono." };
    nomeItem = p.membro ? `${p.nome} (${p.membro})` : p.nome;
  } else {
    const [item] = await db
      .select({ semDono: registro.semDono, nome: registro.nome })
      .from(registro)
      .where(eq(registro.id, registroId));
    if (!item?.semDono) return { ok: false, erro: "Esse item não está mais sem dono." };
    nomeItem = item.nome;
  }

  const filtroParte = parteId !== null ? eq(claim.parteId, parteId) : isNull(claim.parteId);
  const [jaPediu] = await db
    .select({ id: claim.id })
    .from(claim)
    .where(and(eq(claim.registroId, registroId), filtroParte, eq(claim.userId, usuario.id), eq(claim.status, "pedido")));

  if (!jaPediu) {
    await db.insert(claim).values({ registroId, parteId, userId: usuario.id });
    const gom = await obterIdsDaGom();
    await notificar(
      gom.map((userId) => ({
        userId,
        tipo: "claim_pedido",
        texto: `@${usuario.user} pediu o item sem dono ${nomeItem}.`,
        link: "/sem-dono",
      })),
    );
  }

  refresh();
  return { ok: true };
}

// === Seção: Dar um item sem dono (só a GOM) ===
// O item (ou a parte do set) passa a ser da pessoa; esse pedido é aceito e os outros são recusados.
export async function darItemSemDono(
  registroId: number,
  userId: string,
  parteId: number | null = null,
): Promise<ResultadoPedido> {
  const usuario = await obterUsuarioAtual();
  if (usuario?.papel !== "admin") return { ok: false, erro: "Só a GOM pode dar itens." };
  if (!Number.isInteger(registroId) || !userId) return { ok: false, erro: "Escolha um joiner." };

  const filtroParte = parteId !== null ? eq(claim.parteId, parteId) : isNull(claim.parteId);

  const [pedido] = await db
    .select({ id: claim.id })
    .from(claim)
    .where(and(eq(claim.registroId, registroId), filtroParte, eq(claim.userId, userId), eq(claim.status, "pedido")));
  if (!pedido) return { ok: false, erro: "Esse joiner não pediu o item." };

  const outros = await db
    .selectDistinct({ userId: claim.userId })
    .from(claim)
    .where(and(eq(claim.registroId, registroId), filtroParte, eq(claim.status, "pedido"), ne(claim.userId, userId)));

  if (parteId !== null) {
    const [p] = await db
      .select({ userId: parte.userId, membro: parte.membro, nome: registro.nome })
      .from(parte)
      .innerJoin(registro, eq(parte.registroId, registro.id))
      .where(and(eq(parte.id, parteId), eq(parte.registroId, registroId)));
    if (!p || p.userId !== null) return { ok: false, erro: "Esse item não está mais sem dono." };

    const nomeItem = p.membro ? `${p.nome} (${p.membro})` : p.nome;
    const avisos: NovaNotificacao[] = [
      {
        userId,
        tipo: "claim_aceito",
        texto: `Seu pedido de ${nomeItem} foi aceito. O item já está em Meus itens.`,
        link: "/meus-itens",
      },
      ...outros.map((outro): NovaNotificacao => ({
        userId: outro.userId,
        tipo: "claim_recusado",
        texto: `O item sem dono ${nomeItem} ficou com outra pessoa da fila.`,
        link: "/sem-dono",
      })),
    ];

    const restantesSemDono = await db
      .select({ id: parte.id })
      .from(parte)
      .where(and(eq(parte.registroId, registroId), isNull(parte.userId), ne(parte.id, parteId)));

    await db.batch([
      db.update(parte).set({ userId }).where(eq(parte.id, parteId)),
      ...(restantesSemDono.length === 0
        ? [db.update(registro).set({ semDono: false }).where(eq(registro.id, registroId))]
        : []),
      db.update(claim).set({ status: "aceito" }).where(eq(claim.id, pedido.id)),
      db
        .update(claim)
        .set({ status: "recusado" })
        .where(and(eq(claim.registroId, registroId), filtroParte, eq(claim.status, "pedido"), ne(claim.id, pedido.id))),
      inserirNotificacoes(avisos),
    ]);

    refresh();
    return { ok: true };
  }

  const [item] = await db
    .select({ semDono: registro.semDono, nome: registro.nome, preco: registro.precoSemDono, membro: registro.membro })
    .from(registro)
    .where(eq(registro.id, registroId));
  if (!item?.semDono) return { ok: false, erro: "Esse item não está mais sem dono." };

  const avisos: NovaNotificacao[] = [
    {
      userId,
      tipo: "claim_aceito",
      texto: `Seu pedido de ${item.nome} foi aceito. O item já está em Meus itens.`,
      link: "/meus-itens",
    },
    ...outros.map((outro): NovaNotificacao => ({
      userId: outro.userId,
      tipo: "claim_recusado",
      texto: `O item sem dono ${item.nome} ficou com outra pessoa da fila.`,
      link: "/sem-dono",
    })),
  ];

  await db.batch([
    db.insert(parte).values({ registroId, userId, membro: item.membro, venda: item.preco }),
    db.update(registro).set({ semDono: false }).where(eq(registro.id, registroId)),
    db.update(claim).set({ status: "aceito" }).where(eq(claim.id, pedido.id)),
    db
      .update(claim)
      .set({ status: "recusado" })
      .where(and(eq(claim.registroId, registroId), isNull(claim.parteId), eq(claim.status, "pedido"), ne(claim.id, pedido.id))),
    inserirNotificacoes(avisos),
  ]);

  refresh();
  return { ok: true };
}

// === Seção: Apagar o anúncio de um item sem dono (só a GOM) ===
export async function apagarItemSemDono(
  registroId: number,
  parteId: number | null = null,
): Promise<ResultadoPedido> {
  const usuario = await obterUsuarioAtual();
  if (usuario?.papel !== "admin") return { ok: false, erro: "Só a GOM pode apagar anúncios." };
  if (!Number.isInteger(registroId)) return { ok: false, erro: "Item inválido." };

  if (parteId !== null) {
    const [p] = await db
      .select({ userId: parte.userId, membro: parte.membro, nome: registro.nome })
      .from(parte)
      .innerJoin(registro, eq(parte.registroId, registro.id))
      .where(and(eq(parte.id, parteId), eq(parte.registroId, registroId)));
    if (!p || p.userId !== null) return { ok: false, erro: "Esse item não está mais sem dono." };

    const nomeItem = p.membro ? `${p.nome} (${p.membro})` : p.nome;
    const fila = await db
      .selectDistinct({ userId: claim.userId })
      .from(claim)
      .where(and(eq(claim.parteId, parteId), eq(claim.status, "pedido")));

    await db.delete(parte).where(and(eq(parte.id, parteId), isNull(parte.userId)));

    const restantesSemDono = await db
      .select({ id: parte.id })
      .from(parte)
      .where(and(eq(parte.registroId, registroId), isNull(parte.userId)));
    if (restantesSemDono.length === 0) {
      await db.update(registro).set({ semDono: false }).where(eq(registro.id, registroId));
    }

    await notificar(
      fila.map(({ userId }) => ({
        userId,
        tipo: "claim_recusado",
        texto: `O item sem dono ${nomeItem} saiu da lista.`,
        link: "/sem-dono",
      })),
    );
    refresh();
    return { ok: true };
  }

  const [item] = await db
    .select({ semDono: registro.semDono, nome: registro.nome })
    .from(registro)
    .where(eq(registro.id, registroId));
  if (!item?.semDono) return { ok: false, erro: "Esse item não está mais sem dono." };

  const fila = await db
    .selectDistinct({ userId: claim.userId })
    .from(claim)
    .where(and(eq(claim.registroId, registroId), isNull(claim.parteId), eq(claim.status, "pedido")));

  await db.delete(registro).where(and(eq(registro.id, registroId), eq(registro.semDono, true)));
  await notificar(
    fila.map(({ userId }) => ({
      userId,
      tipo: "claim_recusado",
      texto: `O item sem dono ${item.nome} saiu da lista.`,
      link: "/sem-dono",
    })),
  );
  refresh();
  return { ok: true };
}