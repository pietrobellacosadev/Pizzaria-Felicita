import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";

/** Claro ou escuro, escolhido pela pessoa e guardado no aparelho. O index.html aplica antes de a página aparecer. */
const raiz = document.documentElement, ouvintes = new Set<() => void>();
export const useEscuro = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => raiz.dataset.theme === "dark");
export function trocaTema() {
  const novo = raiz.dataset.theme === "dark" ? "light" : "dark";
  const aplica = () => ((raiz.dataset.theme = novo), flushSync(() => ouvintes.forEach((f) => f())));
  // O tema novo abre em círculo a partir do botão do perfil (o desenho está no estilo.css). Navegador antigo ou com animação desligada troca direto.
  const { right = 0, top = 0 } = document.querySelector(".perfil")?.getBoundingClientRect() ?? {};
  raiz.style.setProperty("--centro", `${right - 20}px ${top + 20}px`);
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(aplica);
  else aplica();
  try { localStorage.setItem("felicita:tema", novo); } catch {} // sem espaço ou em aba anônima, vale só para esta visita
}
