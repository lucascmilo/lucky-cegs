"use client";

import { useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import { Campo } from "@/componentes/CamposJanela";
import JanelaGom from "@/componentes/JanelaGom";
import { chamar } from "@/lib/conexao";
import type { JoinerOpcao } from "@/lib/planilhaCaixa";
import { apagarRascunho, useGuardarRascunho, useRascunho } from "@/lib/useJanela";
import { marcarFreteTaxaPagoJoiner } from "../acoesCaixa";

type PropsJanelaMarcarPagoLote = {
  caixaId: number;
  nomeCaixa: string;
  joiners: JoinerOpcao[];
  joinersDaCaixa: string[];
  aoFechar: () => void;
};

// === Seção: Janela "Dar baixa em pagamentos" ===
// Marca frete inter e/ou taxa já lançados como pagos para um joiner nesta caixa.
export default function JanelaMarcarPagoLote({
  caixaId,
  nomeCaixa,
  joiners,
  joinersDaCaixa,
  aoFechar,
}: PropsJanelaMarcarPagoLote) {
  const chaveRascunho = `marcar-pago-${caixaId}`;
  const opcoesJoiner = joiners.filter((j) => joinersDaCaixa.includes(j.user));

  const { inicial, inicio } = useRascunho(chaveRascunho, () => ({
    joinerUserId: opcoesJoiner[0]?.id ?? "",
    marcarInter: true,
    marcarTaxa: true,
  }));
  const [joinerUserId, setJoinerUserId] = useState(
    opcoesJoiner.some((j) => j.id === inicio.joinerUserId) ? inicio.joinerUserId : inicial.joinerUserId,
  );
  const [marcarInter, setMarcarInter] = useState(inicio.marcarInter);
  const [marcarTaxa, setMarcarTaxa] = useState(inicio.marcarTaxa);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  useGuardarRascunho(chaveRascunho, { joinerUserId, marcarInter, marcarTaxa }, true);

  function fechar() {
    apagarRascunho(chaveRascunho);
    aoFechar();
  }

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const resultado = await chamar(() =>
        marcarFreteTaxaPagoJoiner(caixaId, joinerUserId, {
          inter: marcarInter,
          taxa: marcarTaxa,
        }),
      );
      if (!resultado.ok) {
        return setErro(resultado.erro);
      }
      mostrarAviso(
        `Pagamentos atualizados (${resultado.atualizadas} ${
          resultado.atualizadas === 1 ? "parte" : "partes"
        }) na ${nomeCaixa}.`,
      );
      fechar();
    });
  }

  return (
    <JanelaGom
      titulo="DAR BAIXA EM PAGAMENTOS"
      ocupado={salvando}
      alterado={false}
      erros={erro}
      erroGeral={erro}
      rotuloEnviar={opcoesJoiner.length === 0 ? null : salvando ? "Salvando…" : "Marcar como pago"}
      aoFechar={fechar}
      aoEnviar={salvar}
    >
      {opcoesJoiner.length === 0 ? (
        <p className="janelaGom__ajuda janelaGom__linha">
          Nenhum joiner com itens nesta caixa.
        </p>
      ) : (
        <div className="janelaGom__linha janelaGom__tres">
          <Campo rotulo="Joiner" id="lote-joiner">
            <select
              id="lote-joiner"
              className="seletorGom janelaGom__entrada"
              value={joinerUserId}
              onChange={(evento) => {
                setJoinerUserId(evento.target.value);
                setErro(null);
              }}
              disabled={salvando}
            >
              {opcoesJoiner.map((joiner) => (
                <option key={joiner.id} value={joiner.id}>
                  @{joiner.user} ({joiner.nome})
                </option>
              ))}
            </select>
          </Campo>

          <div className="janelaGom__campo">
            <span className="janelaGom__rotulo">O que marcar como pago</span>
            <div className="janelaGom__valorPago janelaGom__opcoesPagamento">
              <label className="janelaGom__ficaComRotulo janelaGom__opcaoCheck">
                <input
                  type="checkbox"
                  className="janelaGom__pago"
                  checked={marcarInter}
                  onChange={(evento) => {
                    setMarcarInter(evento.target.checked);
                    setErro(null);
                  }}
                  disabled={salvando}
                />
                <span>Inter</span>
              </label>
              <label className="janelaGom__ficaComRotulo janelaGom__opcaoCheck">
                <input
                  type="checkbox"
                  className="janelaGom__pago"
                  checked={marcarTaxa}
                  onChange={(evento) => {
                    setMarcarTaxa(evento.target.checked);
                    setErro(null);
                  }}
                  disabled={salvando}
                />
                <span>Taxa</span>
              </label>
            </div>
          </div>
        </div>
      )}
    </JanelaGom>
  );
}
