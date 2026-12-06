import Link from "next/link";
import type { ReactNode } from "react";
import FotoItem from "@/componentes/FotoItem";
import type { Feedback } from "@/lib/feedbacks";

const POR_VEZ = 12;

type PropsMuralFeedbacks = {
  feedbacks: Feedback[];
  // Quantos mostrar (vem do endereço); 0 = a primeira leva
  mostrar: number;
  // Botão da GOM em cada imagem
  acao?: (feedback: Feedback, numero: number) => ReactNode;
};

// === Seção: Mural com as imagens ===
export default function MuralFeedbacks({ feedbacks, mostrar, acao }: PropsMuralFeedbacks) {
  const quantos = Math.max(POR_VEZ, mostrar);
  const restantes = feedbacks.length - quantos;

  return (
    <>
      <ul className="feedbacks__mural">
        {feedbacks.slice(0, quantos).map((feedback, indice) => (
          <li key={feedback.id} className="cartaoFeedback">
            <FotoItem
              publicId={feedback.fotoId}
              descricao={`Feedback ${indice + 1}`}
              className="cartaoFeedback__foto"
              inteira
            />
            {acao?.(feedback, indice + 1)}
          </li>
        ))}
      </ul>
      {restantes > 0 && (
        <Link
          href={`/feedbacks?mostrar=${quantos + POR_VEZ}`}
          scroll={false}
          className="botao botao__contorno feedbacks__verMais"
        >
          Ver mais {restantes} {restantes === 1 ? "feedback" : "feedbacks"}
        </Link>
      )}
    </>
  );
}
