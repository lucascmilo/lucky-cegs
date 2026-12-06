import Link from "next/link";
import AvisoVazio from "@/componentes/AvisoVazio";
import type { SemDonoGom } from "@/lib/semDonoGom";
import modeloGomSemDono from "@/public/imagens/modelo-gom-sem-dono.png";
import FaixaSemDono from "./FaixaSemDono";
import TabelaSemDonoGom from "./TabelaSemDonoGom";
import "@/estilos/paginas/SemDono.css";

function contar(quantidade: number, singular: string, plural: string) {
  return `${quantidade} ${quantidade === 1 ? singular : plural}`;
}

// === Seção: Sem dono da GOM ===
// Lista os itens sem dono com os pedidos de claim; a GOM escolhe quem fica com cada um.
export default function TelaSemDonoGom({ dados }: { dados: SemDonoGom }) {
  return (
    <div className="semDono">
      <FaixaSemDono
        gom
        subtitulo={`${contar(dados.itensLivres, "item livre", "itens livres")} · ${contar(
          dados.pedidosEsperando,
          "pedido de claim esperando",
          "pedidos de claim esperando",
        )}`}
        acao={
          <Link href="/caixas?novo=1" className="botao botao__rosa semDono__acao">
            + Adicionar item
          </Link>
        }
      />

      <div className="semDono__conteudo">
        {dados.itens.length > 0 ? (
          <TabelaSemDonoGom itens={dados.itens} />
        ) : (
          <AvisoVazio
            imagem={modeloGomSemDono}
            etiqueta="TUDO JÁ TEM DONO"
            titulo="Nenhum item sobrando"
            texto="Quando um item sobrar numa caixa, ele aparece aqui com os pedidos de claim dos joiners."
          >
            <Link href="/caixas?novo=1" className="botao botao__rosa">
              + Adicionar item
            </Link>
          </AvisoVazio>
        )}
      </div>
    </div>
  );
}