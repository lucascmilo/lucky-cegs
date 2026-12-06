"use server";

import { eq, inArray } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { feedback } from "@/db/schema";
import { cloudinary } from "@/lib/cloudinaryServidor";
import { PADRAO_USER, TAMANHO_MAXIMO_FEEDBACK } from "@/lib/configuracoes";
import { obterUsuarioAtual } from "@/lib/sessao";

type Resultado = { ok: true } | { ok: false; erro: string; erros: Record<string, string> };
type DadosFeedback = { autor: string; texto: string; fotoId: string | null };

const PASTA_FOTOS = "feedbacks/";

function falha(erro: string, erros: Record<string, string> = {}): Resultado {
  return { ok: false, erro, erros };
}

async function ehGom() {
  return (await obterUsuarioAtual())?.papel === "admin";
}

// === Seção: Adicionar (sem id) ou editar um feedback ===
export async function salvarFeedback(id: number | null, dados: DadosFeedback): Promise<Resultado> {
  if (!(await ehGom())) return falha("Só a GOM pode mexer nos feedbacks.");

  const autor = String(dados.autor ?? "").trim().replace(/^@/, "").toLowerCase() || null;
  const texto = String(dados.texto ?? "").trim() || null;
  const fotoId = dados.fotoId ? String(dados.fotoId) : null;

  if (autor && !PADRAO_USER.test(autor)) {
    return falha("Confira o campo marcado.", { autor: "Use o @ do twitter: letras, números ou _." });
  }
  if (!texto && !fotoId) {
    return falha("Confira o campo marcado.", { texto: "Escreva o feedback ou coloque um print." });
  }
  if (texto && texto.length > TAMANHO_MAXIMO_FEEDBACK) {
    return falha("Confira o campo marcado.", { texto: `Use até ${TAMANHO_MAXIMO_FEEDBACK} caracteres.` });
  }
  if (fotoId && !fotoId.startsWith(PASTA_FOTOS)) return falha("Essa foto não vale. Envie de novo.");

  if (id === null) {
    await db.insert(feedback).values({ autor, texto, fotoId });
  } else {
    const [antes] = Number.isInteger(id)
      ? await db.select({ fotoId: feedback.fotoId }).from(feedback).where(eq(feedback.id, id))
      : [];
    if (!antes) return falha("Esse feedback não existe mais.");
    await db.update(feedback).set({ autor, texto, fotoId }).where(eq(feedback.id, id));
    if (antes.fotoId && antes.fotoId !== fotoId) await apagarFotos([antes.fotoId]);
  }

  refresh();
  return { ok: true };
}

// === Seção: Excluir ===
export async function excluirFeedback(id: number): Promise<Resultado> {
  if (!(await ehGom())) return falha("Só a GOM pode excluir feedbacks.");
  if (!Number.isInteger(id)) return falha("Esse feedback não existe mais.");

  const [excluido] = await db.delete(feedback).where(eq(feedback.id, id)).returning({ fotoId: feedback.fotoId });
  if (excluido?.fotoId) await apagarFotos([excluido.fotoId]);
  refresh();
  return { ok: true };
}

// === Seção: Fotos que subiram mas não ficaram em nenhum feedback ===
export async function descartarFotosFeedback(ids: string[]): Promise<void> {
  if (!(await ehGom())) return;
  const validas = ids.filter((id) => typeof id === "string" && id.startsWith(PASTA_FOTOS)).slice(0, 10);
  if (validas.length === 0) return;
  const usadas = await db.select({ fotoId: feedback.fotoId }).from(feedback).where(inArray(feedback.fotoId, validas));
  const emUso = new Set(usadas.map((linha) => linha.fotoId));
  await apagarFotos(validas.filter((id) => !emUso.has(id)));
}

// Se o Cloudinary falhar, o mural continua certo: só sobra uma foto guardada
async function apagarFotos(ids: string[]) {
  await Promise.all(ids.map((id) => cloudinary.uploader.destroy(id).catch(() => undefined)));
}
