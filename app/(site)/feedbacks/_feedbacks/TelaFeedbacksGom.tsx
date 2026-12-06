"use client";

import { useRef, useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import AvisoVazio from "@/componentes/AvisoVazio";
import { IconeLixeira } from "@/componentes/Icones";
import JanelaConfirmar from "@/componentes/JanelaConfirmar";
import { chamar } from "@/lib/conexao";
import { conferirFoto, enviarFoto } from "@/lib/envioFoto";
import type { Feedback } from "@/lib/feedbacks";
import { useAvisoAoSair } from "@/lib/useAvisoAoSair";
import registroRiso from "@/public/imagens/registro-riso.png";
import { adicionarFeedback, excluirFeedback } from "../acoes";
import FaixaFeedbacks from "./FaixaFeedbacks";
import MuralFeedbacks from "./MuralFeedbacks";
import "@/estilos/paginas/Feedbacks.css";

const PASTA = "feedbacks";

// === Seção: Feedbacks da GOM (o mesmo mural, com adicionar e excluir) ===
export default function TelaFeedbacksGom({ feedbacks, mostrar }: { feedbacks: Feedback[]; mostrar: number }) {
  const seletor = useRef<HTMLInputElement>(null);
  const [progresso, setProgresso] = useState<string | null>(null);
  const [erroEnvio, setErroEnvio] = useState<string | null>(null);
  useAvisoAoSair(progresso !== null);

  const [excluindo, setExcluindo] = useState<Feedback | null>(null);
  const [erroExcluir, setErroExcluir] = useState<string | null>(null);
  const [apagando, iniciar] = useTransition();

  // Uma por vez: se alguma falhar, as que já subiram continuam no mural
  async function adicionar(arquivos: File[]) {
    if (arquivos.length === 0) return;
    const problema = arquivos.map(conferirFoto).find(Boolean);
    if (problema) return setErroEnvio(problema);

    setErroEnvio(null);
    try {
      for (const [indice, arquivo] of arquivos.entries()) {
        setProgresso(arquivos.length === 1 ? "Enviando…" : `Enviando ${indice + 1} de ${arquivos.length}…`);
        const fotoId = await enviarFoto(arquivo, PASTA);
        const resultado = await chamar(() => adicionarFeedback(fotoId));
        if (!resultado.ok) throw new Error(resultado.erro);
      }
      mostrarAviso(arquivos.length === 1 ? "Feedback no mural." : `${arquivos.length} feedbacks no mural.`);
    } catch (falha) {
      setErroEnvio(falha instanceof Error ? falha.message : "A imagem não subiu. Tente de novo.");
    } finally {
      setProgresso(null);
    }
  }

  function excluir(feedback: Feedback) {
    setErroExcluir(null);
    iniciar(async () => {
      const resultado = await chamar(() => excluirFeedback(feedback.id));
      if (!resultado.ok) return setErroExcluir(resultado.erro);
      setExcluindo(null);
      mostrarAviso("Feedback excluído.");
    });
  }

  return (
    <div className="feedbacks">
      <FaixaFeedbacks
        subtitulo={feedbacks.length === 1 ? "1 feedback no mural." : `${feedbacks.length} feedbacks no mural.`}
        acao={
          <div className="feedbacks__acao">
            <button
              type="button"
              className="botao botao__rosa"
              onClick={() => seletor.current?.click()}
              disabled={progresso !== null}
            >
              {progresso ?? "+ Adicionar feedback"}
            </button>
            <input
              ref={seletor}
              type="file"
              accept="image/*"
              multiple
              hidden
              onChange={(evento) => {
                void adicionar([...(evento.target.files ?? [])]);
                evento.target.value = "";
              }}
            />
            {erroEnvio && (
              <p className="feedbacks__erro" role="alert">
                {erroEnvio}
              </p>
            )}
          </div>
        }
      />

      <div className="feedbacks__conteudo">
        {feedbacks.length > 0 ? (
          <MuralFeedbacks
            feedbacks={feedbacks}
            mostrar={mostrar}
            acao={(feedback, numero) => (
              <button
                type="button"
                className="cartaoFeedback__excluir"
                onClick={() => {
                  setErroExcluir(null);
                  setExcluindo(feedback);
                }}
                aria-label={`Excluir: Feedback ${numero}`}
                title="Excluir"
              >
                <IconeLixeira tamanho={16} aria-hidden="true" />
              </button>
            )}
          />
        ) : (
          <AvisoVazio
            imagem={registroRiso}
            etiqueta="MURAL EM BRANCO"
            titulo="Nenhum feedback ainda"
            texto="Adicione os prints que os joiners mandarem. Dá para escolher vários de uma vez."
          />
        )}
      </div>

      {excluindo && (
        <JanelaConfirmar
          titulo="Excluir este feedback?"
          rotuloConfirmar="Excluir feedback"
          tom="perigo"
          enviando={apagando}
          erro={erroExcluir}
          aoCancelar={() => setExcluindo(null)}
          aoConfirmar={() => excluir(excluindo)}
        >
          <p>A imagem sai do mural e é apagada. Não dá para desfazer.</p>
        </JanelaConfirmar>
      )}
    </div>
  );
}
