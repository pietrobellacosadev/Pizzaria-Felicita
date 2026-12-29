import assert from "node:assert/strict";
import { createDecipheriv, createECDH, createHash, createPublicKey, hkdfSync, pbkdf2Sync, randomBytes, verify } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, mock, test } from "node:test";
import type { Item } from "../compartilhado/cardapio.ts";
import { situacao } from "../compartilhado/loja.ts";
import { etapa, hora, mensagem, mensagemAoCliente, type Pedido, previsao, reais, recado } from "../compartilhado/pedido.ts";
import { embaralha } from "../compartilhado/senha.ts";
import { cifra, enderecoDeAviso } from "../worker/aviso.ts";
import servidor from "../worker/index.ts";

const SABADO = Date.parse("2027-01-02T19:30:00-03:00"), SEGUNDA = Date.parse("2027-01-04T19:30:00-03:00");
mock.timers.enable({ apis: ["Date"], now: SABADO });
let codigo = "", carta: { html: string; text: string }, emailCai = false;
let google: { email: string; email_verified: boolean; name?: string } | null, troca: URLSearchParams; // quem o Google diz que é, e o que mandamos para saber
const empurrados: { url: string; headers: Record<string, string>; body: Uint8Array }[] = []; // o que foi para o serviço de notificação
mock.method(globalThis, "fetch", async (url: string, o: { headers: any; body: any }) => url.includes("googleapis.com/fcm") ? (empurrados.push({ url, ...o }), new Response("", { status: url.endsWith("morto") ? 410 : 201 })) : url === "https://oauth2.googleapis.com/token" ? ((troca = o.body), google ? Response.json({ id_token: `x.${Buffer.from(JSON.stringify(google)).toString("base64url")}.x` }) : new Response("{}", { status: 400 })) : ((carta = JSON.parse(o.body)), (codigo = JSON.parse(o.body).subject.slice(0, 6)), new Response("{}", { status: emailCai ? 500 : 200 })));
mock.method(console, "error", () => {});
beforeEach(() => ((emailCai = false), mock.timers.setTime(SABADO)));

/** O servidor de verdade sobre um banco em memória. */
function pizzaria() {
  const db = new DatabaseSync(":memory:");
  for (const f of readdirSync("db/migrations").sort()) db.exec(readFileSync(`db/migrations/${f}`, "utf8"));
  const roda = (q: string, a: any[] = []): any => {
    // O D1 aceita ?1 repetido com valores na ordem, e o node:sqlite pede por nome.
    const p = () => (/\?\d/.test(q) ? [Object.fromEntries(a.map((v, i) => [`?${i + 1}`, v]))] : a);
    return {
      bind: (...x: any[]) => roda(q, x),
      first: async (c?: string) => { const l: any = db.prepare(q).get(...p()) ?? null; return c && l ? l[c] : l; },
      all: async () => ({ results: db.prepare(q).all(...p()) }),
      run: async () => ({ meta: { changes: Number(db.prepare(q).run(...p()).changes) } }),
    };
  };
  const DB = { prepare: (q: string) => roda(q), batch: async (l: any[]) => { const r = []; for (const x of l) r.push(await x.all()); return r; } };
  const pessoa = (ip = "local") => {
    const biscoitos = new Map<string, string>();
    return async (metodo: string, rota: string, corpo?: unknown) => {
      const depois: Promise<unknown>[] = [];
      const r = await servidor.request(`http://x/api${rota}`, { method: metodo, headers: { "content-type": "application/json", origin: "http://x", "cf-connecting-ip": ip, cookie: [...biscoitos].map((b) => b.join("=")).join("; ") }, body: corpo instanceof Uint8Array ? corpo : corpo && JSON.stringify(corpo) } as RequestInit, { DB, REMETENTE: "x", GOOGLE_ID: "id", GOOGLE_SEGREDO: "chave", EQUIPE: "outra@x.com, Dona@X.com" } as any, { waitUntil: (p: Promise<unknown>) => depois.push(p), passThroughOnException() {}, props: {} } as any);
      await Promise.all(depois);
      for (const b of r.headers.getSetCookie()) { const [, nome, valor] = b.match(/^(\w+)=([^;]*)/)!; valor ? biscoitos.set(nome, valor) : biscoitos.delete(nome); }
      return { status: r.status, para: r.headers.get("location"), d: (r.headers.get("content-type")?.includes("json") ? await r.json() : new Uint8Array(await r.arrayBuffer())) as any };
    };
  };
  return { db, pessoa };
}
const CADASTRO = { nome: "Ana Lima", telefone: "(19) 91234-5678", cep: "13450-000", rua: "Rua A", numero: "10", complemento: "", bairro: "Centro", cidade: "Santa Bárbara d'Oeste" };
const SENHA = "a".repeat(43), OUTRA = "b".repeat(43); // já como o navegador manda
async function cliente(loja: ReturnType<typeof pizzaria>, email: string) {
  const f = loja.pessoa();
  const { pedido } = (await f("POST", "/codigo", { email, senha: SENHA })).d;
  assert.deepEqual((await f("POST", "/entrar", { pedido, codigo })).d, { cadastro: true });
  assert.equal((await f("POST", "/cadastro", CADASTRO)).status, 201);
  return f;
}
const PIZZA = pizzaria().db.prepare("SELECT * FROM itens ORDER BY id LIMIT 1").get() as unknown as Item;
const compra = (mais = {}) => ({ tipo: "retirada", pagamento: "pix", troco: null, total: PIZZA.preco * 2, itens: [{ id: PIZZA.id, qtd: 2, obs: "sem\ncebola" }], ...mais });

test("a pizzaria abre de sexta a domingo, das 18h às 22h de Brasília", () => {
  const em = (s: string) => situacao(new Date(`${s}-03:00`));
  assert.deepEqual(em("2027-01-01T18:00:00"), { aberta: true, texto: "Aberto até 22h" }); // sexta
  assert.equal(em("2027-01-01T17:59:00").texto, "Abre hoje às 18h");
  assert.equal(em("2027-01-01T22:00:00").texto, "Abre amanhã às 18h");
  assert.equal(em("2027-01-03T21:59:00").aberta, true); // domingo
  assert.equal(em("2027-01-03T22:00:00").texto, "Abre sexta às 18h");
  assert.equal(em("2027-01-04T19:00:00").aberta, false);
});

test("código errado não entra, acaba em 5 tentativas e vence em 10 minutos", async () => {
  const f = pizzaria().pessoa();
  let { pedido } = (await f("POST", "/codigo", { email: "ana@x.com", senha: SENHA })).d;
  assert.ok(carta.html.includes(codigo) && carta.html.includes("http://x/marca/email.png") && carta.text.includes(codigo));
  const errado = codigo === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await f("POST", "/entrar", { pedido, codigo: errado })).status, 400);
  assert.equal((await f("POST", "/entrar", { pedido, codigo })).status, 400);
  ({ pedido } = (await f("POST", "/codigo", { email: "ana@x.com", senha: SENHA })).d);
  mock.timers.setTime(SABADO + 601_000);
  assert.equal((await f("POST", "/entrar", { pedido, codigo })).status, 400);
});

test("cadastro só com o código confirmado, uma vez, e depois entra direto", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  const { pedido } = (await f("POST", "/codigo", { email: "Ana@X.com", senha: SENHA })).d;
  assert.equal((await f("POST", "/cadastro", CADASTRO)).status, 409);
  await f("POST", "/entrar", { pedido, codigo });
  assert.deepEqual((await f("GET", "/eu")).d, { novo: { email: "ana@x.com", nome: "" } });
  assert.equal((await loja.pessoa()("POST", "/cadastro", { ...CADASTRO, pedido, email: "ana@x.com" })).status, 409); // outro navegador
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, cep: "1" })).status, 400);
  assert.equal((await f("POST", "/cadastro", CADASTRO)).status, 201);
  assert.equal((await f("POST", "/cadastro", CADASTRO)).status, 409);
  const { d } = await f("GET", "/eu");
  assert.deepEqual([d.email, d.telefone, d.enderecos[0].cep], ["ana@x.com", "19912345678", "13450000"]);
  await f("POST", "/sair", {});
  assert.equal((await f("GET", "/eu")).d, null);
  const outro = (await f("POST", "/codigo", { email: "ana@x.com", senha: SENHA })).d.pedido;
  assert.deepEqual((await f("POST", "/entrar", { pedido: outro, codigo })).d, { cadastro: false });
  assert.equal((await f("GET", "/eu")).d.nome, "Ana Lima");
});

test("entra com e-mail e senha, e a conta feita pelo Google só depois de criar uma", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), f = loja.pessoa();
  const entra = (quem: typeof f, email: string, senha: unknown) => quem("POST", "/entrar/senha", { email, senha });
  assert.equal((await ana("GET", "/eu")).d.senha, true);
  const errada = await entra(f, "ana@x.com", OUTRA);
  assert.equal(errada.status, 400);
  for (const [email, senha] of [["ninguem@x.com", SENHA], ["ana@x.com", undefined], ["ana@x.com", ""]] as const) assert.deepEqual(await entra(f, email, senha), errada); // não conta quem é cliente
  assert.equal((await f("GET", "/eu")).d, null);
  assert.equal((await entra(f, " Ana@X.com", SENHA)).status, 200);
  assert.equal((await f("GET", "/eu")).d.email, "ana@x.com");
  assert.ok(!JSON.stringify(loja.db.prepare("SELECT senha FROM clientes").all()).includes(SENHA)); // o banco não guarda o que abre a conta

  google = { email: "bia@x.com", email_verified: true, name: "Bia" };
  const bia = loja.pessoa(), longe = loja.pessoa();
  await volta(bia, (await ida(bia)).searchParams.get("state"));
  await bia("POST", "/cadastro", CADASTRO);
  assert.equal((await bia("GET", "/eu")).d.senha, false);
  for (const nada of [undefined, "", "null", null]) assert.equal((await entra(longe, "bia@x.com", nada)).status, 400);
  for (const atual of [undefined, null, "", SENHA]) assert.equal((await bia("PUT", "/senha", { atual, nova: SENHA })).status, 400); // a primeira só com o código: um aparelho esquecido aberto não basta
  const { pedido } = (await bia("POST", "/codigo", { email: "bia@x.com", senha: SENHA })).d;
  await bia("POST", "/entrar", { pedido, codigo });
  assert.equal((await entra(longe, "bia@x.com", SENHA)).status, 200);
  for (const atual of [undefined, OUTRA]) assert.equal((await bia("PUT", "/senha", { atual, nova: OUTRA })).status, 400);
  assert.equal((await bia("PUT", "/senha", { atual: SENHA, nova: "curta" })).status, 400);
  assert.equal((await bia("PUT", "/senha", { atual: SENHA, nova: OUTRA })).status, 200);
  assert.deepEqual([(await bia("GET", "/eu")).d.nome, (await longe("GET", "/eu")).d], ["Ana Lima", null]); // só os outros aparelhos saem
  assert.equal((await loja.pessoa()("PUT", "/senha", { nova: SENHA })).status, 401);
});

test("a senha só vale depois do código: ninguém toma o e-mail dos outros, e quem esqueceu cria outra", async () => {
  const loja = pizzaria(), dona = await cliente(loja, "dona@x.com"), mau = loja.pessoa(), entra = (f: typeof mau, senha: string) => f("POST", "/entrar/senha", { email: "dona@x.com", senha });
  const { pedido } = (await mau("POST", "/codigo", { email: "dona@x.com", senha: OUTRA })).d;
  assert.equal((await mau("POST", "/entrar", { pedido, codigo: codigo === "000000" ? "111111" : "000000" })).status, 400);
  assert.deepEqual([(await entra(mau, OUTRA)).status, (await entra(mau, SENHA)).status], [400, 200]);
  assert.equal((await mau("POST", "/codigo", { email: "nova@x.com" })).status, 400); // sem senha não há código
  const novo = loja.pessoa(), n = (await novo("POST", "/codigo", { email: "dona@x.com", senha: OUTRA })).d.pedido;
  assert.deepEqual((await novo("POST", "/entrar", { pedido: n, codigo })).d, { cadastro: false });
  assert.deepEqual([(await dona("GET", "/eu")).d, (await novo("GET", "/eu")).d.nome], [null, "Ana Lima"]); // os outros aparelhos saem
  assert.deepEqual([(await entra(loja.pessoa(), SENHA)).status, (await entra(loja.pessoa(), OUTRA)).status], [400, 200]);
});

test("trocar a senha vale na hora: nem código, nem cadastro, nem entrada de antes passam por cima", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), mau = loja.pessoa(), entra = async (senha: string, email = "ana@x.com") => (await loja.pessoa()("POST", "/entrar/senha", { email, senha })).status;
  const { pedido } = (await mau("POST", "/codigo", { email: "ana@x.com", senha: SENHA })).d, antigo = codigo;
  assert.equal((await ana("PUT", "/senha", { atual: SENHA, nova: OUTRA })).status, 200);
  assert.equal((await mau("POST", "/entrar", { pedido, codigo: antigo })).status, 400);
  assert.deepEqual([await entra(SENHA), await entra(OUTRA)], [400, 200]);

  const parado = (await mau("POST", "/codigo", { email: "bia@x.com", senha: OUTRA })).d.pedido;
  assert.deepEqual((await mau("POST", "/entrar", { pedido: parado, codigo })).d, { cadastro: true });
  await cliente(loja, "bia@x.com");
  assert.equal((await mau("POST", "/cadastro", CADASTRO)).status, 409);
  assert.deepEqual([await entra(OUTRA, "bia@x.com"), await entra(SENHA, "bia@x.com")], [400, 200]);

  // A senha muda logo depois de ser conferida: a sessão não abre e a troca não grava.
  loja.db.exec("CREATE TRIGGER troca AFTER DELETE ON tentativas BEGIN UPDATE clientes SET senha = 'a:nova'; END");
  const sessoes = () => loja.db.prepare("SELECT count(*) n FROM sessoes").get()!.n, antes = sessoes();
  assert.equal(await entra(OUTRA), 400);
  loja.db.prepare("UPDATE clientes SET senha = 's:' || ? WHERE email = 'ana@x.com'").run(createHash("sha256").update("s" + OUTRA).digest(loja.db.prepare("SELECT length(token) n FROM sessoes").get()!.n === 64 ? "hex" : "base64url"));
  assert.equal((await ana("PUT", "/senha", { atual: OUTRA, nova: SENHA })).status, 400);
  assert.deepEqual([sessoes(), loja.db.prepare("SELECT senha FROM clientes WHERE email = 'ana@x.com'").get()!.senha], [antes, "a:nova"]);
});

test("quem entra leva embora os registros de mais de um dia", async () => {
  const loja = pizzaria(), f = await cliente(loja, "ana@x.com"), n = () => loja.db.prepare("SELECT (SELECT count(*) FROM codigos) + (SELECT count(*) FROM tentativas) n").get()!.n;
  assert.equal(loja.db.prepare("SELECT senha FROM codigos").get()!.senha, null); // o código usado não guarda a senha
  await f("POST", "/entrar/senha", { email: "ana@x.com", senha: OUTRA });
  assert.equal(n(), 2);
  mock.timers.setTime(SABADO + 25 * 3_600_000);
  assert.equal((await f("POST", "/entrar/senha", { email: "ana@x.com", senha: SENHA })).status, 200);
  assert.equal(n(), 0);
});

test("quem fica adivinhando a senha é barrado, sem trancar a dona da conta", async () => {
  const loja = pizzaria();
  await cliente(loja, "ana@x.com");
  const entra = async (ip: string, senha: string, email = "ana@x.com") => (await loja.pessoa(ip)("POST", "/entrar/senha", { email, senha })).status;
  for (let i = 0; i < 9; i++) await entra("1", OUTRA);
  assert.equal(await entra("1", SENHA), 200); // acertar zera a conta
  for (let i = 0; i < 10; i++) assert.equal(await entra("1", OUTRA), 400);
  assert.deepEqual([await entra("1", SENHA), await entra("2", SENHA)], [429, 200]);
  for (let i = 0; i < 60; i++) await entra("3", OUTRA, `p${i}@x.com`);
  assert.equal(await entra("3", OUTRA, "outro@x.com"), 429); // muitos e-mails da mesma conexão
  for (let i = 0; i < 45; i++) await entra(`r${i}`, OUTRA);
  assert.equal(await entra("r99", SENHA), 429); // muitas conexões no mesmo e-mail
  mock.timers.setTime(SABADO + 3_601_000);
  assert.equal(await entra("1", SENHA), 200);
});

test("a senha embaralhada não muda: se mudar, ninguém mais entra", async () => {
  const s = await embaralha("ana@x.com", "ação secreta");
  assert.equal(s, pbkdf2Sync("ação secreta", "pizzaria-felicita:ana@x.com", 600_000, 32, "sha256").toString("base64url"));
  assert.equal(await embaralha(" Ana@X.com ", "ação secreta".normalize("NFD")), s);
});

type Pessoa = ReturnType<ReturnType<typeof pizzaria>["pessoa"]>;
const ida = async (f: Pessoa, volta = "") => new URL((await f("GET", `/google?volta=${encodeURIComponent(volta)}`)).para!);
const volta = async (f: Pessoa, state: string | null) => (await f("GET", `/google/volta?code=abc&state=${state}`)).para;

test("com o Google, quem é novo completa o cadastro e quem já tem conta entra nela", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  google = { email: "Ana@X.com", email_verified: true, name: "Ana do Google" };
  const { origin, searchParams: q } = await ida(f, "/pedido");
  assert.deepEqual([origin, q.get("client_id"), q.get("redirect_uri"), q.get("scope")], ["https://accounts.google.com", "id", "http://x/api/google/volta", "openid email profile"]);
  assert.equal(await volta(f, q.get("state")), "/pedido");
  assert.deepEqual([troca.get("code"), troca.get("client_secret"), troca.get("redirect_uri")], ["abc", "chave", q.get("redirect_uri")]);
  assert.equal(createHash("sha256").update(troca.get("code_verifier")!).digest("base64url"), q.get("code_challenge"));
  assert.deepEqual((await f("GET", "/eu")).d, { novo: { email: "ana@x.com", nome: "Ana do Google" } });
  assert.equal((await f("POST", "/pedidos", compra())).status, 401); // sem cadastro ainda não pede
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, email: "dona@x.com" })).status, 201); // o e-mail mandado pelo navegador não vale
  assert.deepEqual([(await f("GET", "/eu")).d.email, (await f("GET", "/eu")).d.equipe], ["ana@x.com", false]);

  const bia = await cliente(loja, "bia@x.com"), outra = loja.pessoa(); // a conta feita por código é a mesma
  await bia("POST", "/pedidos", compra());
  google = { email: "bia@x.com", email_verified: true, name: "Outro Nome" };
  await volta(outra, (await ida(outra)).searchParams.get("state"));
  assert.equal((await outra("GET", "/eu")).d.nome, "Ana Lima");
  assert.equal((await bia("GET", "/eu")).d.senha, true); // entrar pelo Google não mexe na senha nem fecha os outros aparelhos
  assert.equal((await outra("GET", "/pedidos")).d.length, 1);
});

test("volta do Google forjada, repetida, sem e-mail confirmado ou recusada não entra", async () => {
  const loja = pizzaria(), f = loja.pessoa(), RUIM = "/perfil?google=falhou";
  await cliente(loja, "ana@x.com");
  google = { email: "ana@x.com", email_verified: true };
  assert.equal(await volta(f, "x"), RUIM); // não começou aqui
  const state = (await ida(f)).searchParams.get("state");
  assert.equal(await volta(loja.pessoa(), state), RUIM); // outro navegador
  assert.equal(await volta(f, "x"), RUIM);
  assert.equal(await volta(f, state), RUIM); // a tentativa errada gastou a ida
  google.email_verified = false;
  assert.equal(await volta(f, (await ida(f)).searchParams.get("state")), RUIM);
  google = null;
  assert.equal(await volta(f, (await ida(f, "/painel")).searchParams.get("state")), "/painel?google=falhou");
  assert.equal(await volta(f, (await ida(f, "/pedido/12")).searchParams.get("state")), "/pedido/12?google=falhou");
  await ida(f, "/pedido");
  assert.equal((await f("GET", "/google/volta?error=access_denied")).para, "/pedido"); // desistiu: sem aviso
  for (const fora of ["https://mau.com", "//mau.com", "/pedido/../x", "/pedido/1x", ""]) { google = { email: "nova@x.com", email_verified: true }; assert.equal(await volta(f, (await ida(f, fora)).searchParams.get("state")), "/perfil", fora); }
  assert.equal(loja.db.prepare("SELECT count(*) n FROM sessoes").get()!.n, 1);
});

test("cadastro aberto vence em uma hora, e sair desiste dele", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  google = { email: "ana@x.com", email_verified: true };
  const entra = async () => volta(f, (await ida(f)).searchParams.get("state"));
  await entra();
  await f("POST", "/sair", {});
  assert.equal((await f("GET", "/eu")).d, null);
  assert.equal(loja.db.prepare("SELECT count(*) n FROM cadastros").get()!.n, 0);
  await entra();
  mock.timers.setTime(SABADO + 3_601_000);
  assert.equal((await f("GET", "/eu")).d, null);
  assert.equal((await f("POST", "/cadastro", CADASTRO)).status, 409);
});

test("sem as chaves do Google ninguém entra por ele", async () => {
  const r = await servidor.request("http://x/api/google?email=dona@x.com", {}, { EQUIPE: "dona@x.com" } as any);
  assert.deepEqual([r.headers.get("location"), r.headers.get("set-cookie")], ["/perfil?google=falhou", null]);
});

test("telefone com o zero do DDD ou o 55 na frente é guardado sem eles", async () => {
  const f = await cliente(pizzaria(), "ana@x.com");
  for (const [digitado, guardado] of [["019 99123-4567", "19991234567"], ["01936292378", "1936292378"], ["+55 19 99123-4567", "19991234567"], ["55 99123-4567", "55991234567"]]) {
    assert.equal((await f("PUT", "/eu", { nome: "Ana", telefone: digitado })).status, 200, digitado);
    assert.equal((await f("GET", "/eu")).d.telefone, guardado);
  }
});

test("e-mail que não sai vira aviso e não gasta o limite; o sétimo código é recusado", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  emailCai = true;
  assert.equal((await f("POST", "/codigo", { email: "a@x.com", senha: SENHA })).status, 503);
  assert.equal(loja.db.prepare("SELECT count(*) n FROM codigos").get()!.n, 0);
  emailCai = false;
  for (let i = 0; i < 6; i++) assert.equal((await f("POST", "/codigo", { email: "a@x.com", senha: SENHA })).status, 200);
  assert.equal((await f("POST", "/codigo", { email: "a@x.com", senha: SENHA })).status, 429);
  mock.timers.setTime(SABADO + 3_601_000);
  assert.equal((await f("POST", "/codigo", { email: "a@x.com", senha: SENHA })).status, 200); // o bloqueio dura uma hora, não o dia
});

test("pedido usa o preço do servidor, guarda o histórico e monta a mensagem", async () => {
  const f = await cliente(pizzaria(), "ana@x.com");
  const endereco_id = (await f("GET", "/eu")).d.enderecos[0].id;
  assert.equal((await f("POST", "/pedidos", compra({ total: 1 }))).status, 409);
  const { status, d } = await f("POST", "/pedidos", compra({ tipo: "entrega", endereco_id, pagamento: "dinheiro", troco: 20000 }));
  assert.equal(status, 201);
  assert.deepEqual((await f("GET", "/pedidos")).d, [d]);
  assert.equal(mensagem(d as Pedido), [
    "*Pedido nº 1*", "", `2x ${PIZZA.nome}: ${reais(PIZZA.preco * 2)}`, "   Obs.: sem cebola", "", `*Total: ${reais(PIZZA.preco * 2)}* + taxa de entrega`, "Pagamento: Dinheiro, troco para R$ 200,00", "",
    "*Entregar em:* Rua A, 10, Centro, Santa Bárbara d'Oeste, CEP 13450-000", "Nome: Ana Lima", "Telefone: (19) 91234-5678",
  ].join("\n"));
});

test("só a equipe mexe no cardápio", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), dona = await cliente(loja, "dona@x.com");
  const antes = (await ana("GET", "/cardapio")).d;
  const NOVO = { secao_id: 1, nome: "X", descricao: "", preco: 100, foto: "" };
  for (const [metodo, rota, corpo] of [["POST", "secoes", { nome: "X" }], ["PUT", "secoes/1", { nome: "X" }], ["DELETE", "secoes/1"], ["PUT", "secoes/ordem", { ids: [2, 1] }], ["POST", "itens", NOVO], ["PUT", "itens/1", NOVO], ["PUT", "itens/1/esgotado", { esgotado: true }], ["DELETE", "itens/1"], ["POST", "fotos", new Uint8Array([255, 216, 255])]] as const) {
    assert.equal((await ana(metodo, `/painel/${rota}`, corpo)).status, 403, rota);
    assert.equal((await loja.pessoa()(metodo, `/painel/${rota}`, corpo)).status, 401, rota);
  }
  assert.deepEqual((await ana("GET", "/cardapio")).d, antes);
  assert.deepEqual([(await ana("GET", "/eu")).d.equipe, (await dona("GET", "/eu")).d.equipe], [false, true]);
});

test("a pizzaria cria seção e item, muda a ordem, move e apaga", async () => {
  const loja = pizzaria(), f = await cliente(loja, "dona@x.com"), ver = async () => (await f("GET", "/cardapio")).d;
  const { id: secao } = (await f("POST", "/painel/secoes", { nome: " Pizzas  doces " })).d;
  const JPEG = new Uint8Array([255, 216, 255, 1, 2, 3]);
  const { foto } = (await f("POST", "/painel/fotos", JPEG)).d;
  assert.deepEqual((await f("GET", foto.slice(4))).d, JPEG);
  assert.equal((await f("POST", "/painel/fotos", new Uint8Array([60, 104, 116]))).status, 400);
  const item = { secao_id: secao, nome: "Brigadeiro", descricao: "Chocolate", preco: 4500, foto };
  const { id } = (await f("POST", "/painel/itens", item)).d;
  assert.deepEqual((await ver()).at(-1), { id: secao, nome: "Pizzas doces", itens: [{ id, nome: "Brigadeiro", descricao: "Chocolate", preco: 4500, foto, esgotado: false }] });
  for (const ruim of [{ preco: 0 }, { preco: 1.5 }, { preco: "45" }, { nome: " " }, { foto: "javascript:alert(1)" }, { foto: "https://x.com/a.jpg" }]) assert.equal((await f("POST", "/painel/itens", { ...item, ...ruim })).status, 400, JSON.stringify(ruim));
  assert.equal((await f("POST", "/painel/itens", { ...item, secao_id: 99 })).status, 404);
  await f("PUT", "/painel/secoes/ordem", { ids: [secao, 2, 1] });
  assert.deepEqual((await ver()).map((s: any) => s.id), [secao, 2, 1]);
  await f("PUT", `/painel/itens/${id}`, { ...item, secao_id: 1 }); // vai para o fim da outra seção
  assert.equal((await ver()).at(-1).itens.at(-1).id, id);
  assert.equal((await f("DELETE", `/painel/itens/${id}`)).status, 200);
  assert.equal((await f("PUT", `/painel/itens/${id}`, item)).status, 404);
  mock.timers.setTime(SABADO + 90_000_000);
  await f("POST", "/painel/fotos", JPEG); // a foto que ficou sem item sai no envio seguinte
  assert.equal((await f("GET", foto.slice(4))).status, 404);
  await f("DELETE", "/painel/secoes/1");
  assert.deepEqual((await ver()).map((s: any) => s.id), [secao, 2]);
  assert.equal(loja.db.prepare("SELECT count(*) n FROM itens WHERE secao_id = 1").get()!.n, 0);
});

test("item esgotado, apagado ou com preço novo não entra no pedido pelo valor antigo", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), dona = await cliente(loja, "dona@x.com");
  const muda = (d: object) => dona("PUT", `/painel/itens/${PIZZA.id}`, { secao_id: 1, nome: PIZZA.nome, descricao: "", preco: PIZZA.preco, foto: "", ...d });
  await muda({ preco: PIZZA.preco + 100 });
  assert.match((await ana("POST", "/pedidos", compra())).d.erro, /preços mudaram/);
  const chave = (esgotado: boolean) => dona("PUT", `/painel/itens/${PIZZA.id}/esgotado`, { esgotado });
  await chave(true);
  assert.match((await ana("POST", "/pedidos", compra())).d.erro, /esgotou/);
  await muda({}); // mudar o preço não põe o esgotado de volta à venda, nem a chave mexe no preço
  assert.equal((await ana("POST", "/pedidos", compra())).status, 409);
  await chave(false);
  assert.equal((await ana("POST", "/pedidos", compra())).status, 201);
  await dona("DELETE", `/painel/itens/${PIZZA.id}`);
  assert.equal((await ana("POST", "/pedidos", compra())).status, 409);
  assert.equal((await ana("GET", "/pedidos")).d[0].itens[0].nome, PIZZA.nome); // o histórico não muda
});

test("uma rede IPv6 sozinha não esgota os códigos dos outros", async () => {
  const loja = pizzaria();
  const de = async (ip: string, i: number) => (await loja.pessoa(ip)("POST", "/codigo", { email: `p${i}@x.com`, senha: SENHA })).status;
  for (let i = 0; i < 20; i++) assert.equal(await de(`2001:db8:1:2::${i + 1}`, i), 200);
  assert.equal(await de("2001:db8:1:2:9:9:9:9", 20), 429);
  assert.equal(await de("2001:db8:1:3::1", 21), 200);
});

test("pedido inválido, fora do horário ou sem conta é recusado", async () => {
  const loja = pizzaria(), f = await cliente(loja, "ana@x.com");
  for (const ruim of [{ itens: [] }, { itens: [{ id: PIZZA.id, qtd: 0 }] }, { itens: [{ id: PIZZA.id, qtd: 1.5 }] }, { pagamento: "toString" }, { tipo: "x" }, { tipo: "entrega" }, { tipo: "entrega", endereco_id: 99 }, { pagamento: "dinheiro", troco: 1 }])
    assert.equal((await f("POST", "/pedidos", compra(ruim))).status, 400, JSON.stringify(ruim));
  assert.equal((await f("POST", "/pedidos", compra({ itens: [{ id: "x", qtd: 1 }] }))).status, 409);
  assert.equal((await loja.pessoa()("POST", "/pedidos", compra())).status, 401);
  mock.timers.setTime(SEGUNDA);
  assert.match((await f("POST", "/pedidos", compra())).d.erro, /fechados\. Abre sexta às 18h/);
});

test("ninguém vê nem mexe no que é de outra pessoa", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), bia = await cliente(loja, "bia@x.com");
  const id = (await ana("GET", "/eu")).d.enderecos[0].id;
  await ana("POST", "/pedidos", compra());
  assert.deepEqual((await bia("GET", "/pedidos")).d, []);
  assert.equal((await bia("PUT", `/enderecos/${id}`, CADASTRO)).status, 404);
  await bia("DELETE", `/enderecos/${id}`);
  assert.equal((await ana("GET", "/eu")).d.enderecos.length, 1);
  assert.equal((await bia("POST", "/pedidos", compra({ tipo: "entrega", endereco_id: id }))).status, 400);
});

test("código fora da resposta e de uso único, sessão que vence, origem conferida e limites por cliente", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), f = loja.pessoa();
  const { d } = await f("POST", "/codigo", { email: "bia@x.com", senha: SENHA });
  assert.deepEqual(Object.keys(d), ["pedido"]);
  assert.equal((await f("POST", "/entrar", { ...d, codigo })).status, 200);
  assert.equal((await f("POST", "/entrar", { ...d, codigo })).status, 400);
  assert.equal((await servidor.request("http://x/api/sair", { method: "POST", headers: { "content-type": "text/plain", origin: "http://y" }, body: "{}" })).status, 403);
  for (let i = 0; i < 11; i++) assert.equal((await ana("POST", "/pedidos", compra())).status, i < 10 ? 201 : 429);
  for (let i = 1; i < 11; i++) assert.equal((await ana("POST", "/enderecos", CADASTRO)).status, i < 10 ? 201 : 409); // o cadastro já guardou um
  mock.timers.setTime(SABADO + 91 * 86_400_000);
  assert.equal((await ana("GET", "/eu")).d, null);
});

test("apagar a conta leva tudo da pessoa e nada dos outros", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), bia = await cliente(loja, "bia@x.com");
  for (const f of [ana, bia]) assert.equal((await f("POST", "/pedidos", compra())).status, 201);
  loja.db.prepare("INSERT INTO cadastros (token, email, nome, criado_em) VALUES ('a', 'ana@x.com', 'Ana', 0), ('b', 'caio@x.com', 'Caio', 0)").run(); // começados em outro aparelho
  for (const email of ["ana@x.com", "bia@x.com"]) await loja.pessoa()("POST", "/entrar/senha", { email, senha: OUTRA });
  await loja.pessoa()("POST", "/codigo", { email: "ana@x.com", senha: OUTRA });
  assert.equal((await ana("DELETE", "/eu")).status, 200);
  assert.equal((await ana("GET", "/eu")).d, null);
  for (const t of ["clientes", "enderecos", "pedidos", "sessoes", "cadastros", "tentativas"]) assert.equal(loja.db.prepare(`SELECT count(*) n FROM ${t}`).get()!.n, 1, t);
  assert.equal(loja.db.prepare("SELECT count(senha) n FROM codigos").get()!.n, 0);
  assert.equal((await bia("GET", "/pedidos")).d.length, 1);
  assert.equal((await loja.pessoa()("DELETE", "/eu")).status, 401);
});

/** Um aparelho com as notificações ligadas: decifra o que chega como o navegador faria. */
function aparelho(nome: string) {
  const par = createECDH("prime256v1"), auth = randomBytes(16), publica = par.generateKeys();
  const endpoint = `https://fcm.googleapis.com/fcm/send/${nome}`;
  const chega = () => empurrados.splice(0).filter((e) => e.url === endpoint).map(({ body, headers }) => {
    const b = Buffer.from(body), sal = b.subarray(0, 16), deles = b.subarray(21, 86);
    const h = (seg: Buffer, sl: Buffer, info: Buffer, n: number) => Buffer.from(hkdfSync("sha256", seg, sl, info, n));
    const base = h(par.computeSecret(deles), auth, Buffer.concat([Buffer.from("WebPush: info\0"), publica, deles]), 32);
    const d = createDecipheriv("aes-128-gcm", h(base, sal, Buffer.from("Content-Encoding: aes128gcm\0"), 16), h(base, sal, Buffer.from("Content-Encoding: nonce\0"), 12));
    d.setAuthTag(b.subarray(-16));
    const texto = Buffer.concat([d.update(b.subarray(86, -16)), d.final()]);
    return { ...JSON.parse(texto.subarray(0, -1).toString()), assinatura: headers.authorization };
  });
  return { chega, dados: { endpoint, keys: { p256dh: publica.toString("base64url"), auth: auth.toString("base64url") } } };
}

test("a notificação é cifrada como no exemplo da RFC 8291", async () => {
  const publica = "BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8", b = Buffer.from(publica, "base64url");
  const jwk = { kty: "EC", crv: "P-256", x: b.subarray(1, 33).toString("base64url"), y: b.subarray(33).toString("base64url") }, C = { name: "ECDH", namedCurve: "P-256" };
  const par = { publicKey: await crypto.subtle.importKey("jwk", jwk, C, true, []), privateKey: await crypto.subtle.importKey("jwk", { ...jwk, d: "yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw" }, C, true, ["deriveBits"]) };
  const r = await cifra("When I grow up, I want to be a watermelon", { p256dh: "BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4", auth: "BTBZMqHH6r4Tts7J_aSIgg" }, par, new Uint8Array(Buffer.from("DGv6ra1nlYgDCS1FRnbzlw", "base64url")));
  assert.equal(Buffer.from(r).toString("base64url"), "DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN");
});

test("o pedido anda por etapas, e cada lado é avisado do que o outro fez", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), dona = await cliente(loja, "dona@x.com"), bia = await cliente(loja, "bia@x.com");
  const dela = aparelho("ana"), da = aparelho("dona"), outra = aparelho("bia");
  for (const [f, a] of [[ana, dela], [dona, da], [bia, outra]] as const) assert.equal((await f("POST", "/avisos", a.dados)).status, 201);
  const endereco_id = (await ana("GET", "/eu")).d.enderecos[0].id, passo = (f: Pessoa, corpo: object) => f("PUT", "/painel/pedidos/1", corpo);
  const ver = async () => (await ana("GET", "/pedidos/1")).d as Pedido;

  await ana("POST", "/pedidos", compra({ tipo: "entrega", endereco_id }));
  assert.equal(empurrados.length, 1); // só a equipe
  const [novo] = da.chega();
  assert.deepEqual([novo.titulo, novo.rota], ["Novo pedido nº 1", "/painel"]);
  const [, dados, assinatura, k] = novo.assinatura.match(/^vapid t=(.+)\.(.+), k=(.+)$/)!, pub = Buffer.from(k, "base64url");
  const chave = createPublicKey({ format: "jwk", key: { kty: "EC", crv: "P-256", x: pub.subarray(1, 33).toString("base64url"), y: pub.subarray(33).toString("base64url") } });
  assert.ok(verify("sha256", Buffer.from(dados), { key: chave, dsaEncoding: "ieee-p1363" }, Buffer.from(assinatura, "base64url")));
  assert.equal(k, (await ana("GET", "/avisos")).d.chave);
  assert.equal((await ana("GET", "/eu")).d.andamento, 1);

  assert.equal((await ana("PUT", "/pedidos/1/recebi")).d.entregue_em, null); // ainda nem saiu
  assert.equal((await passo(dona, { etapa: "saiu" })).status, 409);
  for (const ruim of [{}, { preparo: 40 }, { preparo: 0, entrega: 20 }, { preparo: "40", entrega: 20 }]) assert.equal((await passo(dona, { etapa: "preparo", ...ruim })).status, 400);
  assert.equal((await passo(dona, { etapa: "toString" })).status, 400);
  assert.equal(empurrados.length, 0);

  const aceito = (await passo(dona, { etapa: "preparo", preparo: 40, entrega: 20 })).d as Pedido;
  assert.equal(hora(previsao(aceito)), "20h30"); // 19h30 + 40 + 20
  assert.deepEqual(dela.chega().map((a) => [a.titulo, a.texto, a.rota]), [["Pedido nº 1: aceito", "Já está em preparo. Chega por volta das 20h30.", "/pedido/1"]]);
  assert.equal((await passo(dona, { etapa: "preparo", preparo: 40, entrega: 20 })).status, 409); // tocou duas vezes
  assert.match(mensagemAoCliente(aceito, "https://x"), /^Olá, Ana!.*\n\n\*Pedido nº 1: aceito\*\nJá está em preparo.*\n\nAcompanhe: https:\/\/x\/pedido\/1$/s);

  mock.timers.setTime(SABADO + 50 * 60_000);
  await passo(dona, { etapa: "saiu" });
  assert.equal(dela.chega()[0].texto, "Chega por volta das 20h40."); // conta de quando saiu
  await passo(dona, { etapa: "saiu", volta: true });
  assert.deepEqual([etapa(await ver()), empurrados.length], ["preparo", 0]); // desfazer não avisa
  await passo(dona, { etapa: "saiu" });
  empurrados.length = 0;

  assert.equal((await ana("PUT", "/pedidos/1/avaliei")).d.avaliado_em, null); // antes de receber não dá
  assert.equal((await ana("PUT", "/pedidos/1/recebi")).d.entregue_em, SABADO + 50 * 60_000);
  assert.equal(da.chega()[0].texto, "Ana Lima confirmou que recebeu.");
  await ana("PUT", "/pedidos/1/recebi");
  assert.equal(empurrados.length, 0);
  assert.equal((await ana("GET", "/eu")).d.andamento, null);
  assert.equal(etapa((await passo(dona, { etapa: "entregue", volta: true })).d), "saiu"); // marcado por engano
  await ana("PUT", "/pedidos/1/recebi");
  empurrados.length = 0;
  await ana("PUT", "/pedidos/1/avaliei");
  assert.equal(da.chega()[0].titulo, "Pedido nº 1: avaliado");
  assert.equal((await passo(dona, { etapa: "cancelado" })).status, 409);
  assert.equal((await passo(dona, { etapa: "entregue", volta: true })).status, 409); // já avaliou: não volta mais

  await ana("POST", "/pedidos", compra());
  await dona("PUT", "/painel/pedidos/2", { etapa: "cancelado" });
  empurrados.length = 0;
  await dona("PUT", "/painel/pedidos/2", { etapa: "cancelado", volta: true });
  assert.equal(dela.chega()[0].titulo, "Pedido nº 2: enviado"); // desfazer um cancelamento avisa
  await dona("PUT", "/painel/pedidos/2", { etapa: "preparo", preparo: 40, entrega: 20 });
  assert.equal((await ana("DELETE", "/eu")).status, 409); // já está no forno
  mock.timers.setTime(SABADO + 13 * 3_600_000);
  assert.equal((await ana("DELETE", "/eu")).status, 200);
});

test("o painel não relê o histórico, e o pedido esquecido continua nele", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), dona = await cliente(loja, "dona@x.com");
  await ana("POST", "/pedidos", compra());
  loja.db.exec("WITH n(i) AS (SELECT 2 UNION ALL SELECT i + 1 FROM n WHERE i < 230) INSERT INTO pedidos (numero, cliente_id, criado_em, nome, telefone, tipo, endereco, pagamento, itens, total, entregue_em) SELECT i, cliente_id, criado_em, nome, telefone, tipo, endereco, pagamento, itens, total, criado_em FROM pedidos, n WHERE numero = 1");
  const lista = (await dona("GET", "/painel/pedidos")).d as Pedido[];
  assert.deepEqual([lista.length, lista[0].numero], [200, 1]);
  const consulta = readFileSync("worker/index.ts", "utf8").match(/numero IN \(SELECT \+numero.+?LIMIT 200/)![0];
  const plano = loja.db.prepare(`EXPLAIN QUERY PLAN SELECT * FROM pedidos WHERE ${consulta}`).all(0).map((x) => x.detail);
  assert.ok(!plano.some((p) => /^SCAN pedidos(?! USING)/.test(String(p))), plano.join("\n"));
});

test("retirada fica pronta, e cancelar vale até a entrega", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), dona = await cliente(loja, "dona@x.com"), passo = async (corpo: object) => (await dona("PUT", "/painel/pedidos/1", corpo)).d as Pedido;
  await ana("POST", "/pedidos", compra());
  const p = await passo({ etapa: "preparo", preparo: 30, entrega: 20 });
  assert.deepEqual([p.entrega_min, recado(p).texto], [null, "Já está em preparo. Fica pronto por volta das 20h00."]);
  assert.equal(recado(await passo({ etapa: "saiu" })).titulo, "Pronto para retirar");
  assert.equal(etapa(await passo({ etapa: "cancelado" })), "cancelado");
  assert.equal((await ana("PUT", "/pedidos/1/recebi")).d.entregue_em, null);
  assert.equal(etapa(await passo({ etapa: "cancelado", volta: true })), "saiu");
  assert.equal(etapa(await passo({ etapa: "entregue" })), "entregue");
  assert.equal((await dona("GET", "/painel/pedidos")).d.length, 1);
  mock.timers.setTime(SABADO + 13 * 3_600_000);
  assert.equal((await dona("GET", "/painel/pedidos")).d.length, 0);
});

test("pedido e notificação de cada um são só dele, e sair desliga", async () => {
  const loja = pizzaria(), ana = await cliente(loja, "ana@x.com"), bia = await cliente(loja, "bia@x.com"), dona = await cliente(loja, "dona@x.com"), a = aparelho("ana"), morto = aparelho("morto");
  await ana("POST", "/pedidos", compra());
  for (const [m, r] of [["GET", "/pedidos/1"], ["PUT", "/pedidos/1/recebi"]]) assert.deepEqual([(await bia(m, r)).status, (await loja.pessoa()(m, r)).status], [404, 401], r);
  for (const [m, r, c] of [["GET", "pedidos"], ["PUT", "pedidos/1", { etapa: "cancelado" }]] as const) assert.equal((await ana(m, `/painel/${r}`, c)).status, 403, r);
  assert.equal((await loja.pessoa()("POST", "/avisos", a.dados)).status, 401);
  for (const fora of ["http://fcm.googleapis.com/x", "https://mau.com/fcm.googleapis.com", "https://fcm.googleapis.com.mau.com/x", "https://localhost/x", "https://maupush.apple.com/x", "x"]) assert.equal(enderecoDeAviso(fora), false, fora);
  assert.equal(enderecoDeAviso("https://web.push.apple.com/x"), true);
  assert.equal((await ana("POST", "/avisos", { ...a.dados, endpoint: "https://mau.com/" })).status, 400);
  assert.equal((await ana("POST", "/avisos", { ...a.dados, keys: {} })).status, 400);
  const quantos = () => loja.db.prepare("SELECT count(*) n FROM avisos").get()!.n;
  await ana("POST", "/avisos", morto.dados);
  empurrados.length = 0;
  await dona("PUT", "/painel/pedidos/1", { etapa: "cancelado" });
  assert.deepEqual([empurrados.length, quantos()], [1, 0]); // aparelho que não existe mais é esquecido
  empurrados.length = 0;
  await ana("POST", "/avisos", a.dados);
  await bia("POST", "/avisos", a.dados); // o mesmo aparelho, agora em outra conta
  assert.equal(quantos(), 1);
  await dona("PUT", "/painel/pedidos/1", { etapa: "cancelado", volta: true });
  await dona("PUT", "/painel/pedidos/1", { etapa: "cancelado" });
  assert.equal(empurrados.length, 0);
  await bia("POST", "/sair", {});
  assert.equal(quantos(), 0);
});
