import type { D1Database } from "@cloudflare/workers-types";
import { type Context, Hono } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import { csrf } from "hono/csrf";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { Item, Secao } from "../compartilhado/cardapio.ts";
import { situacao } from "../compartilhado/loja.ts";
import { PAGAMENTOS, type Pedido, reais, manchete, recado } from "../compartilhado/pedido.ts";
import { type Aparelho, type Aviso, avisa, chaveDoSite, enderecoDeAviso } from "./aviso.ts";
import { emailDoCodigo, textoDoCodigo } from "./email.ts";

type App = { Bindings: { DB: D1Database; REMETENTE: string; RESEND_SEGREDO?: string; GOOGLE_ID?: string; GOOGLE_SEGREDO?: string; EQUIPE?: string }; Variables: { cliente: number | null; sessao: string } };
const app = new Hono<App>();
const PRAZO = 90 * 24 * 3600; // segundos que a sessão dura
const HORA = 3_600_000;

function falha(status: 400 | 401 | 403 | 404 | 409 | 429 | 503, erro: string): never {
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
  const fone = texto(d.telefone, "o telefone", 30, true).replace(/\D/g, "").replace(/^(55|0)(?=\d{10,11}$)/, "");
  if (!/^\d{10,11}$/.test(fone)) falha(400, "Informe o telefone com DDD.");
  return [texto(d.nome, "o nome", 80, true), fone];
}
const LUGAR = "cep, rua, numero, complemento, bairro, cidade";
function lugar(d: Record<string, unknown>) {
  const cep = texto(d.cep, "o CEP", 10, true).replace(/\D/g, "");
  if (cep.length !== 8) falha(400, "Confira o CEP.");
  return [cep, texto(d.rua, "a rua", 120, true), texto(d.numero, "o número", 20, true), texto(d.complemento, "o complemento", 80), texto(d.bairro, "o bairro", 80, true), texto(d.cidade, "a cidade", 80, true)];
}

app.use("/api/*", secureHeaders(), csrf());

// ---------- Cardápio ----------
// Antes da sessão: é público e não espera a consulta dela.
app.get("/api/cardapio", async (c) => {
  const [secoes, itens] = await c.env.DB.batch<any>([
    c.env.DB.prepare("SELECT id, nome FROM secoes ORDER BY ordem, id"),
    c.env.DB.prepare("SELECT id, secao_id, nome, descricao, preco, foto, esgotado FROM itens ORDER BY ordem, id"),
  ]);
  c.header("Cache-Control", "no-cache");
  return c.json(secoes.results.map((s): Secao => ({ ...s, itens: itens.results.filter((i) => i.secao_id === s.id).map(({ secao_id, ...i }): Item => ({ ...i, esgotado: !!i.esgotado })) })));
});
app.get("/api/fotos/:id", async (c) => {
  const dados = await c.env.DB.prepare("SELECT dados FROM fotos WHERE id = ?").bind(c.req.param("id")).first<string>("dados");
  if (!dados) falha(404, "Essa foto não existe mais.");
  return c.body(Buffer.from(dados, "base64"), 200, { "Content-Type": "image/jpeg", "Cache-Control": "public, max-age=31536000, immutable" }); // foto nova ganha endereço novo
});

// ---------- Sessão ----------
app.use("/api/*", async (c, next) => {
  const token = getCookie(c, "sessao");
  c.set("sessao", token ? await hash(token) : "");
  c.set("cliente", token ? await c.env.DB.prepare("SELECT cliente_id FROM sessoes WHERE token = ? AND expira_em > ?").bind(c.get("sessao"), Date.now()).first<number>("cliente_id") : null);
  await next();
});
app.onError((e, c) => {
  if (e instanceof HTTPException) return c.json({ erro: e.message || "Pedido recusado." }, e.status);
  console.error(e);
  return c.json({ erro: "Algo deu errado aqui. Tente de novo." }, 500);
});

// ---------- Acesso ----------
function emailDe(d: Record<string, unknown>) {
  const email = texto(d.email, "o e-mail", 200, true).toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : falha(400, "Confira o e-mail.");
}
const conexao = (c: Context) => (c.req.header("cf-connecting-ip") ?? "local").split("::")[0].split(":").slice(0, 4).join(":"); // IPv6 conta por rede: uma conexão só tem endereços sem fim

/** O navegador manda a senha já embaralhada (compartilhado/senha.ts): o tamanho dela é conferido lá. */
async function guardaSenha(v: unknown) {
  if (typeof v !== "string" || !/^[\w-]{43}$/.test(v)) falha(400, "Crie uma senha com pelo menos 8 caracteres.");
  const sal = crypto.randomUUID();
  return `${sal}:${await hash(sal + v)}`;
}
/** Confere a senha e devolve a conta, com a senha guardada que valeu. A resposta é a mesma para conta que não existe, que não tem senha ou com a senha errada: não conta a ninguém quem é cliente. */
async function contaDaSenha(c: Context<App>, email: string, senha: unknown) {
  const db = c.env.DB, ip = conexao(c), agora = Date.now();
  await db.prepare("DELETE FROM tentativas WHERE em < ?").bind(agora - 24 * HORA).run();
  // Conta e grava juntos, como nos códigos. O limite por pessoa e conexão é o menor: assim quem erra de longe demora a trancar a dona da conta.
  const pode = await db.prepare(
    `INSERT INTO tentativas SELECT ?1, ?2, ?3 WHERE (SELECT count(*) FROM tentativas WHERE email = ?1 AND ip = ?2 AND em > ?4) < 10
     AND (SELECT count(*) FROM tentativas WHERE email = ?1 AND em > ?4) < 50 AND (SELECT count(*) FROM tentativas WHERE ip = ?2 AND em > ?4) < 60`,
  ).bind(email, ip, agora, agora - HORA).run();
  if (!pode.meta.changes) falha(429, "Muitas tentativas. Espere uma hora, entre com o Google ou toque em Esqueci a senha.");
  const conta = await db.prepare("SELECT id, senha FROM clientes WHERE email = ?").bind(email).first<{ id: number; senha: string | null }>();
  const [sal, resumo] = (conta?.senha ?? "").split(":");
  if ((await hash(sal + String(senha))) !== resumo) return null;
  await db.prepare("DELETE FROM tentativas WHERE email = ? AND ip = ?").bind(email, ip).run(); // só os erros contam
  return { id: conta!.id, senha: conta!.senha! };
}

app.post("/api/entrar/senha", async (c) => {
  const d = await corpo(c), conta = await contaDaSenha(c, emailDe(d), d.senha);
  if (!conta || !(await abreSessao(c, conta.id, conta.senha))) falha(400, "E-mail ou senha não conferem. Se você ainda não criou uma senha, toque em Esqueci a senha.");
  return c.json({ ok: true });
});

/** Manda o código que confirma o e-mail. A senha escolhida vai junto e só passa a valer quando ele voltar certo. */
app.post("/api/codigo", async (c) => {
  const db = c.env.DB, d = await corpo(c), email = emailDe(d), senha = await guardaSenha(d.senha), ip = conexao(c);
  const pedido = crypto.randomUUID();
  const codigo = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
  await db.prepare("DELETE FROM codigos WHERE criado_em < ?").bind(Date.now() - 86_400_000).run();
  // Contar e gravar no mesmo comando impede que pedidos simultâneos furem o limite.
  // shortcut: 90 códigos por dia no total, porque o plano grátis do Resend manda 100; subir junto com o plano.
  const novo = await db.prepare(
    `INSERT INTO codigos (pedido, email, ip, hash, criado_em, senha) SELECT ?1, ?2, ?3, ?4, ?5, ?7
     WHERE ?6 OR ((SELECT count(*) FROM codigos WHERE ip = ?3) < 20 AND (SELECT count(*) FROM codigos WHERE email = ?2 AND criado_em > ?5 - 3600000) < 6 AND (SELECT count(*) FROM codigos) < 90)`,
  ).bind(pedido, email, ip, await hash(pedido + codigo), Date.now(), import.meta.env?.DEV ? 1 : 0, senha).run();
  if (!novo.meta.changes) falha(429, "Muitos códigos pedidos. Tente de novo mais tarde ou peça pelo WhatsApp.");
  if (import.meta.env?.DEV) return c.json({ pedido, codigo }); // só no computador de desenvolvimento: sai do código publicado
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${c.env.RESEND_SEGREDO}`, "content-type": "application/json", "user-agent": "felicita/1.0" }, // sem user-agent o Resend recusa
    body: JSON.stringify({ from: c.env.REMETENTE, to: [email], subject: `${codigo} é o seu código da Pizzaria Felicità`, html: emailDoCodigo(new URL(c.req.url).origin, codigo), text: textoDoCodigo(codigo) }),
    signal: AbortSignal.timeout(10_000),
  }).catch((e) => new Response(String(e), { status: 503 }));
  if (!r.ok) {
    console.error("Resend", r.status, await r.text());
    if (r.status !== 422) await db.prepare("DELETE FROM codigos WHERE pedido = ?").bind(pedido).run(); // não saiu: não gasta o limite, a não ser que o endereço seja inválido
    falha(503, "Não conseguimos enviar o e-mail agora. Tente de novo em alguns minutos ou peça pelo WhatsApp.");
  }
  return c.json({ pedido });
});

/** Cada chamada gasta uma das 5 tentativas do código. */
app.post("/api/entrar", async (c) => {
  const d = await corpo(c), db = c.env.DB, pedido = String(d.pedido ?? "");
  const linha = await db.prepare("UPDATE codigos SET tentativas = tentativas + 1 WHERE pedido = ? AND tentativas < 5 AND criado_em > ? RETURNING email, hash, senha")
    .bind(pedido, Date.now() - 600_000).first<{ email: string; hash: string; senha: string | null }>();
  if (!linha || linha.hash !== (await hash(pedido + String(d.codigo ?? "")))) falha(400, "Código incorreto ou vencido.");
  await db.prepare("UPDATE codigos SET tentativas = 5, senha = NULL WHERE pedido = ?").bind(pedido).run();
  return c.json({ cadastro: !(await entra(c, linha.email, "", linha.senha)) });
});

const CONTAS = "https://accounts.google.com/o/oauth2/v2/auth", CHAVES = "https://oauth2.googleapis.com/token";
const retorno = (c: Context) => `${new URL(c.req.url).origin}/api/google/volta`; // tem de estar igual no cadastro do site no Google
const sorteia = () => crypto.randomUUID() + crypto.randomUUID();
const desafio = async (segredo: string) => Buffer.from(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(segredo))).toString("base64url");
const biscoito = (maxAge: number) => ({ httpOnly: true, sameSite: "Lax", secure: !import.meta.env?.DEV, path: "/", maxAge }) as const;

/** As telas que pedem a entrada, para voltar a elas. */
const VOLTA = /^\/(?:pedido(?:\/\d{1,9})?|painel|perfil)$/; // a mesma conta é feita na volta, com o que está no cookie

/** Leva ao Google. O segredo fica neste navegador, e o Google recebe só o resumo dele: na volta, prova que a entrada começou aqui. */
app.get("/api/google", async (c) => {
  const volta = c.req.query("volta") ?? "", tela = VOLTA.test(volta) ? volta : "/perfil";
  if (!c.env.GOOGLE_ID || !c.env.GOOGLE_SEGREDO) {
    // Só no computador de desenvolvimento, sem as chaves: entra direto como a pizzaria, ou como quem estiver em ?email=.
    if (import.meta.env?.DEV) return await entra(c, c.req.query("email") ?? "pizzaria@exemplo.com", "Cliente de Teste"), c.redirect(tela);
    console.error("Google: faltam GOOGLE_ID e GOOGLE_SEGREDO");
    return c.redirect(`${tela}?google=falhou`);
  }
  const segredo = sorteia(), resumo = await desafio(segredo);
  setCookie(c, "google", segredo + tela, biscoito(600));
  return c.redirect(`${CONTAS}?${new URLSearchParams({ client_id: c.env.GOOGLE_ID, redirect_uri: retorno(c), response_type: "code", scope: "openid email profile", prompt: "select_account", state: resumo, code_challenge: resumo, code_challenge_method: "S256" })}`);
});

/** O Google devolve a pessoa aqui. É uma página, não uma chamada: qualquer problema volta para a tela de entrada. */
app.get("/api/google/volta", async (c) => {
  const [, segredo = "", tela = "/perfil"] = (getCookie(c, "google") ?? "").match(/^([^/]+)(\/(?:pedido(?:\/\d{1,9})?|painel|perfil))$/) ?? [];
  deleteCookie(c, "google", { path: "/" });
  if (c.req.query("error") === "access_denied") return c.redirect(tela); // desistiu
  const falhou = (motivo: unknown) => (console.error("Google", motivo), c.redirect(`${tela}?google=falhou`));
  if (!segredo || c.req.query("state") !== (await desafio(segredo))) return falhou("volta que não começou neste navegador");
  try {
    const r = await fetch(CHAVES, {
      method: "POST",
      body: new URLSearchParams({ grant_type: "authorization_code", code: c.req.query("code") ?? "", client_id: c.env.GOOGLE_ID!, client_secret: c.env.GOOGLE_SEGREDO!, redirect_uri: retorno(c), code_verifier: segredo }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return falhou(`${r.status} ${await r.text()}`);
    // Veio direto do Google por HTTPS, com a nossa chave: não precisa conferir a assinatura.
    const quem = JSON.parse(Buffer.from(((await r.json()) as { id_token: string }).id_token.split(".")[1], "base64url").toString());
    if (quem.email_verified !== true) return falhou("e-mail não confirmado");
    await entra(c, quem.email, quem.name);
    return c.redirect(tela);
  } catch (e) {
    return falhou(e);
  }
});

/** Com o e-mail confirmado, pelo código ou pelo Google: quem já tem conta entra. Quem não tem fica com o cadastro aberto por uma hora, neste navegador. */
async function entra(c: Context<App>, endereco: string, nome = "", senha: string | null = null) {
  // shortcut: a conta é de quem tem o e-mail; guardar o `sub` do Google se um dia e-mail de empresa trocar de dono for problema.
  const db = c.env.DB, email = endereco.toLowerCase(), cliente = await db.prepare("SELECT id FROM clientes WHERE email = ?").bind(email).first<number>("id");
  if (cliente) {
    // Senha nova fecha os outros aparelhos: quem a troca pode estar justamente tirando alguém da conta.
    if (senha) await db.batch([
      db.prepare("UPDATE clientes SET senha = ? WHERE id = ?").bind(senha, cliente),
      db.prepare("DELETE FROM sessoes WHERE cliente_id = ?").bind(cliente),
      db.prepare("DELETE FROM tentativas WHERE email = ?").bind(email),
      gastaCodigos(db, email),
    ]);
    await abreSessao(c, cliente);
  } else {
    const token = sorteia();
    await db.batch([
      db.prepare("DELETE FROM cadastros WHERE criado_em < ?").bind(Date.now() - HORA),
      db.prepare("INSERT INTO cadastros (token, email, nome, criado_em, senha) VALUES (?, ?, ?, ?, ?)").bind(await hash(token), email, nome.slice(0, 80), Date.now(), senha),
    ]);
    deleteCookie(c, "sessao", { path: "/" }); // senão a conta que estava aberta esconderia o cadastro
    setCookie(c, "cadastro", token, biscoito(HORA / 1000));
  }
  return !!cliente;
}

/** Com a senha trocada, um código pedido antes dela não pode trocá-la de novo. */
const gastaCodigos = (db: D1Database, email: string) => db.prepare("UPDATE codigos SET tentativas = 5, senha = NULL WHERE email = ?").bind(email);

/** Quem entrou com senha só ganha a sessão se ela ainda for a atual: a troca pode ter acontecido entre a conferência e este ponto. */
async function abreSessao(c: Context<App>, cliente: number, senha: string | null = null) {
  const token = sorteia(), db = c.env.DB, ontem = Date.now() - 24 * HORA;
  const [nova] = await db.batch([
    db.prepare("INSERT INTO sessoes SELECT ?1, id, ?2 FROM clientes WHERE id = ?3 AND (?4 IS NULL OR senha = ?4) RETURNING cliente_id").bind(await hash(token), Date.now() + PRAZO * 1000, cliente, senha),
    db.prepare("DELETE FROM sessoes WHERE expira_em < ?").bind(Date.now()),
    // shortcut: a limpeza só acontece quando alguém entra; pôr num agendamento se o site passar dias sem ninguém.
    db.prepare("DELETE FROM codigos WHERE criado_em < ?").bind(ontem),
    db.prepare("DELETE FROM tentativas WHERE em < ?").bind(ontem),
  ]);
  if (!nova.results.length) return false;
  setCookie(c, "sessao", token, biscoito(PRAZO));
  deleteCookie(c, "cadastro", { path: "/" });
  return true;
}

/** Nome, telefone e o primeiro endereço. O e-mail é o que foi confirmado, nunca o que o navegador manda. */
app.post("/api/cadastro", async (c) => {
  const d = await corpo(c), db = c.env.DB;
  const quem = pessoa(d), onde = lugar(d);
  const aberto = await db.prepare("DELETE FROM cadastros WHERE token = ? AND criado_em > ? RETURNING email, senha").bind(await hash(getCookie(c, "cadastro") ?? ""), Date.now() - HORA).first<{ email: string; senha: string | null }>();
  if (!aberto) falha(409, "O tempo do cadastro acabou. Entre de novo para continuar.");
  const { email, senha } = aberto;
  await db.batch([
    db.prepare("INSERT INTO clientes (email, nome, telefone, criado_em, senha) VALUES (?, ?, ?, ?, ?) ON CONFLICT (email) DO UPDATE SET nome = excluded.nome, telefone = excluded.telefone, senha = coalesce(excluded.senha, senha)").bind(email, ...quem, Date.now(), senha),
    db.prepare(`INSERT INTO enderecos (cliente_id, ${LUGAR}, usado_em) SELECT id, ?, ?, ?, ?, ?, ?, ? FROM clientes WHERE email = ?`).bind(...onde, Date.now(), email),
    db.prepare("DELETE FROM cadastros WHERE email = ?").bind(email), // um cadastro parado em outro aparelho não pode trocar a senha desta conta depois
  ]);
  await abreSessao(c, (await db.prepare("SELECT id FROM clientes WHERE email = ?").bind(email).first<number>("id"))!);
  return c.json({ ok: true }, 201);
});

/** Também desiste do cadastro aberto. */
app.post("/api/sair", async (c) => {
  for (const [nome, tabela] of [["sessao", "sessoes"], ["cadastro", "cadastros"]] as const) {
    const token = getCookie(c, nome);
    if (token) await c.env.DB.prepare(`DELETE FROM ${tabela} WHERE token = ?`).bind(await hash(token)).run();
    deleteCookie(c, nome, { path: "/" });
  }
  return c.json({ ok: true });
});

// ---------- Painel ----------
/** EQUIPE é a lista de e-mails da pizzaria, separados por vírgula. O e-mail da conta foi confirmado por código ou pelo Google, e ninguém consegue trocá-lo. */
const equipe = (c: Context<App>) => (c.env.EQUIPE ?? (import.meta.env?.DEV ? "pizzaria@exemplo.com" : "")).toLowerCase().split(",").map((x) => x.trim());
const daEquipe = (c: Context<App>, email: string) => equipe(c).includes(email);
app.use("/api/painel/*", async (c, next) => {
  const email = await c.env.DB.prepare("SELECT email FROM clientes WHERE id = ?").bind(dono(c)).first<string>("email");
  if (!email || !daEquipe(c, email)) falha(403, "Esta parte é só da pizzaria.");
  await next();
});
const SUMIU = "Isso não existe mais no cardápio.";

app.post("/api/painel/secoes", async (c) =>
  c.json(await c.env.DB.prepare("INSERT INTO secoes (nome, ordem) SELECT ?, coalesce(max(ordem), 0) + 1 FROM secoes RETURNING id").bind(texto((await corpo(c)).nome, "o nome da seção", 40, true)).first(), 201));
app.put("/api/painel/secoes/:id{[0-9]+}", async (c) => {
  const r = await c.env.DB.prepare("UPDATE secoes SET nome = ? WHERE id = ?").bind(texto((await corpo(c)).nome, "o nome da seção", 40, true), c.req.param("id")).run();
  return r.meta.changes ? c.json({ ok: true }) : falha(404, SUMIU);
});

async function item(c: Context<App>) {
  const d = await corpo(c), foto = String(d.foto ?? "");
  if (foto && !/^(\/api\/fotos\/[0-9a-f-]{36}|https:\/\/images\.unsplash\.com\/\S+)$/.test(foto)) falha(400, "Escolha a foto de novo.");
  if (!(await c.env.DB.prepare("SELECT id FROM secoes WHERE id = ?").bind(inteiro(d.secao_id, 1, 2 ** 53) ? d.secao_id : 0).first())) falha(404, "Essa seção não existe mais. Escolha outra.");
  return [d.secao_id as number, texto(d.nome, "o nome do item", 80, true), texto(d.descricao, "a descrição", 300), inteiro(d.preco, 1, 1_000_000) ? d.preco : falha(400, "Confira o preço."), foto] as const;
}
app.post("/api/painel/itens", async (c) =>
  c.json(await c.env.DB.prepare("INSERT INTO itens (secao_id, nome, descricao, preco, foto, ordem) SELECT ?1, ?2, ?3, ?4, ?5, coalesce(max(ordem), 0) + 1 FROM itens WHERE secao_id = ?1 RETURNING id").bind(...(await item(c))).first(), 201));
app.put("/api/painel/itens/:id{[0-9]+}", async (c) => {
  // Quem muda de seção vai para o fim dela.
  const r = await c.env.DB.prepare(`UPDATE itens SET secao_id = ?1, nome = ?2, descricao = ?3, preco = ?4, foto = ?5,
    ordem = CASE WHEN secao_id = ?1 THEN ordem ELSE (SELECT coalesce(max(o.ordem), 0) + 1 FROM itens o WHERE o.secao_id = ?1) END WHERE id = ?6`).bind(...(await item(c)), Number(c.req.param("id"))).run();
  return r.meta.changes ? c.json({ ok: true }) : falha(404, SUMIU);
});
/** Separado do resto: a chave de uma tela aberta há tempos não pode devolver o preço antigo. */
app.put("/api/painel/itens/:id{[0-9]+}/esgotado", async (c) => {
  const r = await c.env.DB.prepare("UPDATE itens SET esgotado = ? WHERE id = ?").bind((await corpo(c)).esgotado ? 1 : 0, c.req.param("id")).run();
  return r.meta.changes ? c.json({ ok: true }) : falha(404, SUMIU);
});
app.delete("/api/painel/:tabela{secoes|itens}/:id{[0-9]+}", async (c) => {
  await c.env.DB.prepare(`DELETE FROM ${c.req.param("tabela")} WHERE id = ?`).bind(c.req.param("id")).run(); // a seção leva os itens dela
  return c.json({ ok: true });
});
/** Recebe todos os ids na ordem nova. */
app.put("/api/painel/:tabela{secoes|itens}/ordem", async (c) => {
  const { ids } = await corpo(c), tabela = c.req.param("tabela");
  if (!Array.isArray(ids) || !ids.every((x) => inteiro(x, 1, 2 ** 53))) falha(400, "Dados inválidos.");
  await c.env.DB.prepare(`UPDATE ${tabela} SET ordem = (SELECT key FROM json_each(?1) WHERE value = ${tabela}.id) WHERE id IN (SELECT value FROM json_each(?1))`).bind(JSON.stringify(ids)).run();
  return c.json({ ok: true });
});
/** O navegador já manda a foto cortada e reduzida, em JPEG. */
app.post("/api/painel/fotos", async (c) => {
  const dados = new Uint8Array(await c.req.arrayBuffer()), id = crypto.randomUUID();
  if (dados.length > 1_000_000) falha(400, "Essa foto é grande demais.");
  if (dados[0] !== 0xff || dados[1] !== 0xd8 || dados[2] !== 0xff) falha(400, "Esse arquivo não é uma foto.");
  await c.env.DB.batch([
    // Fotos trocadas, de itens apagados ou enviadas sem salvar o item. O dia de folga protege quem está com o formulário aberto.
    c.env.DB.prepare("DELETE FROM fotos WHERE criado_em < ? AND NOT EXISTS (SELECT 1 FROM itens WHERE foto = '/api/fotos/' || fotos.id)").bind(Date.now() - 86_400_000),
    c.env.DB.prepare("INSERT INTO fotos VALUES (?, ?, ?)").bind(id, Buffer.from(dados).toString("base64"), Date.now()),
  ]);
  return c.json({ foto: `/api/fotos/${id}` }, 201);
});

/** Os abertos e os das últimas 12 horas. */
app.get("/api/painel/pedidos", async (c) => {
  // Duas buscas, cada uma no seu índice, em vez de um OR; o `+` impede o banco de seguir a ordem dos números. Dos dois jeitos ele leria o histórico inteiro.
  const r = await c.env.DB.prepare(`SELECT ${CAMPOS} FROM pedidos WHERE numero IN (SELECT +numero FROM pedidos WHERE criado_em > ?1 UNION ALL SELECT +numero FROM pedidos WHERE entregue_em IS NULL AND cancelado_em IS NULL) ORDER BY (entregue_em IS NULL AND cancelado_em IS NULL) DESC, numero DESC LIMIT 200`).bind(Date.now() - 12 * HORA).all();
  return c.json(r.results.map(comItens));
});
/** [o que grava, em que situação vale]. A situação vai no próprio UPDATE: dois aparelhos da pizzaria tocando juntos não pulam etapa nem avisam duas vezes. */
const PASSOS: Record<string, [string, string]> = {
  preparo: ["aceito_em = ?1, preparo_min = ?3, entrega_min = CASE tipo WHEN 'entrega' THEN ?4 END", "aceito_em IS NULL AND cancelado_em IS NULL"],
  saiu: ["saiu_em = ?1", "aceito_em IS NOT NULL AND saiu_em IS NULL AND cancelado_em IS NULL"],
  entregue: ["entregue_em = ?1", "saiu_em IS NOT NULL AND entregue_em IS NULL AND cancelado_em IS NULL"],
  cancelado: ["cancelado_em = ?1", "entregue_em IS NULL AND cancelado_em IS NULL"],
};
/** Desfaz o último toque. O cliente só é avisado quando era um cancelamento: senão, a última notícia dele seria que não vem pizza. */
const VOLTAS: typeof PASSOS = {
  preparo: ["aceito_em = NULL, preparo_min = NULL, entrega_min = NULL", "aceito_em IS NOT NULL AND saiu_em IS NULL AND cancelado_em IS NULL"],
  saiu: ["saiu_em = NULL", "saiu_em IS NOT NULL AND entregue_em IS NULL AND cancelado_em IS NULL"],
  entregue: ["entregue_em = NULL", "entregue_em IS NOT NULL AND avaliado_em IS NULL AND cancelado_em IS NULL"],
  cancelado: ["cancelado_em = NULL", "cancelado_em IS NOT NULL"],
};
// O `AND ?1 AND ?3 AND ?4` não filtra nada: o banco recusa valor que o comando não usa, e nem toda etapa usa todos.
app.put("/api/painel/pedidos/:numero{[0-9]+}", async (c) => {
  const d = await corpo(c), numero = Number(c.req.param("numero")), volta = d.volta === true, para = String(d.etapa), mapa = volta ? VOLTAS : PASSOS;
  if (!Object.hasOwn(mapa, para)) falha(400, "Dados inválidos.");
  const [grava, vale] = mapa[para], aceita = para === "preparo" && !volta;
  if (aceita && !(inteiro(d.preparo, 5, 240) && inteiro(d.entrega, 5, 240))) falha(400, "Confira o tempo de preparo e de entrega.");
  const linha = await c.env.DB.prepare(`UPDATE pedidos SET ${grava} WHERE numero = ?2 AND ${vale} AND ?1 AND ?3 AND ?4 RETURNING cliente_id, ${CAMPOS}`).bind(Date.now(), numero, aceita ? (d.preparo as number) : 1, aceita ? (d.entrega as number) : 1).first();
  if (!linha) falha(409, "Este pedido já tinha mudado de etapa. Confira a lista.");
  const { cliente_id, ...resto } = linha, p = comItens(resto);
  if (!volta || para === "cancelado") manda(c, "cliente_id = ?", cliente_id, { titulo: manchete(p), texto: recado(p).texto, rota: `/pedido/${numero}` });
  return c.json(p);
});

// ---------- Perfil ----------
const dono = (c: Context<App>) => c.get("cliente") ?? falha(401, "Entre na sua conta para continuar.");

/** Sem conta aberta: nulo, ou o e-mail já confirmado de quem ainda não terminou o cadastro. */
app.get("/api/eu", async (c) => {
  const id = c.get("cliente"), cadastro = getCookie(c, "cadastro");
  if (!id) {
    const novo = cadastro ? await c.env.DB.prepare("SELECT email, nome FROM cadastros WHERE token = ? AND criado_em > ?").bind(await hash(cadastro), Date.now() - HORA).first() : null;
    return c.json(novo && { novo });
  }
  const [quem, enderecos, andamento] = await c.env.DB.batch<Record<string, unknown>>([
    c.env.DB.prepare("SELECT nome, telefone, email, senha IS NOT NULL AS senha FROM clientes WHERE id = ?").bind(id),
    c.env.DB.prepare(`SELECT id, ${LUGAR} FROM enderecos WHERE cliente_id = ? ORDER BY usado_em DESC`).bind(id),
    c.env.DB.prepare("SELECT numero FROM pedidos WHERE cliente_id = ? AND entregue_em IS NULL AND cancelado_em IS NULL AND criado_em > ? ORDER BY numero DESC LIMIT 1").bind(id, Date.now() - 12 * HORA),
  ]);
  return c.json({ ...quem.results[0], senha: !!quem.results[0].senha, equipe: daEquipe(c, quem.results[0].email as string), enderecos: enderecos.results, andamento: andamento.results[0]?.numero ?? null });
});
app.put("/api/eu", async (c) => {
  const id = dono(c);
  await c.env.DB.prepare("UPDATE clientes SET nome = ?, telefone = ? WHERE id = ?").bind(...pessoa(await corpo(c)), id).run();
  return c.json({ ok: true });
});
/** Troca a senha com a conta aberta, dizendo a atual: um celular esquecido aberto não basta para tomar a conta. Pelo mesmo motivo, quem ainda não tem senha cria a primeira pelo código, em Esqueci a senha. */
app.put("/api/senha", async (c) => {
  const id = dono(c), d = await corpo(c), db = c.env.DB, nova = await guardaSenha(d.nova);
  const email = (await db.prepare("SELECT email FROM clientes WHERE id = ?").bind(id).first<string>("email"))!, conta = await contaDaSenha(c, email, d.atual);
  const trocou = conta && (await db.prepare("UPDATE clientes SET senha = ? WHERE id = ? AND senha = ?").bind(nova, id, conta.senha).run()).meta.changes;
  if (!trocou) falha(400, "A senha atual não confere.");
  await db.batch([db.prepare("DELETE FROM sessoes WHERE cliente_id = ? AND token <> ?").bind(id, c.get("sessao")), gastaCodigos(db, email)]);
  return c.json({ ok: true });
});
/** Leva junto pedidos e endereços: quem pede para sair tem direito a não deixar nada. */
app.delete("/api/eu", async (c) => {
  const id = dono(c), db = c.env.DB;
  // A pizzaria está com ele na mão: apagado, sumiria do painel com o endereço. Depois de 12 horas, um pedido que ela esqueceu de fechar não prende a conta.
  if (await db.prepare("SELECT 1 FROM pedidos WHERE cliente_id = ? AND criado_em > ? AND aceito_em IS NOT NULL AND entregue_em IS NULL AND cancelado_em IS NULL").bind(id, Date.now() - 12 * HORA).first()) falha(409, "Você tem um pedido em andamento. Apague a conta depois que ele chegar.");
  await db.batch([...["DELETE FROM cadastros", "DELETE FROM tentativas", "UPDATE codigos SET senha = NULL"].map((q) => db.prepare(`${q} WHERE email = (SELECT email FROM clientes WHERE id = ?)`).bind(id)), ...["pedidos", "enderecos", "sessoes"].map((t) => db.prepare(`DELETE FROM ${t} WHERE cliente_id = ?`).bind(id)), db.prepare("DELETE FROM clientes WHERE id = ?").bind(id)]);
  deleteCookie(c, "sessao", { path: "/" });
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
const CAMPOS = "numero, criado_em, nome, telefone, tipo, endereco, pagamento, troco, itens, total, aceito_em, preparo_min, entrega_min, saiu_em, entregue_em, avaliado_em, cancelado_em";
const comItens = (p: Record<string, unknown>) => ({ ...p, itens: JSON.parse(p.itens as string) }) as Pedido;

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
  const cardapio = (await db.prepare("SELECT id, nome, preco FROM itens WHERE NOT esgotado AND id IN (SELECT value FROM json_each(?))").bind(JSON.stringify(d.itens.map((i) => i?.id ?? 0))).all<Item>()).results;
  const itens = d.itens.map((i) => {
    const item = cardapio.find((x) => x.id === i?.id) ?? falha(409, "Um item esgotou ou saiu do cardápio. Confira o pedido e envie de novo.");
    return { nome: item.nome, qtd: inteiro(i.qtd, 1, 50) ? i.qtd : falha(400, "Confira as quantidades."), preco: item.preco, obs: texto(i.obs, "a observação", 140) };
  });
  const total = itens.reduce((s, i) => s + i.preco * i.qtd, 0);
  if (d.total !== total) falha(409, "Os preços mudaram. Confira o novo total e envie de novo.");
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
  const p = comItens(novo);
  avisaEquipe(c, { titulo: `Novo pedido nº ${p.numero}`, texto: `${p.nome}, ${p.tipo}, ${reais(p.total)}. Abra para aceitar.`, rota: "/painel" });
  return c.json(p, 201);
});

app.get("/api/pedidos/:numero{[0-9]+}", async (c) => {
  const p = await c.env.DB.prepare(`SELECT ${CAMPOS} FROM pedidos WHERE numero = ? AND cliente_id = ?`).bind(c.req.param("numero"), dono(c)).first();
  return p ? c.json(comItens(p)) : falha(404, "Não achamos esse pedido na sua conta.");
});
/** O que o cliente confirma: que recebeu e, depois, que avaliou. Tocar de novo não muda a hora nem avisa outra vez. */
app.put("/api/pedidos/:numero{[0-9]+}/:feito{recebi|avaliei}", async (c) => {
  const recebi = c.req.param("feito") === "recebi", numero = c.req.param("numero"), id = dono(c), db = c.env.DB;
  const mudou = await db.prepare(`UPDATE pedidos SET ${recebi ? "entregue_em = ? WHERE saiu_em IS NOT NULL AND entregue_em IS NULL" : "avaliado_em = ? WHERE entregue_em IS NOT NULL AND avaliado_em IS NULL"} AND cancelado_em IS NULL AND numero = ? AND cliente_id = ? RETURNING nome`).bind(Date.now(), numero, id).first<string>("nome");
  if (mudou) avisaEquipe(c, { titulo: `Pedido nº ${numero}: ${recebi ? "recebido" : "avaliado"}`, texto: recebi ? `${mudou} confirmou que recebeu.` : `${mudou} disse que avaliou a pizzaria no Google.`, rota: "/painel" });
  const p = await db.prepare(`SELECT ${CAMPOS} FROM pedidos WHERE numero = ? AND cliente_id = ?`).bind(numero, id).first();
  return p ? c.json(comItens(p)) : falha(404, "Não achamos esse pedido na sua conta.");
});

// ---------- Notificações ----------
app.get("/api/avisos", async (c) => c.json({ chave: (await chaveDoSite(c.env.DB)).publica }));
/** O aparelho fica preso a esta entrada: sair da conta, ou ela vencer, desliga as notificações dele. */
app.post("/api/avisos", async (c) => {
  dono(c);
  const d = await corpo(c), k = (d.keys ?? {}) as Record<string, unknown>, endpoint = String(d.endpoint);
  if (endpoint.length > 1000 || !enderecoDeAviso(endpoint) || !/^[\w-]{87}=?$/.test(String(k.p256dh)) || !/^[\w-]{22}(==)?$/.test(String(k.auth))) falha(400, "Este navegador não aceita as notificações do site.");
  await c.env.DB.prepare("INSERT INTO avisos VALUES (?, ?, ?, ?) ON CONFLICT (endpoint) DO UPDATE SET sessao = excluded.sessao, p256dh = excluded.p256dh, auth = excluded.auth").bind(endpoint, c.get("sessao"), k.p256dh as string, k.auth as string).run();
  return c.json({ ok: true }, 201);
});
/** Vai depois da resposta: quem tocou no botão não espera o serviço de notificação. */
const manda = (c: Context<App>, quem: string, valor: unknown, aviso: Aviso) => c.executionCtx.waitUntil((async () => {
  const r = await c.env.DB.prepare(`SELECT endpoint, p256dh, auth FROM avisos JOIN sessoes ON token = sessao JOIN clientes ON clientes.id = cliente_id WHERE expira_em > ? AND ${quem}`).bind(Date.now(), valor).all<Aparelho>();
  await avisa(c.env.DB, new URL(c.req.url).origin, r.results, aviso);
})().catch(console.error));
const avisaEquipe = (c: Context<App>, aviso: Aviso) => manda(c, "email IN (SELECT value FROM json_each(?))", JSON.stringify(equipe(c)), aviso);

app.all("/api/*", (c) => c.json({ erro: "Endereço não encontrado." }, 404));
export default app;
