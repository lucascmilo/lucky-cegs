"use client";

import { useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import { Campo, EntradaReais } from "@/componentes/CamposJanela";
import JanelaGom from "@/componentes/JanelaGom";
import { chamar } from "@/lib/conexao";
import { apagarRascunho, useGuardarRascunho, useRascunho } from "@/lib/useJanela";
import { type CategoriaEmLote, aplicarInterTaxaCategoria } from "../acoesCaixa";

type PropsJanelaInterTaxaLote = {
  caixaId: number;
  nomeCaixa: string;
  aoFechar: () => void;
};

const OPCOES_CATEGORIA: { id: CategoriaEmLote; rotulo: string }[] = [
  { id: "photocards", rotulo: "Photocards" },
  { id: "postcards", rotulo: "Postcards" },
  { id: "smini", rotulo: "SMini" },
  { id: "itens", rotulo: "Itens" },
];

// === Seção: Janela "Inter e taxa em lote" ===
// Multiplica a quantidade da categoria escolhida pelo valor unitário (ex.: 6 PCs × R$ 1,50 = R$ 9,00).
// Álbuns continuam manuais. Fecha assim que a ação é concluída.
export default function JanelaInterTaxaLote({
  caixaId,
  nomeCaixa,
  aoFechar,
}: PropsJanelaInterTaxaLote) {
  const chaveRascunho = `inter-taxa-${caixaId}`;
  const { inicio } = useRascunho(chaveRascunho, () => ({
    categoria: "photocards" as CategoriaEmLote,
    inter: "",
    taxa: "",
  }));
  const [categoria, setCategoria] = useState(inicio.categoria);
  const [inter, setInter] = useState(inicio.inter);
  const [taxa, setTaxa] = useState(inicio.taxa);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, iniciar] = useTransition();

  const alterado = Boolean(inter.trim() || taxa.trim());
  useGuardarRascunho(chaveRascunho, { categoria, inter, taxa }, alterado);
  function fechar() {
    apagarRascunho(chaveRascunho);
    aoFechar();
  }

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const resultado = await chamar(() =>
        aplicarInterTaxaCategoria(caixaId, categoria, { inter, taxa }),
      );
      if (!resultado.ok) {
        return setErro(resultado.erro);
      }
      mostrarAviso(
        `Inter/taxa lançados para ${resultado.atualizadas} ${
          resultado.atualizadas === 1 ? "parte" : "partes"
        } na ${nomeCaixa}.`,
      );
      fechar();
    });
  }

  return (
    <JanelaGom
      titulo="INTER E TAXA EM LOTE"
      ocupado={salvando}
      alterado={alterado}
      tituloDescartar="Descartar os valores?"
      textoDescartar="Nada foi lançado ainda."
      erros={erro}
      erroGeral={erro}
      rotuloEnviar={salvando ? "Aplicando…" : "Aplicar na categoria"}
      aoFechar={fechar}
      aoEnviar={salvar}
    >
      <div className="janelaGom__linha janelaGom__tres">
        <Campo rotulo="Categoria" id="lote-categoria">
          <select
            id="lote-categoria"
            className="seletorGom janelaGom__entrada"
            value={categoria}
            onChange={(evento) => {
              setCategoria(evento.target.value as CategoriaEmLote);
              setErro(null);
            }}
            disabled={salvando}
          >
            {OPCOES_CATEGORIA.map((opcao) => (
              <option key={opcao.id} value={opcao.id}>
                {opcao.rotulo}
              </option>
            ))}
          </select>
        </Campo>

        <Campo rotulo="Frete inter por un." id="lote-inter">
          <EntradaReais
            id="lote-inter"
            valor={inter}
            aoMudar={(valor) => {
              setInter(valor);
              setErro(null);
            }}
            data-erro="inter"
            aria-invalid={Boolean(erro)}
          />
        </Campo>

        <Campo rotulo="Taxa por un." id="lote-taxa">
          <EntradaReais
            id="lote-taxa"
            valor={taxa}
            aoMudar={(valor) => {
              setTaxa(valor);
              setErro(null);
            }}
            data-erro="taxa"
            aria-invalid={Boolean(erro)}
          />
        </Campo>
      </div>
    </JanelaGom>
  );
}
