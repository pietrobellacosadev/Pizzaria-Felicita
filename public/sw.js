// O aplicativo abre mesmo sem internet. Com internet, vale sempre o que está publicado.
// Conta, endereços e pedidos nunca ficam guardados aqui.
const CAIXA = "felicita-1";

// Os arquivos da página já desceram antes de este começar a valer: sem buscá-los aqui, a primeira abertura sem internet seria uma tela branca.
self.addEventListener("install", (e) => e.waitUntil(caches.open(CAIXA).then(async (c) => c.addAll(["/", "/api/cardapio", ...(await (await fetch("/")).text()).match(/\/assets\/[^"]+/g)])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate" && pathname.startsWith("/api/")) return; // a ida e a volta do Google não são páginas do site
  if (e.request.mode === "navigate") return e.respondWith(daRede(e.request, "/")); // toda página do site é o mesmo arquivo
  if (origin === location.origin && /^\/(marca\/|api\/cardapio$)/.test(pathname)) return e.respondWith(daRede(e.request, e.request)); // mudam sem mudar de nome
  if ((origin === location.origin && /^\/(assets|api\/fotos)\//.test(pathname)) || origin === "https://images.unsplash.com") e.respondWith(daCaixa(e.request));
});

async function daRede(pedido, chave) {
  const caixa = await caches.open(CAIXA);
  try {
    const r = await fetch(pedido);
    if (r.ok) await caixa.put(chave, r.clone());
    return r;
  } catch (e) {
    return (await caixa.match(chave)) ?? Promise.reject(e);
  }
}
/** Estes arquivos mudam de endereço quando mudam de conteúdo: a cópia serve para sempre. */
async function daCaixa(pedido) {
  const caixa = await caches.open(CAIXA);
  const copia = await caixa.match(pedido);
  if (copia) return copia;
  const r = await fetch(pedido);
  if (r.ok && !r.headers.get("content-type")?.includes("text/html")) await caixa.put(pedido, r.clone()); // arquivo que falta volta como a página inicial: não guardar
  return r;
}
