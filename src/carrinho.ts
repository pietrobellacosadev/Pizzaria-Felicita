import { useSyncExternalStore } from "react";
import type { Item } from "../compartilhado/cardapio.ts";
import { useCardapio } from "./cardapio.ts";

/** O carrinho fica guardado neste aparelho, igual em todas as abas. */
export type Linha = { id: number; qtd: number; obs: string };
const CHAVE = "felicita:carrinho";
export const LIMITE = 50; // por linha, o mesmo do servidor

const ler = (): Linha[] => {
  try {
    return (JSON.parse(localStorage[CHAVE]) as Linha[]).filter((l) => Number.isInteger(l.id));
  } catch {
    return []; // nada salvo, texto estragado ou armazenamento bloqueado
  }
};
let linhas = ler();
const ouvintes = new Set<() => void>();
const avisa = () => ouvintes.forEach((f) => f());
addEventListener("storage", (e) => e.key === CHAVE && ((linhas = ler()), avisa()));

function muda(novas: Linha[]) {
  linhas = novas;
  try {
    localStorage[CHAVE] = JSON.stringify(novas);
  } catch {} // vale só nesta visita
  avisa();
}
export const esvazia = () => muda([]);
/** Esquece o que esgotou ou saiu do cardápio. */
export const soEstas = (ficam: { linha: Linha }[]) => muda(ficam.map((l) => l.linha));
export function adiciona(id: number, qtd: number, obs: string) {
  const i = linhas.findIndex((l) => l.id === id && l.obs === obs);
  muda(i < 0 ? [...linhas, { id, qtd, obs }] : linhas.with(i, { ...linhas[i], qtd: Math.min(LIMITE, linhas[i].qtd + qtd) }));
}
/** Zero tira a linha. */
export const mudaQtd = (linha: Linha, qtd: number) => muda(qtd ? linhas.map((l) => (l === linha ? { ...l, qtd } : l)) : linhas.filter((l) => l !== linha));

/** `linhas` tem só o que dá para pedir agora, e `sumiram` conta o que esgotou ou saiu do cardápio. */
export function useCarrinho() {
  const guardadas = useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => linhas);
  const { secoes } = useCardapio();
  const itens = new Map(secoes?.flatMap((s) => s.itens).filter((i) => !i.esgotado).map((i) => [i.id, i]));
  const comItem = guardadas.map((linha) => ({ linha, item: itens.get(linha.id) })).filter((l): l is { linha: Linha; item: Item } => !!l.item);
  return { linhas: comItem, qtd: comItem.reduce((s, l) => s + l.linha.qtd, 0), total: comItem.reduce((s, l) => s + l.linha.qtd * l.item.preco, 0), sumiram: secoes ? guardadas.length - comItem.length : 0 };
}
