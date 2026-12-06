"use server";

import { eq } from "drizzle-orm";
import { refresh } from "next/cache";
import { db } from "@/db";
import { feedback } from "@/db/schema";
import { cloudinary } from "@/lib/cloudinaryServidor";
import { obterUsuarioAtual } from "@/lib/sessao";

type Resultado = { ok: true } | { ok: false; erro: string };

const PASTA_FOTOS = "feedbacks/";

async function ehGom() {
  return (await obterUsuarioAtual())?.papel === "admin";
}

// === Seção: Adicionar ===
export async function adicionarFeedback(fotoId: string): Promise<Resultado> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode adicionar feedbacks." };
  if (typeof fotoId !== "string" || !fotoId.startsWith(PASTA_FOTOS)) {
    return { ok: false, erro: "Essa imagem não vale. Envie de novo." };
  }

  await db.insert(feedback).values({ fotoId });
  refresh();
  return { ok: true };
}

// === Seção: Excluir ===
export async function excluirFeedback(id: number): Promise<Resultado> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode excluir feedbacks." };
  if (!Number.isInteger(id)) return { ok: false, erro: "Esse feedback não existe mais." };

  const [excluido] = await db.delete(feedback).where(eq(feedback.id, id)).returning({ fotoId: feedback.fotoId });
  // Se o Cloudinary falhar, o mural continua certo: só sobra uma imagem guardada
  if (excluido) await cloudinary.uploader.destroy(excluido.fotoId).catch(() => undefined);
  refresh();
  return { ok: true };
}
