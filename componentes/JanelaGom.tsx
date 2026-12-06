"use client";

import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from "react";
import { juntarClasses } from "@/lib/classes";
import { useDialogo } from "@/lib/useJanela";
import { IconeFechar } from "./Icones";
import JanelaConfirmar from "./JanelaConfirmar";
import "@/estilos/componentes/JanelaGom.css";

type PropsJanelaGom = {
  titulo: string;
  className?: string;
  // Salvando ou excluindo: nada fecha a janela nem repete o envio
  ocupado: boolean;
  // Com algo mudado, pergunta antes de descartar
  alterado: boolean;
  tituloDescartar?: string;
  textoDescartar?: string;
  // Quando muda, o foco vai para o primeiro campo com problema
  erros: unknown;
  erroGeral: string | null;
  // null esconde o botão (janela sem nada para enviar)
  rotuloEnviar: string | null;
  classeEnviar?: string;
  // Entre o "Cancelar" e o botão de enviar (ex.: excluir)
  acaoExtra?: ReactNode;
  // Texto embaixo dos botões
  rodape?: ReactNode;
  // Outras janelas que abrem por cima desta
  sobrepostas?: ReactNode;
  aoFechar: () => void;
  aoEnviar: () => void;
  aoDigitar?: (evento: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
};

// === Seção: Moldura das janelas de formulário da GOM ===
// Fecha no X, no "Cancelar" ou no Esc. Clicar fora não fecha (para não perder o que já foi preenchido).
export default function JanelaGom({
  titulo,
  className,
  ocupado,
  alterado,
  tituloDescartar = "Descartar o que foi preenchido?",
  textoDescartar = "O que foi preenchido não será salvo.",
  erros,
  erroGeral,
  rotuloEnviar,
  classeEnviar = "janelaGom__botaoSalvar",
  acaoExtra,
  rodape,
  sobrepostas,
  aoFechar,
  aoEnviar,
  aoDigitar,
  children,
}: PropsJanelaGom) {
  const idTitulo = useId();
  const formulario = useRef<HTMLFormElement>(null);
  const [descartando, setDescartando] = useState(false);

  const referencia = useDialogo(() => {
    if (!ocupado && !alterado) return aoFechar();
    referencia.current?.showModal();
    pedirParaFechar();
  });

  useEffect(() => {
    formulario.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
  }, [erros]);

  function pedirParaFechar() {
    if (ocupado) return;
    if (alterado) setDescartando(true);
    else aoFechar();
  }

  return (
    <dialog
      ref={referencia}
      className={juntarClasses("janelaGom", className)}
      aria-labelledby={idTitulo}
      onCancel={(evento) => {
        // As janelas de cima têm o próprio Esc
        if (evento.target !== evento.currentTarget) return;
        evento.preventDefault();
        pedirParaFechar();
      }}
    >
      <form
        ref={formulario}
        className="janelaGom__conteudo"
        noValidate
        onInput={aoDigitar}
        onSubmit={(evento) => {
          evento.preventDefault();
          if (!ocupado) aoEnviar();
        }}
      >
        <div className="janelaGom__topo">
          <h2 id={idTitulo} className="janelaGom__titulo">
            {titulo}
          </h2>
          <button
            type="button"
            className="janelaGom__fechar"
            onClick={pedirParaFechar}
            disabled={ocupado}
            aria-label="Fechar janela"
          >
            <IconeFechar tamanho={22} aria-hidden="true" />
          </button>
        </div>

        {children}

        {erroGeral && (
          <p className="janelaGom__erroGeral" role="alert">
            {erroGeral}
          </p>
        )}

        <div className={juntarClasses("janelaGom__botoes", Boolean(acaoExtra) && "janelaGom__botoesEditar")}>
          <button
            type="button"
            className="botao botao__contorno janelaGom__botao"
            onClick={pedirParaFechar}
            disabled={ocupado}
          >
            {rotuloEnviar ? "Cancelar" : "Fechar"}
          </button>
          {acaoExtra}
          {rotuloEnviar && (
            <button
              type="submit"
              className={juntarClasses("botao botao__rosa janelaGom__botao", classeEnviar)}
              disabled={ocupado}
            >
              {rotuloEnviar}
            </button>
          )}
        </div>
        {rodape}
      </form>

      {descartando && (
        <JanelaConfirmar
          titulo={tituloDescartar}
          rotuloConfirmar="Descartar"
          tom="perigo"
          enviando={false}
          erro={null}
          aoCancelar={() => setDescartando(false)}
          aoConfirmar={aoFechar}
        >
          <p>{textoDescartar}</p>
        </JanelaConfirmar>
      )}

      {sobrepostas}
    </dialog>
  );
}
