"use server";

import { and, eq, inArray, ne, sql } from "drizzle-orm";
import type { BatchItem } from "drizzle-orm/batch";
import { refresh, updateTag } from "next/cache";
import { user } from "@/auth-schema";
import { db } from "@/db";
import { avisoCaixa, caixa, parte, proofGom, registro, situacaoCaixa } from "@/db/schema";
import { ORIGENS, TAMANHO_MAXIMO_AVISO } from "@/lib/configuracoes";
import type { EtapaCaixa } from "@/lib/etapas";
import { formatarReais } from "@/lib/formatacao";
import { type NovaNotificacao, inserirNotificacoes } from "@/lib/notificacoes";
import { calcularValorParte, CATEGORIAS_LOTE, chaveAlbum, type Unitarios } from "@/lib/loteInterTaxa";
import { ERRO_NUMERO_CAIXA, limparNumeroCaixa, numeroCaixaValido } from "@/lib/nomeCaixa";
import { lerNumero } from "@/lib/planilhaCaixa";
import { obterUsuarioAtual } from "@/lib/sessao";

type Resultado = { ok: true } | { ok: false; erro: string };
type ResultadoLote = { ok: true; atualizadas: number } | { ok: false; erro: string };

async function ehGom() {
  return (await obterUsuarioAtual())?.papel === "admin";
}

// === Seção: Caixas (nova, editar e excluir) ===
// O nome é sempre "Caixa <número> <origem>" e não pode repetir. A situação muda só pela faixa da caixa
// (onde os joiners recebem aviso), então editar não mexe nela.
type DadosCaixa = {
  numero: string;
  origem: string;
  situacao: EtapaCaixa;
  abertura: string;
  observacao: string;
};

type ResultadoCaixa =
  | { ok: true; id: number }
  | { ok: false; erro?: string; erros: Record<string, string> };

const TAMANHO_MAXIMO_OBSERVACAO = 1000;

function limparUsername(texto: string) {
  return texto.trim().replace(/^@/, "").toLowerCase();
}

function paraCentavos(valor: number): number {
  return Math.round(valor * 100);
}

function deCentavos(centavos: number): string {
  return (centavos / 100).toFixed(2);
}

async function conferirCaixa(dados: DadosCaixa, idAtual?: number) {
  const erros: Record<string, string> = {};
  const numero = limparNumeroCaixa(dados.numero, dados.origem);
  if (!numeroCaixaValido(numero)) erros.numero = ERRO_NUMERO_CAIXA;
  if (!(dados.origem in ORIGENS)) erros.origem = "Escolha a origem.";
  if (!situacaoCaixa.enumValues.includes(dados.situacao)) erros.situacao = "Escolha a situação.";
  const abertura = dados.abertura.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(abertura) || Number.isNaN(Date.parse(abertura))) {
    erros.abertura = "Escolha a data de abertura.";
  }

  const nome = `Caixa ${numero} ${dados.origem}`;
  if (!erros.numero && !erros.origem) {
    const [repetida] = await db
      .select({ id: caixa.id })
      .from(caixa)
      .where(
        and(
          sql`lower(${caixa.nome}) = ${nome.toLowerCase()}`,
          idAtual ? ne(caixa.id, idAtual) : undefined,
        ),
      );
    if (repetida) erros.numero = `Já existe a ${nome}.`;
  }

  return {
    erros,
    nome,
    abertura,
    observacao: dados.observacao.trim().slice(0, TAMANHO_MAXIMO_OBSERVACAO) || null,
  };
}

export async function criarCaixa(dados: DadosCaixa): Promise<ResultadoCaixa> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode criar caixas.", erros: {} };
  const { erros, nome, abertura, observacao } = await conferirCaixa(dados);
  if (Object.keys(erros).length > 0) return { ok: false, erros };

  const [nova] = await db
    .insert(caixa)
    .values({ nome, origem: dados.origem, situacao: dados.situacao, abertura, observacao })
    .returning({ id: caixa.id });
  refresh();
  return { ok: true, id: nova.id };
}

export async function editarCaixa(caixaId: number, dados: DadosCaixa): Promise<ResultadoCaixa> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode editar caixas.", erros: {} };
  if (!Number.isInteger(caixaId)) return { ok: false, erro: "Caixa inválida.", erros: {} };
  const { erros, nome, abertura, observacao } = await conferirCaixa(dados, caixaId);
  if (Object.keys(erros).length > 0) return { ok: false, erros };

  const [editada] = await db
    .update(caixa)
    .set({ nome, origem: dados.origem, abertura, observacao })
    .where(eq(caixa.id, caixaId))
    .returning({ id: caixa.id });
  if (!editada) return { ok: false, erro: "Essa caixa não existe mais.", erros: {} };

  // O título da aba guarda o nome em cache
  updateTag(`caixa-${caixaId}`);
  refresh();
  return { ok: true, id: caixaId };
}

// Só caixa vazia (sem itens e sem proofs) pode ser excluída
export async function excluirCaixa(caixaId: number): Promise<Resultado> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode excluir caixas." };
  if (!Number.isInteger(caixaId)) return { ok: false, erro: "Caixa inválida." };

  const [item] = await db
    .select({ id: registro.id })
    .from(registro)
    .where(eq(registro.caixaId, caixaId))
    .limit(1);
  if (item) {
    return { ok: false, erro: "A caixa ainda tem itens. Mova ou exclua os itens antes." };
  }
  const [proof] = await db
    .select({ id: proofGom.id })
    .from(proofGom)
    .where(eq(proofGom.caixaId, caixaId))
    .limit(1);
  if (proof) {
    return { ok: false, erro: "A caixa tem proofs enviadas. Remova as proofs antes." };
  }

  await db.delete(caixa).where(eq(caixa.id, caixaId));
  updateTag(`caixa-${caixaId}`);
  refresh();
  return { ok: true };
}

// === Seção: Aviso da GOM para os joiners de uma caixa ===
// Vai para o sino de todos os joiners da caixa ou de um só (pelo user)
export async function postarAviso(
  caixaId: number,
  mensagem: string,
  para: "todos" | string,
): Promise<{ ok: true; enviados: number } | { ok: false; erro: string }> {
  if (!(await ehGom())) return { ok: false, erro: "Só a GOM pode postar avisos." };
  const texto = mensagem.trim().replace(/\s+/g, " ");
  if (texto.length < 3) return { ok: false, erro: "Escreva o aviso." };
  if (texto.length > TAMANHO_MAXIMO_AVISO) {
    return { ok: false, erro: `Use no máximo ${TAMANHO_MAXIMO_AVISO} caracteres.` };
  }

  const [dados] = Number.isInteger(caixaId)
    ? await db.select({ nome: caixa.nome }).from(caixa).where(eq(caixa.id, caixaId))
    : [];
  if (!dados) return { ok: false, erro: "Caixa não encontrada." };

  const alvo = para === "todos" ? "todos" : limparUsername(para);
  const joiners = await db
    .selectDistinct({ userId: parte.userId, user: user.username })
    .from(parte)
    .innerJoin(registro, eq(parte.registroId, registro.id))
    .innerJoin(user, eq(parte.userId, user.id))
    .where(eq(registro.caixaId, caixaId));
  const destino = alvo === "todos" ? joiners : joiners.filter((j) => j.user === alvo);
  const destinatarios = destino.filter(
    (j): j is { userId: string; user: string | null } => Boolean(j.userId),
  );
  if (destinatarios.length === 0) {
    return {
      ok: false,
      erro:
        alvo === "todos"
          ? "A caixa ainda não tem joiners."
          : "Esse joiner não tem itens nessa caixa.",
    };
  }

  await db.batch([
    inserirNotificacoes(
      destinatarios.map(({ userId }) => ({
        userId,
        tipo: "aviso",
        texto: `Aviso da ${dados.nome}: ${texto}`,
        link: `/caixas/${caixaId}`,
      })),
    ),
    db.insert(avisoCaixa).values({
      caixaId,
      texto,
      para: alvo === "todos" ? null : destinatarios[0].user,
      enviados: destinatarios.length,
    }),
  ] as [BatchItem<"pg">, ...BatchItem<"pg">[]]);
  refresh();
  return { ok: true, enviados: destinatarios.length };
}

// === Seção: Lançar inter e taxa da caixa toda, por unidade de cada categoria e de cada álbum ===
// Campo em branco = mantém o valor daquela categoria; itens mistos somam as categorias (ver lib/loteInterTaxa.ts)
export type EntradaLote = { inter: Record<string, string>; taxa: Record<string, string> };
type ResultadoInterTaxaLote =
  | { ok: true; atualizadas: number }
  | { ok: false; erro: string; campo?: string };

export async function aplicarInterTaxaLote(caixaId: number, entrada: EntradaLote): Promise<ResultadoInterTaxaLote> {
  if (!(await ehGom())) {
    return { ok: false, erro: "Só a GOM pode lançar inter ou taxa em lote." };
  }
  if (!Number.isInteger(caixaId) || caixaId < 1) {
    return { ok: false, erro: "Caixa inválida." };
  }

  const [dadosCaixa] = await db
    .select({ id: caixa.id, nome: caixa.nome, valoresLote: caixa.valoresLote })
    .from(caixa)
    .where(eq(caixa.id, caixaId));
  if (!dadosCaixa) return { ok: false, erro: "Caixa não encontrada." };

  const partesDaCaixa = await db
    .select({
      parteId: parte.id,
      userId: parte.userId,
      nomeRegistro: registro.nome,
      qtdAlbumRegistro: registro.qtdAlbum,
      qtdPc: parte.qtdPc,
      qtdPostcard: parte.qtdPostcard,
      qtdSmini: parte.qtdSmini,
      qtdItens: parte.qtdItens,
      qtdAlbum: parte.qtdAlbum,
      inter: parte.inter,
      taxa: parte.taxa,
    })
    .from(parte)
    .innerJoin(registro, eq(parte.registroId, registro.id))
    .where(eq(registro.caixaId, caixaId));

  // Só valem as categorias fixas e os álbuns (inclusive sets e itens mistos) que existem na caixa
  const chavesValidas = new Set<string>([
    ...CATEGORIAS_LOTE.map((categoria) => categoria.chave),
    ...partesDaCaixa.filter((p) => p.qtdAlbumRegistro > 0 || p.qtdAlbum > 0).map((p) => chaveAlbum(p.nomeRegistro)),
  ]);
  const novos: { inter: Unitarios; taxa: Unitarios } = { inter: {}, taxa: {} };
  for (const tipo of ["inter", "taxa"] as const) {
    for (const [chave, texto] of Object.entries(entrada[tipo] ?? {})) {
      if (!chavesValidas.has(chave) || !texto.trim()) continue;
      const valor = lerNumero(texto);
      if (valor === null || Number.isNaN(valor) || valor < 0) {
        return { ok: false, erro: `Valor de ${tipo} inválido.`, campo: `${tipo}:${chave}` };
      }
      novos[tipo][chave] = paraCentavos(valor);
    }
  }
  if (Object.keys(novos.inter).length === 0 && Object.keys(novos.taxa).length === 0) {
    return { ok: false, erro: "Preencha pelo menos um valor por unidade." };
  }

  const anteriores = { inter: dadosCaixa.valoresLote?.inter ?? {}, taxa: dadosCaixa.valoresLote?.taxa ?? {} };
  const paraCentavosOuNulo = (valor: string | null) => (valor === null ? null : paraCentavos(Number(valor)));

  const operacoes: BatchItem<"pg">[] = [];
  // Por joiner: se o inter/taxa de algum item mudou e quanto fica o total dele na caixa (para um aviso só)
  const porJoiner = new Map<string, { interMudou: boolean; taxaMudou: boolean; inter: number; taxa: number }>();
  // Só as partes com dono recebem valor; num set com partes sem dono, as que já têm dono entram normalmente
  for (const p of partesDaCaixa) {
    if (!p.userId) continue;
    const mudancas: { inter?: string; interPago?: boolean; taxa?: string; taxaPago?: boolean } = {};
    const interAtual = paraCentavosOuNulo(p.inter);
    const interNovo = calcularValorParte(p, novos.inter, anteriores.inter, interAtual);
    // Só volta a "a pagar" quando o valor muda de fato
    if (interNovo !== null && interNovo !== interAtual) {
      mudancas.inter = deCentavos(interNovo);
      mudancas.interPago = false;
    }
    const taxaAtual = paraCentavosOuNulo(p.taxa);
    const taxaNova = calcularValorParte(p, novos.taxa, anteriores.taxa, taxaAtual);
    if (taxaNova !== null && taxaNova !== taxaAtual) {
      mudancas.taxa = deCentavos(taxaNova);
      mudancas.taxaPago = false;
    }
    if (Object.keys(mudancas).length > 0) {
      operacoes.push(db.update(parte).set(mudancas).where(eq(parte.id, p.parteId)));
    }
    const joiner = porJoiner.get(p.userId) ?? { interMudou: false, taxaMudou: false, inter: 0, taxa: 0 };
    joiner.interMudou ||= mudancas.inter !== undefined;
    joiner.taxaMudou ||= mudancas.taxa !== undefined;
    joiner.inter += (mudancas.inter !== undefined ? interNovo : interAtual) ?? 0;
    joiner.taxa += (mudancas.taxa !== undefined ? taxaNova : taxaAtual) ?? 0;
    porJoiner.set(p.userId, joiner);
  }
  const partesAtualizadas = operacoes.length;

  // === Avisos aos joiners: um por pessoa, só para quem teve algum valor adicionado ou alterado ===
  const avisos: NovaNotificacao[] = [];
  for (const [userId, j] of porJoiner) {
    if (!j.interMudou && !j.taxaMudou) continue;
    const reais = (centavos: number) => formatarReais(centavos / 100);
    const texto =
      j.interMudou && j.taxaMudou
        ? `O frete inter e a taxa da ${dadosCaixa.nome} foram atualizados: frete ${reais(j.inter)} e taxa ${reais(j.taxa)} no total.`
        : j.interMudou
          ? `O frete inter da ${dadosCaixa.nome} foi atualizado: ${reais(j.inter)} no total.`
          : `A taxa da ${dadosCaixa.nome} foi atualizada: ${reais(j.taxa)} no total.`;
    avisos.push({
      userId,
      tipo: j.interMudou ? "frete" : "taxa",
      texto: `${texto} O valor já está em Meus itens.`,
      link: "/meus-itens",
    });
  }
  if (avisos.length > 0) operacoes.push(inserirNotificacoes(avisos));

  // Guarda os valores por unidade para a próxima vez (os campos em branco continuam com o último lançado)
  operacoes.push(
    db
      .update(caixa)
      .set({
        valoresLote: {
          inter: { ...anteriores.inter, ...novos.inter },
          taxa: { ...anteriores.taxa, ...novos.taxa },
        },
      })
      .where(eq(caixa.id, caixaId)),
  );
  await db.batch(operacoes as [BatchItem<"pg">, ...BatchItem<"pg">[]]);

  refresh();
  return { ok: true, atualizadas: partesAtualizadas };
}

// === Seção: Marcar como pago o frete inter e/ou taxa de um joiner numa caixa ===
export async function marcarFreteTaxaPagoJoiner(
  caixaId: number,
  joinerUserId: string,
  opcoes: { inter?: boolean; taxa?: boolean },
): Promise<ResultadoLote> {
  if (!(await ehGom())) {
    return { ok: false, erro: "Só a GOM pode marcar pagamentos." };
  }
  if (!Number.isInteger(caixaId) || caixaId < 1 || !joinerUserId.trim()) {
    return { ok: false, erro: "Caixa ou joiner inválido." };
  }

  const marcarInter = Boolean(opcoes.inter);
  const marcarTaxa = Boolean(opcoes.taxa);
  if (!marcarInter && !marcarTaxa) {
    return { ok: false, erro: "Escolha inter, taxa ou ambos para marcar como pago." };
  }

  const [dadosCaixa] = await db
    .select({ id: caixa.id, nome: caixa.nome })
    .from(caixa)
    .where(eq(caixa.id, caixaId));
  if (!dadosCaixa) return { ok: false, erro: "Caixa não encontrada." };

  const partesAlvo = await db
    .select({
      parteId: parte.id,
      inter: parte.inter,
      taxa: parte.taxa,
    })
    .from(parte)
    .innerJoin(registro, eq(parte.registroId, registro.id))
    .where(and(eq(registro.caixaId, caixaId), eq(parte.userId, joinerUserId)));

  if (partesAlvo.length === 0) {
    return { ok: false, erro: "Esse joiner não possui itens nesta caixa." };
  }

  const idsParaAtualizar: number[] = [];
  for (const p of partesAlvo) {
    const temInterLancado = marcarInter && p.inter !== null;
    const temTaxaLancada = marcarTaxa && p.taxa !== null;
    if (temInterLancado || temTaxaLancada) {
      idsParaAtualizar.push(p.parteId);
    }
  }

  if (idsParaAtualizar.length === 0) {
    return {
      ok: false,
      erro: "Não há valores de inter ou taxa lançados para marcar como pagos.",
    };
  }

  const setPagamento: { interPago?: boolean; taxaPago?: boolean } = {};
  if (marcarInter) setPagamento.interPago = true;
  if (marcarTaxa) setPagamento.taxaPago = true;

  const notificacoes: Parameters<typeof inserirNotificacoes>[0] = [];
  if (marcarInter) {
    notificacoes.push({
      userId: joinerUserId,
      tipo: "frete",
      texto: `A GOM marcou o seu frete inter da ${dadosCaixa.nome} como pago.`,
      link: `/caixas/${caixaId}`,
    });
  }
  if (marcarTaxa) {
    notificacoes.push({
      userId: joinerUserId,
      tipo: "taxa",
      texto: `A GOM marcou a sua taxa da ${dadosCaixa.nome} como paga.`,
      link: `/caixas/${caixaId}`,
    });
  }

  await db.batch([
    db
      .update(parte)
      .set(setPagamento)
      .where(and(inArray(parte.id, idsParaAtualizar), eq(parte.userId, joinerUserId))),
    ...(notificacoes.length > 0 ? [inserirNotificacoes(notificacoes)] : []),
  ] as [BatchItem<"pg">, ...BatchItem<"pg">[]]);

  refresh();
  return { ok: true, atualizadas: idsParaAtualizar.length };
}