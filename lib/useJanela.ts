import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from "react";

// === Seção: Memória da guia ===
// Vale só para esta guia e sobrevive a recarregar (o navegador pode descartar uma guia parada há muito tempo).
const PREFIXO = "lucky-cegs:janela:";

function ler<T>(chave: string): T | null {
  try {
    const bruto = window.sessionStorage.getItem(PREFIXO + chave);
    return bruto ? (JSON.parse(bruto) as T) : null;
  } catch {
    return null;
  }
}

function gravar(chave: string, texto: string | null) {
  try {
    if (texto === null) window.sessionStorage.removeItem(PREFIXO + chave);
    else window.sessionStorage.setItem(PREFIXO + chave, texto);
  } catch {
    // Sem acesso ao armazenamento: a janela funciona, só não volta depois de recarregar
  }
}

const semInscricao = () => () => {};

// === Seção: Qual janela está aberta ===
// Recarregar a página reabre a mesma janela. "vez" vai na key: cada abertura monta uma janela nova.
// "porEndereco" abre por um link: { novo: "novoItem" } abre a janela "novoItem" em ?novo=1.
export function useJanelaAberta<T extends string>(chave: string, porEndereco?: Record<string, T>) {
  const noNavegador = useSyncExternalStore(semInscricao, () => true, () => false);
  const [janela, setJanela] = useState<T | null>(() => ler<T>(chave));
  const [vez, setVez] = useState(0);

  useEffect(() => gravar(chave, janela && JSON.stringify(janela)), [chave, janela]);

  function abrir(qual: T) {
    setJanela(qual);
    setVez((anterior) => anterior + 1);
  }

  // O parâmetro sai do endereço na hora: se ficasse, atualizar a página depois de salvar abriria a janela de novo
  const abrirPeloEndereco = useEffectEvent(() => {
    const endereco = new URL(window.location.href);
    for (const [parametro, qual] of Object.entries(porEndereco ?? {})) {
      if (endereco.searchParams.get(parametro) !== "1") continue;
      endereco.searchParams.delete(parametro);
      window.history.replaceState(window.history.state, "", endereco);
      abrir(qual);
    }
  });
  useEffect(() => {
    const tempo = window.setTimeout(() => abrirPeloEndereco());
    return () => window.clearTimeout(tempo);
  }, []);

  return { janela: noNavegador ? janela : null, vez, abrir, fechar: () => setJanela(null) };
}

// === Seção: Rascunho do que foi preenchido ===
// "inicio" é o que a janela mostra ao abrir: o rascunho guardado ou, sem ele, os valores de partida.
export function useRascunho<T extends object>(chave: string, partida: () => T) {
  const [inicial] = useState(partida);
  const [inicio] = useState<T>(() => ({ ...inicial, ...ler<Partial<T>>(`rascunho:${chave}`) }));
  return { inicial, inicio };
}

export function useGuardarRascunho(chave: string, atual: object, alterado: boolean) {
  const texto = alterado ? JSON.stringify(atual) : null;
  useEffect(() => gravar(`rascunho:${chave}`, texto), [chave, texto]);
}

export function apagarRascunho(chave: string) {
  gravar(`rascunho:${chave}`, null);
}

// === Seção: Abrir e fechar o <dialog> ===
// Abre ao montar e fecha ao desmontar: para fechar, quem mostra a janela deixa de mostrá-la.
// O navegador também pode fechar sozinho (Esc logo depois de carregar, por exemplo): nesse caso chama "aoFecharSozinho".
export function useDialogo(aoFecharSozinho: () => void) {
  const referencia = useRef<HTMLDialogElement>(null);
  const fechouSozinho = useEffectEvent(aoFecharSozinho);

  useEffect(() => {
    const dialogo = referencia.current;
    if (!dialogo) return;
    function aoFechar() {
      if (!dialogo?.open) fechouSozinho();
    }
    if (!dialogo.open) dialogo.showModal();
    dialogo.addEventListener("close", aoFechar);
    return () => {
      dialogo.removeEventListener("close", aoFechar);
      dialogo.close();
    };
  }, []);

  return referencia;
}
