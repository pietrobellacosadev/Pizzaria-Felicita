import { useSyncExternalStore } from "react";

/** O site como aplicativo na tela de início. */
type Convite = Event & { prompt: () => Promise<unknown> };
let convite: Convite | null = null; // o navegador só entrega quando ainda dá para instalar
const ouvintes = new Set<() => void>();
const guarda = (c: Convite | null) => ((convite = c), ouvintes.forEach((f) => f()));
addEventListener("beforeinstallprompt", (e) => (e.preventDefault(), guarda(e as Convite)));
addEventListener("appinstalled", () => guarda(null));
// Só no site publicado: durante o desenvolvimento, as cópias guardadas esconderiam as mudanças.
if (import.meta.env.PROD && "serviceWorker" in navigator) addEventListener("load", () => void navigator.serviceWorker.register("/sw.js").catch(() => {})); // sem ele o site funciona igual

export const useConvite = () => useSyncExternalStore((f) => (ouvintes.add(f), () => void ouvintes.delete(f)), () => convite);
export const instalar = () => convite?.prompt().finally(() => guarda(null)); // cada convite vale uma vez
export const jaInstalado = matchMedia("(display-mode: standalone)").matches;
/** O iPad se apresenta como um Mac, mas com tela de toque. */
export const ios = /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** Sem convite do navegador (o iPhone nunca dá), a pessoa instala pelo menu dele. */
export const comoInstalar = ios ? "Toque em Compartilhar e depois em Adicionar à Tela de Início." : "Abra o menu do navegador e escolha Instalar aplicativo ou Adicionar à tela inicial.";
