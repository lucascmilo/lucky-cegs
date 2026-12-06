"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { juntarClasses } from "@/lib/classes";
import { obterLinksNavegacao, TROCA_DE_PAGINA } from "@/lib/navegacao";
import type { CaixaDeEntrada } from "@/lib/notificacoes";
import type { UsuarioAtual } from "@/lib/sessao";
import coracaoBranco from "@/public/imagens/coracao-branco.svg";
import { IconeMenu } from "./Icones";
import MenuUsuario from "./MenuUsuario";
import SinoNotificacoes from "./SinoNotificacoes";
import "@/estilos/componentes/Cabecalho.css";

// === Seção: Tipos ===
type PropsMenuCabecalho = {
  usuario: UsuarioAtual | null;
  notificacoes?: CaixaDeEntrada | null;
  // Enquanto a sessão carrega, o botão de conta fica invisível (sem piscar "Entrar")
  carregando?: boolean;
  // Endereço atual, para marcar o link ativo (fica vazio enquanto carrega)
  caminhoAtual?: string;
};

// === Seção: Menu já com o endereço atual ===
// Separado porque ler o endereço só é permitido depois do carregamento (dentro de <Suspense>).
export function MenuCabecalhoComCaminho(props: Omit<PropsMenuCabecalho, "caminhoAtual">) {
  return <MenuCabecalho {...props} caminhoAtual={usePathname()} />;
}

// === Seção: Menu do cabeçalho ===
export default function MenuCabecalho({
  usuario,
  notificacoes,
  carregando = false,
  caminhoAtual,
}: PropsMenuCabecalho) {
  const [menuAberto, setMenuAberto] = useState(false);

  const links = obterLinksNavegacao(usuario?.papel ?? null);

  useEffect(() => {
    if (!menuAberto) return;
    function aoPressionarTecla(evento: KeyboardEvent) {
      if (evento.key === "Escape") setMenuAberto(false);
    }
    window.addEventListener("keydown", aoPressionarTecla);
    return () => window.removeEventListener("keydown", aoPressionarTecla);
  }, [menuAberto]);

  // "/" só fica ativo na própria página inicial; os demais também nas subpáginas
  function linkEstaAtivo(destino: string) {
    if (!caminhoAtual) return false;
    return destino === "/" ? caminhoAtual === "/" : caminhoAtual.startsWith(destino);
  }

  return (
    <>
      {/* === Seção: Botão do menu mobile === */}
      <button
        type="button"
        className="cabecalho__botaoMenu"
        onClick={() => setMenuAberto((aberto) => !aberto)}
        aria-expanded={menuAberto}
        aria-controls="navegacao-principal"
        aria-label={menuAberto ? "Fechar menu" : "Abrir menu"}
      >
        <IconeMenu aberto={menuAberto} />
      </button>

      {/* === Seção: Links de navegação === */}
      <nav
        id="navegacao-principal"
        className={juntarClasses(
          "cabecalho__navegacao",
          menuAberto && "cabecalho__navegacaoAberta",
        )}
        aria-label="Navegação principal"
      >
        <ul className="cabecalho__listaLinks">
          {links.map((link) => {
            const ativo = linkEstaAtivo(link.destino);
            return (
              <li key={link.destino}>
                <Link
                  href={link.destino}
                  transitionTypes={TROCA_DE_PAGINA}
                  onClick={() => setMenuAberto(false)}
                  className={juntarClasses("cabecalho__link", ativo && "cabecalho__linkAtivo")}
                  aria-current={ativo ? "page" : undefined}
                >
                  {link.rotulo}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* === Seção: Conta === */}
      <div className={juntarClasses("cabecalho__conta", carregando && "cabecalho__contaCarregando")}>
        {usuario ? (
          <div className="cabecalho__contaLogada">
            {notificacoes && <SinoNotificacoes {...notificacoes} gom={usuario.papel === "admin"} />}
            <MenuUsuario usuario={usuario} />
          </div>
        ) : (
          <Link
            href="/entrar"
            className="cabecalho__botaoConta"
            aria-label="Entrar para ver suas caixas"
          >
            <span className="cabecalho__circuloCoracao">
              <Image src={coracaoBranco} alt="" className="cabecalho__coracaoBotao" />
              <span className="cabecalho__avisoLogin" aria-hidden="true" />
            </span>
            <span className="cabecalho__textoConta">
              <span>Entrar</span>
              <span className="cabecalho__dicaConta">para ver suas caixas</span>
            </span>
          </Link>
        )}
      </div>
    </>
  );
}