"use client";

import { useRef, useState } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import { IconeMegafone } from "@/componentes/Icones";
import JanelaGom from "@/componentes/JanelaGom";
import { juntarClasses } from "@/lib/classes";
import { mensagemDeFalha } from "@/lib/conexao";
import { TAMANHO_MAXIMO_AVISO } from "@/lib/configuracoes";
import type { AvisoEnviado } from "@/lib/planilhaCaixa";
import { apagarRascunho, useGuardarRascunho, useRascunho } from "@/lib/useJanela";
import { postarAviso } from "../acoesCaixa";

const SUGESTOES = [
  "Lembrete: confira em Meus itens o que ainda falta pagar.",
  "O prazo de pagamento desta caixa termina em breve.",
  "Atualização da caixa: ",
];

type PropsJanelaAviso = {
  caixaId: number;
  nomeCaixa: string;
  joiners: string[];
  enviados: AvisoEnviado[];
  aoFechar: () => void;
};

// === Seção: Janela "Aviso da caixa" ===
// O aviso chega no sino de todos os joiners da caixa ou de um só, e leva para a página da caixa.
export default function JanelaAviso({
  caixaId,
  nomeCaixa,
  joiners,
  enviados,
  aoFechar,
}: PropsJanelaAviso) {
  const chaveRascunho = `aviso-${caixaId}`;
  const { inicio } = useRascunho(chaveRascunho, () => ({
    para: "todos" as "todos" | "um",
    joiner: joiners[0] ?? "",
    mensagem: "",
  }));
  const campo = useRef<HTMLTextAreaElement>(null);
  const [para, setPara] = useState(inicio.para);
  const [joiner, setJoiner] = useState(joiners.includes(inicio.joiner) ? inicio.joiner : (joiners[0] ?? ""));
  const [mensagem, setMensagem] = useState(inicio.mensagem);
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  function fechar() {
    apagarRascunho(chaveRascunho);
    aoFechar();
  }

  const texto = mensagem.trim();
  const restante = TAMANHO_MAXIMO_AVISO - mensagem.length;
  const quantos = para === "todos" ? joiners.length : 1;
  useGuardarRascunho(chaveRascunho, { para, joiner, mensagem }, Boolean(texto));

  function usarSugestao(sugestao: string) {
    setMensagem(sugestao);
    setErro(null);
    requestAnimationFrame(() => {
      const area = campo.current;
      area?.focus();
      area?.setSelectionRange(sugestao.length, sugestao.length);
    });
  }

  async function enviar() {
    if (texto.length < 3) return setErro("Escreva o aviso.");
    setErro(null);
    setEnviando(true);
    try {
      const resultado = await postarAviso(caixaId, texto, para === "todos" ? "todos" : joiner);
      if (!resultado.ok) return setErro(resultado.erro);
      mostrarAviso(
        resultado.enviados === 1
          ? "Aviso enviado para 1 joiner."
          : `Aviso enviado para ${resultado.enviados} joiners.`,
      );
      fechar();
    } catch {
      setErro(mensagemDeFalha());
    } finally {
      setEnviando(false);
    }
  }

  const rotuloEnviar = enviando
    ? "Enviando…"
    : `Enviar para ${quantos} ${quantos === 1 ? "joiner" : "joiners"}`;

  return (
    <JanelaGom
      titulo="AVISO DA CAIXA"
      className="janelaAviso"
      ocupado={enviando}
      alterado={Boolean(texto)}
      tituloDescartar="Descartar este aviso?"
      textoDescartar="A mensagem escrita não será enviada."
      erros={erro}
      erroGeral={erro}
      rotuloEnviar={joiners.length > 0 ? rotuloEnviar : null}
      classeEnviar="janelaAviso__enviar"
      aoFechar={fechar}
      aoEnviar={enviar}
    >
      {joiners.length === 0 ? (
        <p className="janelaAviso__vazio">
          A {nomeCaixa} ainda não tem joiners. Quando um item tiver dono, o aviso pode ser enviado.
        </p>
      ) : (
        <>
          {/* === Seção: Para quem === */}
          <fieldset className="janelaGom__linha janelaGom__grupoCampos">
            <legend className="janelaGom__rotulo">Para</legend>
            <div className="janelaAviso__para">
              {(
                [
                  ["todos", `Todos os joiners (${joiners.length})`],
                  ["um", "Um joiner"],
                ] as const
              ).map(([valor, rotulo]) => (
                <label
                  key={valor}
                  className={juntarClasses(
                    "janelaCaixa__origem",
                    para === valor && "janelaCaixa__origemAtiva",
                  )}
                >
                  <input
                    type="radio"
                    name="para"
                    value={valor}
                    checked={para === valor}
                    onChange={() => setPara(valor)}
                    className="somenteLeitorTela"
                  />
                  {rotulo}
                </label>
              ))}
              {para === "um" && (
                <>
                  <label htmlFor="aviso-joiner" className="somenteLeitorTela">
                    Joiner
                  </label>
                  <select
                    id="aviso-joiner"
                    className="seletorGom janelaGom__entrada janelaAviso__joiner"
                    value={joiner}
                    onChange={(evento) => setJoiner(evento.target.value)}
                  >
                    {joiners.map((user) => (
                      <option key={user} value={user}>
                        @{user}
                      </option>
                    ))}
                  </select>
                </>
              )}
            </div>
          </fieldset>

          {/* === Seção: Mensagem === */}
          <div className="janelaGom__linha janelaGom__campo">
            <label htmlFor="aviso-mensagem" className="janelaGom__rotulo">
              Mensagem
            </label>
            <div className="janelaAviso__sugestoes" role="group" aria-label="Começos prontos">
              {SUGESTOES.map((sugestao) => (
                <button
                  key={sugestao}
                  type="button"
                  className="janelaAviso__sugestao"
                  onClick={() => usarSugestao(sugestao)}
                >
                  {sugestao.trim().replace(/:$/, "…")}
                </button>
              ))}
            </div>
            <textarea
              ref={campo}
              id="aviso-mensagem"
              className="janelaGom__entrada janelaAviso__mensagem"
              value={mensagem}
              onChange={(evento) => {
                setMensagem(evento.target.value);
                setErro(null);
              }}
              maxLength={TAMANHO_MAXIMO_AVISO}
              placeholder="Ex.: A caixa saiu da warehouse hoje! Os fretes chegam semana que vem…"
              aria-invalid={Boolean(erro)}
              aria-describedby="aviso-contador"
            />
            <p
              id="aviso-contador"
              className={juntarClasses(
                "janelaGom__ajuda",
                restante < 20 && "janelaAviso__quaseCheio",
              )}
            >
              {restante} {restante === 1 ? "caractere restante" : "caracteres restantes"}
            </p>
          </div>

          {/* === Seção: Como chega no sino === */}
          <div className="janelaAviso__previa" aria-hidden="true">
            <span className="janelaAviso__previaRotulo">Assim chega no sino</span>
            <span className="janelaAviso__notificacao">
              <span className="janelaAviso__icone">
                <IconeMegafone tamanho={14} aria-hidden="true" />
              </span>
              <span className="janelaAviso__textoNotificacao">
                <strong>
                  Aviso da {nomeCaixa}: {texto || "sua mensagem aparece aqui."}
                </strong>
                <span>agora</span>
              </span>
            </span>
          </div>
        </>
      )}

      {enviados.length > 0 && (
        <section className="janelaAviso__enviados" aria-labelledby="titulo-avisos-enviados">
          <h3 id="titulo-avisos-enviados" className="janelaAviso__previaRotulo">
            Últimos avisos
          </h3>
          <ul className="janelaAviso__lista">
            {enviados.map((aviso) => (
              <li key={aviso.id} className="janelaAviso__enviado">
                <span className="janelaAviso__textoEnviado">{aviso.texto}</span>
                <span className="janelaAviso__dadosEnviado">
                  {aviso.quando} ·{" "}
                  {aviso.para ? `para @${aviso.para}` : `para todos (${aviso.enviados})`}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </JanelaGom>
  );
}
