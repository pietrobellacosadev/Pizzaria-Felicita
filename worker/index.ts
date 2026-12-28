import type { D1Database } from "@cloudflare/workers-types";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { ITENS } from "../compartilhado/cardapio.ts";
import { situacao } from "../compartilhado/loja.ts";
import { PAGAMENTOS } from "../compartilhado/pedido.ts";

type App = { Bindings: { DB: D1Database; REMETENTE: string; RESEND_SEGREDO?: string }; Variables: { cliente: number | null } };
const app = new Hono<App>();
const PRAZO = 90 * 24 * 3600; // segundos que a sessão dura

function falha(status: 400 | 401 | 404 | 409 | 429 | 503, erro: string): never {
  throw new HTTPException(status, { message: erro });
}
const hash = async (s: string) => [...new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)))].map((b) => b.toString(16).padStart(2, "0")).join("");
async function corpo(c: Context): Promise<Record<string, unknown>> {
  const d = await c.req.json().catch(() => null);
  if (!d || typeof d !== "object" || Array.isArray(d)) falha(400, "Dados inválidos.");
  return d as Record<string, unknown>;
}
function texto(v: unknown, campo: string, max: number, obrigatorio = false) {
  // Quebra de linha viraria linha nova na mensagem do WhatsApp, com cara de outra parte do pedido.
  const s = typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
  if (obrigatorio && !s) falha(400, `Preencha ${campo}.`);
  if (s.length > max) falha(400, `Em ${campo}, use até ${max} caracteres.`);
  return s;
}
const inteiro = (v: unknown, min: number, max: number): v is number => Number.isInteger(v) && (v as number) >= min && (v as number) <= max;
function pessoa(d: Record<string, unknown>) {
  const fone = texto(d.telefone, "o telefone", 30, true).replace(/\D/g, "").replace(/^55(?=\d{10,11}$)/, "");
  if (!/^\d{10,11}$/.test(fone)) falha(400, "Informe o telefone com DDD.");
  return [texto(d.nome, "o nome", 80, true), fone];
}
const LUGAR = "cep, rua, numero, complemento, bairro, cidade";
function lugar(d: Record<string, unknown>) {
  const cep = texto(d.cep, "o CEP", 10, true).replace(/\D/g, "");
  if (cep.length !== 8) falha(400, "Confira o CEP.");
  return [cep, texto(d.rua, "a rua", 120, true), texto(d.numero, "o número", 20, true), texto(d.complemento, "o complemento", 80), texto(d.bairro, "o bairro", 80, true), texto(d.cidade, "a cidade", 80, true)];
}

app.use("/api/*", secureHeaders(), csrf(), async (c, next) => {
  const token = getCookie(c, "sessao");
  c.set("cliente", token ? await c.env.DB.prepare("SELECT cliente_id FROM sessoes WHERE token = ? AND expira_em > ?").bind(await hash(token), Date.now()).first<number>("cliente_id") : null);
  await next();
});
app.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ erro: e.message || "Pedido recusado." }, e.status);
  console.error(e);
  return c.json({ erro: "Algo deu errado aqui. Tente de novo." }, 500);
});

// ---------- Acesso ----------
app.post("/api/codigo", async (c) => {
  const db = c.env.DB;
  const email = texto((await corpo(c)).email, "o e-mail", 200, true).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) falha(400, "Confira o e-mail.");
  const ip = (c.req.header("cf-connecting-ip") ?? "local").split("::")[0].split(":").slice(0, 4).join(":"); // IPv6 conta por rede: uma conexão só tem endereços sem fim
  const pedido = crypto.randomUUID();
  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  await db.prepare("DELETE FROM codigos WHERE criado_em < ?").bind(Date.now() - 86_400_000).run();
  // Contar e gravar no mesmo comando impede que pedidos simultâneos furem o limite.
  // shortcut: 90 códigos por dia no total, porque o plano grátis do Resend manda 100; subir junto com o plano.
  const novo = await db.prepare(
    `INSERT INTO codigos (pedido, email, ip, hash, criado_em) SELECT ?1, ?2, ?3, ?4, ?5
     WHERE ?6 OR ((SELECT count(*) FROM codigos WHERE ip = ?3) < 20 AND (SELECT count(*) FROM codigos WHERE email = ?2) < 6 AND (SELECT count(*) FROM codigos) < 90)`,
  ).bind(pedido, email, ip, await hash(pedido + codigo), Date.now(), import.meta.env?.DEV ? 1 : 0).run();
  if (!novo.meta.changes) falha(429, "Muitos códigos pedidos. Tente de novo mais tarde ou peça pelo WhatsApp.");
  if (import.meta.env?.DEV) return c.json({ pedido, codigo }); // só no computador de desenvolvimento: sai do código publicado
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${c.env.RESEND_SEGREDO}`, "content-type": "application/json", "user-agent": "felicita/1.0" }, // sem user-agent o Resend recusa
    body: JSON.stringify({ from: c.env.REMETENTE, to: [email], subject: `${codigo} é o seu código de acesso`, text: `Seu código para entrar na Pizzaria Felicità é ${codigo}. Ele vale por 10 minutos. Se você não pediu, ignore este e-mail.` }),
    signal: AbortSignal.timeout(10_000),
  }).catch((e) => new Response(String(e), { status: 503 }));
  if (!r.ok) {
    console.error("Resend", r.status, await r.text());
    if (r.status !== 422) await db.prepare("DELETE FROM codigos WHERE pedido = ?").bind(pedido).run(); // não saiu: não gasta o limite, a não ser que o endereço seja inválido
    falha(503, "Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos ou peça pelo WhatsApp.");
  }
  return c.json({ pedido });
});

async function abreSessao(c: Context<App>, cliente: number) {
  const token = crypto.randomUUID() + crypto.randomUUID();
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM sessoes WHERE expira_em < ?").bind(Date.now()),
    c.env.DB.prepare("INSERT INTO sessoes VALUES (?, ?, ?)").bind(await hash(token), cliente, Date.now() + PRAZO * 1000),
  ]);
  setCookie(c, "sessao", token, { httpOnly: true, sameSite: "Lax", secure: !import.meta.env?.DEV, path: "/", maxAge: PRAZO });
}

/** Cada chamada gasta uma das 5 tentativas do código. */
app.post("/api/entrar", async (c) => {
  const d = await corpo(c), db = c.env.DB, pedido = String(d.pedido ?? "");
  const linha = await db.prepare("UPDATE codigos SET tentativas = tentativas + 1 WHERE pedido = ? AND tentativas < 5 AND criado_em > ? RETURNING email, hash")
    .bind(pedido, Date.now() - 600_000).first<{ email: string; hash: string }>();
  if (!linha || linha.hash !== (await hash(pedido + String(d.codigo ?? "")))) falha(401, "Código incorreto ou vencido.");
  const cliente = await db.prepare("SELECT id FROM clientes WHERE email = ?").bind(linha.email).first<number>("id");
  await db.prepare("UPDATE codigos SET tentativas = 5, validado_em = ? WHERE pedido = ?").bind(cliente ? null : Date.now(), pedido).run();
  if (cliente) await abreSessao(c, cliente);
  return c.json({ cadastro: !cliente });
});

/** Nome, telefone e o primeiro endereço. O e-mail é o que acabou de ser confirmado pelo código. */
app.post("/api/cadastro", async (c) => {
  const d = await corpo(c), db = c.env.DB;
  const quem = pessoa(d), onde = lugar(d);
  const email = await db.prepare("UPDATE codigos SET validado_em = NULL WHERE pedido = ? AND validado_em > ? RETURNING email").bind(String(d.pedido ?? ""), Date.now() - 3_600_000).first<string>("email");
  if (!email) falha(409, "Seu código venceu. Volte e peça outro.");
  await db.batch([
    db.prepare("INSERT INTO clientes (email, nome, telefone, criado_em) VALUES (?, ?, ?, ?)").bind(email, ...quem, Date.now()),
    db.prepare(`INSERT INTO enderecos (cliente_id, ${LUGAR}, usado_em) SELECT id, ?, ?, ?, ?, ?, ?, ? FROM clientes WHERE email = ?`).bind(...onde, Date.now(), email),
  ]);
  await abreSessao(c, (await db.prepare("SELECT id FROM clientes WHERE email = ?").bind(email).first<number>("id"))!);
  return c.json({ ok: true }, 201);
});

app.post("/api/sair", async (c) => {
  const token = getCookie(c, "sessao");
  if (token) await c.env.DB.prepare("DELETE FROM sessoes WHERE token = ?").bind(await hash(token)).run();
  deleteCookie(c, "sessao", { path: "/" });
  return c.json({ ok: true });
});

// ---------- Perfil ----------
const dono = (c: Context<App>) => c.get("cliente") ?? falha(401, "Entre na sua conta para continuar.");

app.get("/api/eu", async (c) => {
  const id = c.get("cliente");
  if (!id) return c.json(null);
  const [quem, enderecos] = await c.env.DB.batch<Record<string, unknown>>([
    c.env.DB.prepare("SELECT nome, telefone, email FROM clientes WHERE id = ?").bind(id),
    c.env.DB.prepare(`SELECT id, ${LUGAR} FROM enderecos WHERE cliente_id = ? ORDER BY usado_em DESC`).bind(id),
  ]);
  return c.json({ ...quem.results[0], enderecos: enderecos.results });
});
app.put("/api/eu", async (c) => {
  const id = dono(c);
  await c.env.DB.prepare("UPDATE clientes SET nome = ?, telefone = ? WHERE id = ?").bind(...pessoa(await corpo(c)), id).run();
  return c.json({ ok: true });
});
app.post("/api/enderecos", async (c) => {
  const id = dono(c);
  const novo = await c.env.DB.prepare(`INSERT INTO enderecos (cliente_id, ${LUGAR}, usado_em) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8 WHERE (SELECT count(*) FROM enderecos WHERE cliente_id = ?1) < 10 RETURNING id`)
    .bind(id, ...lugar(await corpo(c)), Date.now()).first();
  return novo ? c.json(novo, 201) : falha(409, "Dá para guardar até 10 endereços. Apague um para pôr outro.");
});
app.put("/api/enderecos/:id{[0-9]+}", async (c) => {
  const id = dono(c);
  const r = await c.env.DB.prepare("UPDATE enderecos SET cep = ?, rua = ?, numero = ?, complemento = ?, bairro = ?, cidade = ? WHERE id = ? AND cliente_id = ?").bind(...lugar(await corpo(c)), c.req.param("id"), id).run();
  return r.meta.changes ? c.json({ ok: true }) : falha(404, "Esse endereço não existe mais. Recarregue a página.");
});
app.delete("/api/enderecos/:id{[0-9]+}", async (c) => {
  await c.env.DB.prepare("DELETE FROM enderecos WHERE id = ? AND cliente_id = ?").bind(c.req.param("id"), dono(c)).run();
  return c.json({ ok: true });
});

// ---------- Pedidos ----------
const CAMPOS = "numero, criado_em, nome, telefone, tipo, endereco, pagamento, troco, itens, total";
const comItens = (p: Record<string, unknown>) => ({ ...p, itens: JSON.parse(p.itens as string) });

app.get("/api/pedidos", async (c) => {
  // shortcut: os 50 últimos; paginar se algum cliente passar disso.
  const r = await c.env.DB.prepare(`SELECT ${CAMPOS} FROM pedidos WHERE cliente_id = ? ORDER BY numero DESC LIMIT 50`).bind(dono(c)).all();
  return c.json(r.results.map(comItens));
});

app.post("/api/pedidos", async (c) => {
  const id = dono(c), d = await corpo(c), db = c.env.DB, entrega = d.tipo === "entrega", pagamento = String(d.pagamento);
  // No computador de desenvolvimento dá para testar com a pizzaria fechada.
  const agora = situacao();
  if (!agora.aberta && !import.meta.env?.DEV) falha(409, `Estamos fechados. ${agora.texto}. Seu pedido fica guardado.`);
  if (!Object.hasOwn(PAGAMENTOS, pagamento)) falha(400, "Escolha a forma de pagamento.");
  if (!entrega && d.tipo !== "retirada") falha(400, "Escolha entrega ou retirada.");
  if (!Array.isArray(d.itens) || !d.itens.length || d.itens.length > 40) falha(400, "Confira os itens do pedido.");
  // Nome e preço vêm sempre do servidor: o total que o navegador manda serve só para conferir.
  const itens = d.itens.map((i) => {
    const item = ITENS.find((x) => x.id === i?.id) ?? falha(409, "Um item saiu do cardápio. Recarregue a página para ver.");
    return { nome: item.nome, qtd: inteiro(i.qtd, 1, 50) ? i.qtd : falha(400, "Confira as quantidades."), preco: item.preco, obs: texto(i.obs, "a observação", 140) };
  });
  const total = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
  if (d.total !== total) falha(409, "Os preços mudaram. Recarregue a página e confira o total.");
  let troco: number | null = null;
  if (pagamento === "dinheiro" && d.troco != null) troco = inteiro(d.troco, total, 10_000_000) ? d.troco : falha(400, "O troco precisa ser para um valor a partir do total.");

  const [quem, onde] = await db.batch<Record<string, string>>([
    db.prepare("SELECT nome, telefone FROM clientes WHERE id = ?").bind(id),
    db.prepare(`SELECT ${LUGAR} FROM enderecos WHERE id = ? AND cliente_id = ?`).bind(entrega && inteiro(d.endereco_id, 1, 2 ** 53) ? d.endereco_id : 0, id),
  ]);
  const e = onde.results[0];
  if (entrega && !e) falha(400, "Escolha o endereço da entrega.");
  const endereco = entrega ? `${[e.rua, e.numero, e.complemento, e.bairro, e.cidade].filter(Boolean).join(", ")}, CEP ${e.cep.replace(/(\d{5})/, "$1-")}` : "";
  const { nome, telefone } = quem.results[0], agoraMs = Date.now();
  const novo = await db.prepare(
    `INSERT INTO pedidos (cliente_id, criado_em, nome, telefone, tipo, endereco, pagamento, troco, itens, total) SELECT ?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10
     WHERE (SELECT count(*) FROM pedidos WHERE cliente_id = ?1 AND criado_em > ?2 - 3600000) < 10 RETURNING ${CAMPOS}`,
  ).bind(id, agoraMs, nome, telefone, d.tipo as string, endereco, pagamento, troco, JSON.stringify(itens), total).first();
  if (!novo) falha(429, "Muitos pedidos seguidos. Chame a pizzaria no WhatsApp.");
  if (entrega) await db.prepare("UPDATE enderecos SET usado_em = ? WHERE id = ?").bind(agoraMs, d.endereco_id as number).run();
  return c.json(comItens(novo), 201);
});

app.all("/api/*", (c) => c.json({ erro: "Endereço não encontrado." }, 404));
export default app;
