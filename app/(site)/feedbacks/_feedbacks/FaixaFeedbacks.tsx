import Image from "next/image";
import type { ReactNode } from "react";
import coracaoFoto from "@/public/imagens/adesivo-coracao-foto.png";
import trevoPreto from "@/public/imagens/adesivo-trevo-preto.png";
import polaroids from "@/public/imagens/polaroids-leque.png";

// === Seção: Faixa do topo dos feedbacks ===
export default function FaixaFeedbacks({ subtitulo, acao }: { subtitulo: string; acao?: ReactNode }) {
  return (
    <section className="faixaPagina">
      <div className="faixaPagina__conteudo feedbacks__faixaConteudo">
        <div className="feedbacks__textoFaixa">
          <h1 className="tituloFaixa">
            <span>FEEDBACKS</span>
            <span className="tituloFaixa__rosa">dos joiners</span>
          </h1>
          <p className="tituloFaixa__subtitulo">{subtitulo}</p>
          {acao}
        </div>

        <div className="feedbacks__colagem" aria-hidden="true">
          <span className="feedbacks__quadrado fundoTrevosRosa" />
          <Image src={polaroids} alt="" sizes="220px" className="feedbacks__polaroids" priority />
          <Image src={coracaoFoto} alt="" sizes="100px" className="feedbacks__coracao" />
          <Image src={trevoPreto} alt="" sizes="70px" className="feedbacks__trevo" />
        </div>
      </div>
    </section>
  );
}
