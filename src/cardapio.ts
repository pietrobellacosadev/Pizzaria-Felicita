import { useSyncExternalStore } from "react";
import type { Secao } from "../compartilhado/cardapio.ts";
import { api } from "./api.ts";

/** O cardápio que a pizzaria edita no painel. `secoes` fica indefinido enquanto carrega; com ele na tela, uma falha ao atualizar não incomoda. */
let estado: { secoes?: Secao[]; erro: string } = { erro: "" };
const ouvintes = new Set<() => void>();
let ultima = 0;
export async function atualizaCardapio() {
  const vez = ++ultima;
  const novo = await api<Secao[]>("/cardapio").then((secoes) => ({ secoes, erro: "" }), (e: Error) => ({ ...estado, erro: e.message }));
  if (vez !== ultima) return; // com várias releituras ao mesmo tempo, só a última vale
  estado = novo;
  ouvintes.forEach((f) => f());
}
atualizaCardapio();
// O aplicativo pode passar dias aberto: ao voltar para ele, preços e esgotados são relidos.
addEventListener("visibilitychange", () => document.visibilityState === "visible" && atualizaCardapio());

export const useCardapio = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => estado);
