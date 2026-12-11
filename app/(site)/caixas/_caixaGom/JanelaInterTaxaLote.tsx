"use client";

import { useState, useTransition } from "react";
import { mostrarAviso } from "@/componentes/AvisoFlutuante";
import { EntradaReais } from "@/componentes/CamposJanela";
import JanelaGom from "@/componentes/JanelaGom";
import { chamar } from "@/lib/conexao";
import { CATEGORIAS_LOTE, chaveAlbum, type Unitarios, type UnitariosLote } from "@/lib/loteInterTaxa";
import type { RegistroGom } from "@/lib/planilhaCaixa";
import { apagarRascunho, useGuardarRascunho, useRascunho } from "@/lib/useJanela";
import { aplicarInterTaxaLote } from "../acoesCaixa";

type PropsJanelaInterTaxaLote = {
  caixaId: number;
  nomeCaixa: string;
  registros: RegistroGom[];
  valoresLote: UnitariosLote | null;
  aoFechar: () => void;
};

type Campos = { inter: Record<string, string>; taxa: Record<string, string> };

function paraTexto(unitarios: Unitarios | undefined) {
  return Object.fromEntries(
    Object.entries(unitarios ?? {}).map(([chave, centavos]) => [chave, (centavos / 100).toFixed(2).replace(".", ",")]),
  );
}

// Um título por registro com álbum (sets e itens mistos inclusive), na ordem da planilha
function albunsDaCaixa(registros: RegistroGom[]) {
  const albuns = new Map<string, string>();
  for (const r of registros) {
    if (r.quantidades.album <= 0) continue;
    const chave = chaveAlbum(r.nome);
    if (!albuns.has(chave)) albuns.set(chave, r.nome.trim());
  }
  return [...albuns].map(([chave, rotulo]) => ({ chave, rotulo }));
}

// === Seção: Janela "Inter e taxa em lote" ===
// Todas as categorias e cada álbum de uma vez; cada parte recebe a soma de quantidade × valor por unidade.
// Vem preenchida com os últimos valores lançados; campo em branco mantém o valor daquela categoria.
export default function JanelaInterTaxaLote({
  caixaId,
  nomeCaixa,
  registros,
  valoresLote,
  aoFechar,
}: PropsJanelaInterTaxaLote) {
  const chaveRascunho = `inter-taxa-${caixaId}`;
  const inicial: Campos = { inter: paraTexto(valoresLote?.inter), taxa: paraTexto(valoresLote?.taxa) };
  const { inicio } = useRascunho(chaveRascunho, () => inicial);
  const [campos, setCampos] = useState<Campos>(inicio);
  const [erro, setErro] = useState<{ texto: string; campo?: string } | null>(null);
  const [salvando, iniciar] = useTransition();

  const linhas = [
    ...CATEGORIAS_LOTE.map((categoria) => ({ ...categoria, album: false })),
    ...albunsDaCaixa(registros).map((album) => ({ ...album, album: true })),
  ];
  const alterado = JSON.stringify(campos) !== JSON.stringify(inicial);
  useGuardarRascunho(chaveRascunho, campos, alterado);

  function fechar() {
    apagarRascunho(chaveRascunho);
    aoFechar();
  }

  function mudar(tipo: "inter" | "taxa", chave: string, valor: string) {
    setCampos((atual) => ({ ...atual, [tipo]: { ...atual[tipo], [chave]: valor } }));
    setErro(null);
  }

  function salvar() {
    setErro(null);
    iniciar(async () => {
      const resultado = await chamar(() => aplicarInterTaxaLote(caixaId, campos));
      if (!resultado.ok) return setErro({ texto: resultado.erro, campo: "campo" in resultado ? resultado.campo : undefined });
      mostrarAviso(
        resultado.atualizadas === 0
          ? `Valores guardados; nenhuma parte da ${nomeCaixa} mudou.`
          : `Inter/taxa atualizados em ${resultado.atualizadas} ${resultado.atualizadas === 1 ? "parte" : "partes"} na ${nomeCaixa}.`,
      );
      fechar();
    });
  }

  function campo(tipo: "inter" | "taxa", chave: string, rotulo: string, indice: number) {
    const nomeCampo = `${tipo}:${chave}`;
    return (
      <EntradaReais
        id={`lote-${tipo}-${indice}`}
        valor={campos[tipo][chave] ?? ""}
        aoMudar={(valor) => mudar(tipo, chave, valor)}
        compacto
        rotulo={`${tipo === "inter" ? "Frete inter" : "Taxa"} por unidade: ${rotulo}`}
        data-erro={nomeCampo}
        aria-invalid={erro?.campo === nomeCampo}
      />
    );
  }

  return (
    <JanelaGom
      titulo="INTER E TAXA EM LOTE"
      className="loteInterTaxa"
      ocupado={salvando}
      alterado={alterado}
      tituloDescartar="Descartar os valores?"
      textoDescartar="Nada foi lançado ainda."
      erros={erro}
      erroGeral={erro?.texto ?? null}
      rotuloEnviar={salvando ? "Aplicando…" : "Aplicar na caixa"}
      aoFechar={fechar}
      aoEnviar={salvar}
    >
      <div className="loteInterTaxa__grade" role="group" aria-label="Valores por unidade">
        <span className="janelaGom__rotulo" aria-hidden="true">
          Categoria
        </span>
        <span className="janelaGom__rotulo" aria-hidden="true">
          Frete inter / un.
        </span>
        <span className="janelaGom__rotulo" aria-hidden="true">
          Taxa / un.
        </span>
        {linhas.map((linha, indice) => (
          <div key={linha.chave} className="loteInterTaxa__linha">
            {linha.album && indice === CATEGORIAS_LOTE.length && (
              <span className="loteInterTaxa__secao">Álbuns, por título</span>
            )}
            <span className="loteInterTaxa__nome">{linha.rotulo}</span>
            {campo("inter", linha.chave, linha.rotulo, indice)}
            {campo("taxa", linha.chave, linha.rotulo, indice)}
          </div>
        ))}
      </div>
    </JanelaGom>
  );
}
