"use client";

import { useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import { Campo, CampoFoto } from "@/componentes/CamposJanela";
import JanelaGom from "@/componentes/JanelaGom";
import { chamar } from "@/lib/conexao";
import { TAMANHO_MAXIMO_FEEDBACK } from "@/lib/configuracoes";
import type { Feedback } from "@/lib/feedbacks";
import { useAvisoAoSair } from "@/lib/useAvisoAoSair";
import { apagarRascunho, useGuardarRascunho, useRascunho } from "@/lib/useJanela";
import { descartarFotosFeedback, salvarFeedback } from "../acoes";

type PropsJanelaFeedback = {
  // Com feedback, a janela edita; sem, cria um novo
  feedback?: Feedback;
  aoFechar: () => void;
};

// === Seção: Janela "Novo feedback" / "Editar feedback" ===
export default function JanelaFeedback({ feedback, aoFechar }: PropsJanelaFeedback) {
  const chaveRascunho = feedback ? `feedback-${feedback.id}` : "feedback-novo";
  const { inicial, inicio } = useRascunho(chaveRascunho, () => ({
    autor: feedback?.autor ? `@${feedback.autor}` : "",
    texto: feedback?.texto ?? "",
    fotoId: feedback?.fotoId ?? null,
  }));
  const [autor, setAutor] = useState(inicio.autor);
  const [texto, setTexto] = useState(inicio.texto);
  const [fotoId, setFotoId] = useState(inicio.fotoId);
  const [erros, setErros] = useState<Record<string, string>>({});
  const [erroGeral, setErroGeral] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  // Fotos que subiram nesta janela: as que não ficarem no feedback são apagadas do Cloudinary
  const [enviadas] = useState(
    () => new Set(inicio.fotoId && inicio.fotoId !== inicial.fotoId ? [inicio.fotoId] : []),
  );

  const atual = { autor, texto, fotoId };
  const alterado = JSON.stringify(atual) !== JSON.stringify(inicial);
  useAvisoAoSair(alterado);
  useGuardarRascunho(chaveRascunho, atual, alterado);

  function fechar(fotoQueFica = inicial.fotoId) {
    apagarRascunho(chaveRascunho);
    const sobrando = [...enviadas].filter((id) => id !== fotoQueFica);
    if (sobrando.length > 0) void descartarFotosFeedback(sobrando);
    aoFechar();
  }

  function limparErros() {
    setErros({});
    setErroGeral(null);
  }

  function mudarFoto(id: string | null) {
    if (id) enviadas.add(id);
    setFotoId(id);
    limparErros();
  }

  function salvar() {
    setErroGeral(null);
    if (!texto.trim() && !fotoId) return setErros({ texto: "Escreva o feedback ou coloque um print." });
    setErros({});
    iniciar(async () => {
      const resultado = await chamar(() => salvarFeedback(feedback?.id ?? null, atual));
      if (!resultado.ok) {
        setErros(resultado.erros);
        return setErroGeral(resultado.erro);
      }
      mostrarAviso(feedback ? "Feedback atualizado." : "Feedback no mural.");
      fechar(fotoId);
    });
  }

  const restante = TAMANHO_MAXIMO_FEEDBACK - texto.length;

  return (
    <JanelaGom
      titulo={feedback ? "EDITAR FEEDBACK" : "NOVO FEEDBACK"}
      className="janelaFeedback"
      ocupado={salvando}
      alterado={alterado}
      tituloDescartar={feedback ? "Descartar as alterações?" : "Descartar este feedback?"}
      erros={erros}
      erroGeral={erroGeral}
      rotuloEnviar={salvando ? "Salvando…" : feedback ? "Salvar alterações" : "Colocar no mural"}
      aoFechar={() => fechar()}
      aoEnviar={salvar}
    >
      <div className="janelaGom__linha">
        <Campo
          rotulo="Quem mandou"
          id="feedback-autor"
          erro={erros.autor}
          ajuda="Vazio aparece só como “joiner”."
        >
          <input
            id="feedback-autor"
            className="janelaGom__entrada"
            value={autor}
            onChange={(evento) => {
              setAutor(evento.target.value);
              limparErros();
            }}
            placeholder="@user…"
            aria-invalid={Boolean(erros.autor)}
            aria-describedby={erros.autor ? "feedback-autor-erro" : undefined}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={40}
          />
        </Campo>
      </div>

      <div className="janelaGom__linha">
        <Campo
          rotulo="Feedback"
          id="feedback-texto"
          erro={erros.texto}
          ajuda={`${restante} ${restante === 1 ? "caractere restante" : "caracteres restantes"}`}
        >
          <textarea
            id="feedback-texto"
            className="janelaGom__entrada janelaFeedback__texto"
            value={texto}
            onChange={(evento) => {
              setTexto(evento.target.value);
              limparErros();
            }}
            placeholder="Cole aqui a mensagem do joiner…"
            aria-invalid={Boolean(erros.texto)}
            aria-describedby={erros.texto ? "feedback-texto-erro" : undefined}
            maxLength={TAMANHO_MAXIMO_FEEDBACK}
          />
        </Campo>
      </div>

      <div className="janelaGom__linha">
        <CampoFoto rotulo="Print ou foto (opcional)" pasta="feedbacks" fotoId={fotoId} aoMudar={mudarFoto} />
      </div>
    </JanelaGom>
  );
}
