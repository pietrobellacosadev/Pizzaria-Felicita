import { useEffect, useState } from "react";
import { api } from "./api.ts";
import { jaInstalado } from "./aplicativo.ts";

/** As notificações neste aparelho. "instalar": o iPhone só aceita com o site na tela de início. */
type Avisos = "ligados" | "desligados" | "negados" | "instalar" | "nao";
const temComo = import.meta.env.PROD && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window; // sem o sw.js, que só roda no site publicado, não há quem receba
const agora = (): Avisos => (!temComo ? (/iPhone|iPad/.test(navigator.userAgent) && !jaInstalado ? "instalar" : "nao") : Notification.permission === "denied" ? "negados" : "desligados");

async function inscreve() {
  const { pushManager } = await navigator.serviceWorker.ready, { chave } = await api<{ chave: string }>("/avisos");
  const opcoes = { userVisibleOnly: true, applicationServerKey: chave };
  const inscricao = await pushManager.subscribe(opcoes).catch(async () => {
    await (await pushManager.getSubscription())?.unsubscribe(); // feita com outra chave do site
    return pushManager.subscribe(opcoes);
  });
  await api("/avisos", inscricao.toJSON());
}

/** Quem já deixou não precisa pedir de novo: a cada abertura o aparelho é preso à conta que está aberta agora. */
export function useAvisos() {
  const [avisos, setAvisos] = useState(agora);
  const liga = async () => {
    await inscreve().catch(() => { throw new Error("Não deu para ligar as notificações neste navegador. Esta tela continua se atualizando sozinha."); });
    setAvisos("ligados");
  };
  useEffect(() => { if (temComo && Notification.permission === "granted") liga().catch(() => {}); }, []);
  const pede = async () => ((await Notification.requestPermission()) === "granted" ? liga() : setAvisos(agora()));
  return { avisos, pede };
}
