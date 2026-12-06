import Link from "next/link";
import AvisoVazio from "@/componentes/AvisoVazio";
import type { Feedback } from "@/lib/feedbacks";
import registroRiso from "@/public/imagens/registro-riso.png";
import FaixaFeedbacks from "./FaixaFeedbacks";
import MuralFeedbacks from "./MuralFeedbacks";
import "@/estilos/paginas/Feedbacks.css";

// === Seção: Feedbacks para joiners e visitantes (só leitura) ===
export default function TelaFeedbacks({ feedbacks, mostrar }: { feedbacks: Feedback[]; mostrar: number }) {
  return (
    <div className="feedbacks">
      <FaixaFeedbacks subtitulo="O que os joiners contam depois que a caixa chega." />

      <div className="feedbacks__conteudo">
        {feedbacks.length > 0 ? (
          <MuralFeedbacks feedbacks={feedbacks} mostrar={mostrar} />
        ) : (
          <AvisoVazio
            imagem={registroRiso}
            etiqueta="MURAL EM BRANCO"
            titulo="Nenhum feedback ainda"
            texto="Assim que os primeiros joiners contarem como foi, os feedbacks aparecem aqui."
          >
            <Link href="/sem-dono" className="botao botao__rosa">
              Ver itens sem dono
            </Link>
          </AvisoVazio>
        )}
      </div>
    </div>
  );
}
