import { useSyncExternalStore } from "react";
import { ITENS } from "../compartilhado/cardapio.ts";

/** O carrinho fica guardado neste aparelho, igual em todas as abas. */
export type Linha = { id: string; qtd: number; obs: string };
const CHAVE = "felicita:carrinho";
export const LIMITE = 50; // por linha, o mesmo do servidor

// Item que saiu do cardápio sai do carrinho.
const ler = (): Linha[] => {
  try {
    return (JSON.parse(localStorage[CHAVE]) as Linha[]).filter((l) => ITENS.some((i) => i.id === l.id));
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
export function adiciona(id: string, qtd: number, obs: string) {
  const i = linhas.findIndex((l) => l.id === id && l.obs === obs);
  muda(i < 0 ? [...linhas, { id, qtd, obs }] : linhas.with(i, { ...linhas[i], qtd: Math.min(LIMITE, linhas[i].qtd + qtd) }));
}
/** Zero tira a linha. */
export const mudaQtd = (linha: Linha, qtd: number) => muda(qtd ? linhas.map((l) => (l === linha ? { ...l, qtd } : l)) : linhas.filter((l) => l !== linha));

export function useCarrinho() {
  const guardadas = useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => linhas);
  const comItem = guardadas.map((linha) => ({ linha, item: ITENS.find((i) => i.id === linha.id)! }));
  return { linhas: comItem, qtd: guardadas.reduce((s, l) => s + l.qtd, 0), total: comItem.reduce((s, l) => s + l.linha.qtd * l.item.preco, 0) };
}
