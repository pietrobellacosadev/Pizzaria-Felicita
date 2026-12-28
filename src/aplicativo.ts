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
/** O iPhone não tem convite: a pessoa instala pelo botão Compartilhar. */
export const iphoneSemAplicativo = /iPhone|iPad/.test(navigator.userAgent) && !matchMedia("(display-mode: standalone)").matches;
