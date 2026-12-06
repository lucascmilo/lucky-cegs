import { desc } from "drizzle-orm";
import { db } from "@/db";
import { feedback } from "@/db/schema";
import { formatarData } from "@/lib/formatacao";

export type Feedback = {
  id: number;
  // Sem @; null = anônimo
  autor: string | null;
  texto: string | null;
  fotoId: string | null;
  data: string;
};

// === Seção: Feedbacks, do mais novo para o mais antigo ===
export async function obterFeedbacks(): Promise<Feedback[]> {
  const linhas = await db.select().from(feedback).orderBy(desc(feedback.criadoEm), desc(feedback.id));
  return linhas.map(({ criadoEm, ...resto }) => ({ ...resto, data: formatarData(criadoEm) }));
}
