"use client";

import { useJanelaAberta } from "@/lib/useJanela";
import JanelaCaixa from "./JanelaCaixa";

// === Seção: "+ Nova caixa" quando ainda não existe nenhuma caixa ===
export default function BotaoNovaCaixa() {
  const { janela, vez, abrir, fechar } = useJanelaAberta("sem-caixas", { nova: "novaCaixa" });
  return (
    <>
      <button type="button" className="botao botao__rosa" onClick={() => abrir("novaCaixa")}>
        + Nova caixa
      </button>
      {janela && <JanelaCaixa key={vez} caixas={[]} aoFechar={fechar} />}
    </>
  );
}
