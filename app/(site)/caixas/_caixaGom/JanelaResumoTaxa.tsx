"use client";

import { useEffect, useState } from "react";
import { IconeBaixar, IconeCopiar } from "@/componentes/Icones";
import JanelaGom from "@/componentes/JanelaGom";
import { baixarResumo } from "@/lib/resumoTaxa";

type PropsJanelaResumoTaxa = {
  nomeCaixa: string;
  texto: string;
  aoFechar: () => void;
};

// === Seção: Janela "Resumo p/ taxa" ===
// Mostra o texto para conferir; o .txt só baixa no botão "Baixar .txt"
export default function JanelaResumoTaxa({ nomeCaixa, texto, aoFechar }: PropsJanelaResumoTaxa) {
  const [copiado, setCopiado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!copiado) return;
    const tempo = setTimeout(() => setCopiado(false), 1800);
    return () => clearTimeout(tempo);
  }, [copiado]);

  async function copiar() {
    try {
      await navigator.clipboard.writeText(texto);
      setErro(null);
      setCopiado(true);
    } catch {
      setErro("Não deu para copiar. Selecione o texto e copie manualmente.");
    }
  }

  return (
    <JanelaGom
      titulo="RESUMO P/ TAXA"
      className="resumoTaxa"
      ocupado={false}
      alterado={false}
      erros={null}
      erroGeral={erro}
      rotuloEnviar={null}
      aoFechar={aoFechar}
      aoEnviar={() => {}}
    >
      <pre className="resumoTaxa__texto" tabIndex={0} aria-label={`Resumo p/ taxa da ${nomeCaixa}`}>
        {texto}
      </pre>
      <div className="resumoTaxa__acoes">
        <button type="button" className="botao botao__rosa resumoTaxa__botao" onClick={copiar}>
          <IconeCopiar tamanho={16} aria-hidden="true" />
          <span aria-live="polite">{copiado ? "Copiado!" : "Copiar texto"}</span>
        </button>
        <button
          type="button"
          className="botao botao__contorno resumoTaxa__botao"
          onClick={() => baixarResumo(nomeCaixa, texto)}
        >
          <IconeBaixar tamanho={16} aria-hidden="true" />
          Baixar .txt
        </button>
      </div>
    </JanelaGom>
  );
}
