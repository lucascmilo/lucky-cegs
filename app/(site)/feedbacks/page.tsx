import type { Metadata } from "next";
import { Suspense } from "react";
import EsqueletoPagina from "@/componentes/EsqueletoPagina";
import { obterFeedbacks } from "@/lib/feedbacks";
import { textoDoParametro } from "@/lib/navegacao";
import { obterUsuarioAtual } from "@/lib/sessao";
import TelaFeedbacks from "./_feedbacks/TelaFeedbacks";
import TelaFeedbacksGom from "./_feedbacks/TelaFeedbacksGom";

export const metadata: Metadata = {
  title: "Feedbacks · Lucky Cegs",
  description: "O que os joiners contam das caixas da LUCKY CEGS.",
};

// === Seção: Página de feedbacks ===
// Qualquer pessoa lê o mural; só a GOM adiciona, edita e exclui.
export default function PaginaFeedbacks(props: PageProps<"/feedbacks">) {
  return (
    <Suspense fallback={<EsqueletoPagina tipo="cartoes" />}>
      <ConteudoFeedbacks {...props} />
    </Suspense>
  );
}

async function ConteudoFeedbacks({ searchParams }: PageProps<"/feedbacks">) {
  const [usuario, feedbacks, parametros] = await Promise.all([
    obterUsuarioAtual(),
    obterFeedbacks(),
    searchParams,
  ]);
  const mostrar = Number(textoDoParametro(parametros.mostrar)) || 0;

  return usuario?.papel === "admin" ? (
    <TelaFeedbacksGom feedbacks={feedbacks} mostrar={mostrar} />
  ) : (
    <TelaFeedbacks feedbacks={feedbacks} mostrar={mostrar} />
  );
}
