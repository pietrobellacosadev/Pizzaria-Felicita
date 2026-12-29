import api from "../../worker/index.ts";

/** O Cloudflare Pages chama esta função em tudo o que começa com /api/. O resto do site são arquivos. */
export const onRequest = (c: { request: Request; env: never; waitUntil: (p: Promise<unknown>) => void }) =>
  api.fetch(c.request, c.env, { waitUntil: (p) => c.waitUntil(p), passThroughOnException() {}, props: {} });
