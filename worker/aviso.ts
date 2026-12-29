import type { D1Database } from "@cloudflare/workers-types";

/** Notificação no celular (Web Push): a mensagem vai cifrada para o aparelho (RFC 8291) e assinada com a chave do site (RFC 8292). */
export type Aparelho = { endpoint: string; p256dh: string; auth: string };
export type Aviso = { titulo: string; texto: string; rota: string };

const CURVA = { name: "ECDH", namedCurve: "P-256" }, ASSINA = { name: "ECDSA", namedCurve: "P-256" };
const de64 = (s: string) => new Uint8Array(Buffer.from(s, "base64url"));
const em64 = (b: ArrayBuffer | Uint8Array | string) => Buffer.from(b as Uint8Array).toString("base64url");
const letras = (s: string) => new TextEncoder().encode(s);

/** Só os serviços dos navegadores: o endereço vem do aparelho, e sem isto o servidor chamaria qualquer site que mandassem. */
export function enderecoDeAviso(s: string) {
  const u = URL.canParse(s) ? new URL(s) : null;
  return !!u && u.protocol === "https:" && !u.port && /(^|\.)(fcm\.googleapis\.com|jmt17\.google\.com|push\.services\.mozilla\.com|push\.apple\.com|notify\.windows\.com)$/.test(u.hostname);
}

async function deriva(segredo: ArrayBuffer | Uint8Array, sal: Uint8Array, info: Uint8Array, bytes: number) {
  const chave = await crypto.subtle.importKey("raw", segredo as BufferSource, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt: sal as BufferSource, info: info as BufferSource }, chave, bytes * 8));
}
/** `par` e `sal` só vêm de fora no teste, que confere com o exemplo da RFC. */
export async function cifra(texto: string, { p256dh, auth }: Omit<Aparelho, "endpoint">, par?: CryptoKeyPair, sal = crypto.getRandomValues(new Uint8Array(16))) {
  par ??= (await crypto.subtle.generateKey(CURVA, true, ["deriveBits"])) as CryptoKeyPair;
  const dele = de64(p256dh), meu = new Uint8Array((await crypto.subtle.exportKey("raw", par.publicKey)) as ArrayBuffer);
  const publica = await crypto.subtle.importKey("raw", dele, CURVA, false, []);
  const comum = await crypto.subtle.deriveBits({ name: "ECDH", public: publica }, par.privateKey, 256);
  const base = await deriva(comum, de64(auth), Buffer.concat([letras("WebPush: info\0"), dele, meu]), 32);
  const chave = await crypto.subtle.importKey("raw", await deriva(base, sal, letras("Content-Encoding: aes128gcm\0"), 16), "AES-GCM", false, ["encrypt"]);
  const corpo = await crypto.subtle.encrypt({ name: "AES-GCM", iv: await deriva(base, sal, letras("Content-Encoding: nonce\0"), 12) }, chave, Buffer.concat([letras(texto), new Uint8Array([2])]));
  return new Uint8Array(Buffer.concat([sal, new Uint8Array([0, 0, 16, 0, meu.length]), meu, new Uint8Array(corpo)]));
}

/** A chave do site. A pública vai para o navegador, que só aceita notificação assinada com ela: trocar a chave desliga todos os aparelhos. */
export async function chaveDoSite(db: D1Database): Promise<{ publica: string; privada: JsonWebKey }> {
  const ler = () => db.prepare("SELECT valor FROM chaves WHERE nome = 'avisos'").first<string>("valor");
  let valor = await ler();
  if (!valor) {
    const par = (await crypto.subtle.generateKey(ASSINA, true, ["sign"])) as CryptoKeyPair;
    const nova = { publica: em64((await crypto.subtle.exportKey("raw", par.publicKey)) as ArrayBuffer), privada: await crypto.subtle.exportKey("jwk", par.privateKey) };
    await db.prepare("INSERT OR IGNORE INTO chaves VALUES ('avisos', ?)").bind(JSON.stringify(nova)).run(); // dois ao mesmo tempo: vale a primeira
    valor = (await ler())!;
  }
  return JSON.parse(valor);
}

/** Manda para todos e esquece os aparelhos que não existem mais. Falha aqui nunca atrapalha o pedido. */
export async function avisa(db: D1Database, site: string, aparelhos: Aparelho[], aviso: Aviso) {
  if (!aparelhos.length) return;
  const { publica, privada } = await chaveDoSite(db);
  const chave = await crypto.subtle.importKey("jwk", privada, ASSINA, false, ["sign"]);
  await Promise.all(aparelhos.map(async (a) => {
    try {
      const dados = [{ typ: "JWT", alg: "ES256" }, { aud: new URL(a.endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: site }].map((x) => em64(JSON.stringify(x))).join(".");
      const assinatura = em64(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, chave, letras(dados)));
      const r = await fetch(a.endpoint, {
        method: "POST",
        headers: { authorization: `vapid t=${dados}.${assinatura}, k=${publica}`, "content-encoding": "aes128gcm", "content-type": "application/octet-stream", ttl: "3600", urgency: "high" },
        body: await cifra(JSON.stringify(aviso), a),
      });
      if (r.status === 404 || r.status === 410) await db.prepare("DELETE FROM avisos WHERE endpoint = ?").bind(a.endpoint).run();
      else if (!r.ok) console.error("Aviso", r.status, await r.text());
    } catch (e) {
      console.error("Aviso", e);
    }
  }));
}
