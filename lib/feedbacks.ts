import { desc } from "drizzle-orm";
import { db } from "@/db";
import { feedback } from "@/db/schema";

export type Feedback = { id: number; fotoId: string };

// === Seção: Feedbacks, do mais novo para o mais antigo ===
export async function obterFeedbacks(): Promise<Feedback[]> {
  return db
    .select({ id: feedback.id, fotoId: feedback.fotoId })
    .from(feedback)
    .orderBy(desc(feedback.criadoEm), desc(feedback.id));
}
