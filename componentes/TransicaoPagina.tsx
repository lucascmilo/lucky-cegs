import { ViewTransition, type ReactNode } from "react";
import { TROCA_DE_PAGINA } from "@/lib/navegacao";

// === Seção: Transição entre páginas ===
// A página antiga esmaece e a nova sobe de leve, só nos links marcados com TROCA_DE_PAGINA (menu, logo e rodapé).
// Salvar, filtrar ou enviar uma foto também atualizam a tela, mas sem animação.
export default function TransicaoPagina({ children }: { children: ReactNode }) {
  return (
    <ViewTransition default={{ [TROCA_DE_PAGINA[0]]: "pagina-troca", default: "none" }}>{children}</ViewTransition>
  );
}
