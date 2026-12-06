"use client";

import { useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import AvisoVazio from "@/componentes/AvisoVazio";
import { IconeLapis, IconeLixeira } from "@/componentes/Icones";
import JanelaConfirmar from "@/componentes/JanelaConfirmar";
import { chamar } from "@/lib/conexao";
import type { Feedback } from "@/lib/feedbacks";
import { useJanelaAberta } from "@/lib/useJanela";
import registroRiso from "@/public/imagens/registro-riso.png";
import { excluirFeedback } from "../acoes";
import FaixaFeedbacks from "./FaixaFeedbacks";
import JanelaFeedback from "./JanelaFeedback";
import MuralFeedbacks from "./MuralFeedbacks";
import "@/estilos/paginas/Feedbacks.css";

const NOVO = "novo";

function nomeDe(feedback: Feedback) {
  return feedback.autor ? `@${feedback.autor}` : "um joiner";
}

// === Seção: Feedbacks da GOM (o mesmo mural, com adicionar, editar e excluir) ===
export default function TelaFeedbacksGom({ feedbacks, mostrar }: { feedbacks: Feedback[]; mostrar: number }) {
  // "novo" ou o id do feedback que está sendo editado
  const { janela, vez, abrir, fechar } = useJanelaAberta<string>("feedbacks");
  const editando = feedbacks.find((feedback) => String(feedback.id) === janela);

  const [excluindo, setExcluindo] = useState<Feedback | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [apagando, iniciar] = useTransition();

  function excluir(feedback: Feedback) {
    setErro(null);
    iniciar(async () => {
      const resultado = await chamar(() => excluirFeedback(feedback.id));
      if (!resultado.ok) return setErro(resultado.erro);
      setExcluindo(null);
      mostrarAviso("Feedback excluído.");
    });
  }

  const botaoAdicionar = (
    <button type="button" className="botao botao__rosa" onClick={() => abrir(NOVO)}>
      + Adicionar feedback
    </button>
  );

  return (
    <div className="feedbacks">
      <FaixaFeedbacks
        subtitulo={
          feedbacks.length === 1 ? "1 feedback no mural." : `${feedbacks.length} feedbacks no mural.`
        }
        acao={<div className="feedbacks__acao">{botaoAdicionar}</div>}
      />

      <div className="feedbacks__conteudo">
        {feedbacks.length > 0 ? (
          <MuralFeedbacks
            feedbacks={feedbacks}
            mostrar={mostrar}
            acoes={(feedback) => (
              <span className="cartaoFeedback__acoes">
                <button
                  type="button"
                  className="cartaoFeedback__botao"
                  onClick={() => abrir(String(feedback.id))}
                  aria-label={`Editar o feedback de ${nomeDe(feedback)}`}
                  title="Editar"
                >
                  <IconeLapis tamanho={16} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="cartaoFeedback__botao"
                  onClick={() => {
                    setErro(null);
                    setExcluindo(feedback);
                  }}
                  aria-label={`Excluir o feedback de ${nomeDe(feedback)}`}
                  title="Excluir"
                >
                  <IconeLixeira tamanho={16} aria-hidden="true" />
                </button>
              </span>
            )}
          />
        ) : (
          <AvisoVazio
            imagem={registroRiso}
            etiqueta="MURAL EM BRANCO"
            titulo="Nenhum feedback ainda"
            texto="Cole aqui o que os joiners mandarem: um texto, um print ou os dois."
          >
            {botaoAdicionar}
          </AvisoVazio>
        )}
      </div>

      {(janela === NOVO || editando) && (
        <JanelaFeedback key={vez} feedback={editando} aoFechar={fechar} />
      )}

      {excluindo && (
        <JanelaConfirmar
          titulo="Excluir este feedback?"
          rotuloConfirmar="Excluir feedback"
          tom="perigo"
          enviando={apagando}
          erro={erro}
          aoCancelar={() => setExcluindo(null)}
          aoConfirmar={() => excluir(excluindo)}
        >
          <p>
            O feedback de <strong>{nomeDe(excluindo)}</strong> sai do mural. Não dá para desfazer.
          </p>
        </JanelaConfirmar>
      )}
    </div>
  );
}
