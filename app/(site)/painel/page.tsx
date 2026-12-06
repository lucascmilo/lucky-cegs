import type { Metadata } from "next";
import { Suspense } from "react";
import EsqueletoPagina from "@/componentes/EsqueletoPagina";
import { obterJoiners } from "@/lib/caixasGom";
import { obterCaixasEmAndamento, obterProofsParaSubir, obterQuemFaltaPagar } from "@/lib/painel";
import { exigirGom } from "@/lib/sessao";
import TelaPainel from "./_painel/TelaPainel";

export const metadata: Metadata = {
  title: "Painel · Lucky Cegs",
};

// === Seção: Painel inicial da GOM ===
export default function PaginaPainel() {
  return (
    <Suspense fallback={<EsqueletoPagina tipo="cartoes" />}>
      <ConteudoPainel />
    </Suspense>
  );
}

// Só a GOM vê valores de todos os joiners
async function ConteudoPainel() {
  await exigirGom("/painel");
  const [devendo, caixas, proofs, joiners] = await Promise.all([
    obterQuemFaltaPagar(),
    obterCaixasEmAndamento(),
    obterProofsParaSubir(),
    obterJoiners(),
  ]);

  return <TelaPainel devendo={devendo} caixas={caixas} proofs={proofs} joiners={joiners} />;
}