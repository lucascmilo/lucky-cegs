import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import "@/estilos/componentes/AvisoVazio.css";

type PropsAvisoVazio = {
  imagem: StaticImageData;
  etiqueta: string;
  titulo: string;
  texto: string;
  // Botão ou link com o próximo passo
  children?: ReactNode;
};

// === Seção: Aviso de lista vazia (Sem dono e Feedbacks) ===
export default function AvisoVazio({ imagem, etiqueta, titulo, texto, children }: PropsAvisoVazio) {
  return (
    <div className="avisoVazio" role="status">
      <div className="avisoVazio__arte" aria-hidden="true">
        <Image src={imagem} alt="" sizes="240px" className="avisoVazio__imagem" />
      </div>
      <div className="avisoVazio__conteudo">
        <p className="avisoVazio__etiqueta">{etiqueta}</p>
        <h2 className="avisoVazio__titulo">{titulo}</h2>
        <p className="avisoVazio__texto">{texto}</p>
        {children && <div className="avisoVazio__acoes">{children}</div>}
      </div>
    </div>
  );
}
