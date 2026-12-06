import Link from "next/link";
import type { ReactNode } from "react";
import FotoItem from "@/componentes/FotoItem";
import type { Feedback } from "@/lib/feedbacks";

const POR_VEZ = 12;

type PropsMuralFeedbacks = {
  feedbacks: Feedback[];
  // Quantos mostrar (vem do endereço); 0 = a primeira leva
  mostrar: number;
  // Botões da GOM em cada cartão
  acoes?: (feedback: Feedback) => ReactNode;
};

// === Seção: Mural com os cartões ===
export default function MuralFeedbacks({ feedbacks, mostrar, acoes }: PropsMuralFeedbacks) {
  const quantos = Math.max(POR_VEZ, mostrar);
  const restantes = feedbacks.length - quantos;

  return (
    <>
      <ul className="feedbacks__mural">
        {feedbacks.slice(0, quantos).map((feedback) => (
          <li key={feedback.id}>
            <CartaoFeedback feedback={feedback} acoes={acoes?.(feedback)} />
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

// === Seção: Um feedback ===
function CartaoFeedback({ feedback, acoes }: { feedback: Feedback; acoes: ReactNode }) {
  const { autor, texto, fotoId, data } = feedback;

  return (
    <article className="cartaoFeedback">
      {fotoId && (
        <FotoItem
          publicId={fotoId}
          descricao={autor ? `Print do feedback de @${autor}` : "Print de um feedback"}
          className="cartaoFeedback__foto"
        />
      )}
      {texto && <blockquote className="cartaoFeedback__texto">{texto}</blockquote>}

      <footer className="cartaoFeedback__rodape">
        <span className="cartaoFeedback__inicial" aria-hidden="true">
          {autor ? autor.charAt(0).toUpperCase() : "♥"}
        </span>
        <span className="cartaoFeedback__quem">
          <strong className="cartaoFeedback__autor">{autor ? `@${autor}` : "joiner"}</strong>
          <span className="cartaoFeedback__data">{data}</span>
        </span>
        {acoes}
      </footer>
    </article>
  );
}
