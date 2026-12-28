// O aplicativo abre mesmo sem internet. Com internet, vale sempre o que está publicado.
// Conta, endereços e pedidos nunca ficam guardados aqui.
const CAIXA = "felicita-1";

self.addEventListener("install", (e) => e.waitUntil(caches.open(CAIXA).then((c) => c.add("/")).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("fetch", (e) => {
  const { origin, pathname } = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (e.request.mode === "navigate") return e.respondWith(daRede(e.request)); // toda página do site é o mesmo arquivo
  if ((origin === location.origin && /^\/(assets|marca)\//.test(pathname)) || origin === "https://images.unsplash.com") e.respondWith(daCaixa(e.request));
});

async function daRede(pedido) {
  const caixa = await caches.open(CAIXA);
  try {
    const r = await fetch(pedido);
    if (r.ok) await caixa.put("/", r.clone());
    return r;
  } catch (e) {
    return (await caixa.match("/")) ?? Promise.reject(e);
  }
}
/** Estes arquivos mudam de endereço quando mudam de conteúdo: a cópia serve para sempre. */
async function daCaixa(pedido) {
  const caixa = await caches.open(CAIXA);
  const copia = await caixa.match(pedido);
  if (copia) return copia;
  const r = await fetch(pedido);
  if (r.ok) await caixa.put(pedido, r.clone());
  return r;
}
