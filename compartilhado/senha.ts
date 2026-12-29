/**
 * O que o navegador manda no lugar da senha: a senha de verdade nunca sai do aparelho.
 * A conta pesada, que encarece adivinhar se o banco vazar, é feita aqui porque o servidor grátis do Cloudflare tem poucos milésimos de segundo por chamada. Lá ainda entra um sal sorteado.
 * Mudar qualquer número daqui invalida todas as senhas guardadas.
 */
export async function embaralha(email: string, senha: string) {
  const bytes = (s: string) => new TextEncoder().encode(s);
  const chave = await crypto.subtle.importKey("raw", bytes(senha.normalize("NFKC")), "PBKDF2", false, ["deriveBits"]); // o mesmo "ã" pode vir escrito de dois jeitos, conforme o aparelho
  const r = await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", iterations: 600_000, salt: bytes(`pizzaria-felicita:${email.trim().toLowerCase()}`) }, chave, 256);
  return btoa(String.fromCharCode(...new Uint8Array(r))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=/g, "");
}
