import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, mock, test } from "node:test";
import { ITENS } from "../compartilhado/cardapio.ts";
import { situacao } from "../compartilhado/loja.ts";
import { mensagem, type Pedido, reais } from "../compartilhado/pedido.ts";
import servidor from "../worker/index.ts";

const SABADO = Date.parse("2027-01-02T19:30:00-03:00"), SEGUNDA = Date.parse("2027-01-04T19:30:00-03:00");
mock.timers.enable({ apis: ["Date"], now: SABADO });
let codigo = "", emailCai = false;
mock.method(globalThis, "fetch", async (_: string, o: { body: string }) => ((codigo = JSON.parse(o.body).subject.slice(0, 6)), new Response("{}", { status: emailCai ? 500 : 200 })));
mock.method(console, "error", () => {});
beforeEach(() => ((emailCai = false), mock.timers.setTime(SABADO)));

/** O servidor de verdade sobre um banco em memória. */
function pizzaria() {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync("db/migrations/0001_inicial.sql", "utf8"));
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
    let biscoito = "";
    return async (metodo: string, rota: string, corpo?: unknown) => {
      const r = await servidor.request(`http://x/api${rota}`, { method: metodo, headers: { "content-type": "application/json", origin: "http://x", "cf-connecting-ip": ip, cookie: biscoito }, body: corpo && JSON.stringify(corpo) }, { DB, REMETENTE: "x" } as any);
      biscoito = r.headers.get("set-cookie")?.split(";")[0] ?? biscoito;
      return { status: r.status, d: (await r.json()) as any };
    };
  };
  return { db, pessoa };
}
const CADASTRO = { nome: "Ana Lima", telefone: "(19) 91234-5678", cep: "13450-000", rua: "Rua A", numero: "10", complemento: "", bairro: "Centro", cidade: "Santa Bárbara d'Oeste" };
async function cliente(loja: ReturnType<typeof pizzaria>, email: string) {
  const f = loja.pessoa();
  const { pedido } = (await f("POST", "/codigo", { email })).d;
  assert.deepEqual((await f("POST", "/entrar", { pedido, codigo })).d, { cadastro: true });
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, pedido })).status, 201);
  return f;
}
const PIZZA = ITENS[0];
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
  let { pedido } = (await f("POST", "/codigo", { email: "ana@x.com" })).d;
  const errado = codigo === "000000" ? "111111" : "000000";
  for (let i = 0; i < 5; i++) assert.equal((await f("POST", "/entrar", { pedido, codigo: errado })).status, 401);
  assert.equal((await f("POST", "/entrar", { pedido, codigo })).status, 401);
  ({ pedido } = (await f("POST", "/codigo", { email: "ana@x.com" })).d);
  mock.timers.setTime(SABADO + 601_000);
  assert.equal((await f("POST", "/entrar", { pedido, codigo })).status, 401);
});

test("cadastro só com o código confirmado, uma vez, e depois entra direto", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  const { pedido } = (await f("POST", "/codigo", { email: "Ana@X.com" })).d;
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, pedido })).status, 409);
  await f("POST", "/entrar", { pedido, codigo });
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, pedido, cep: "1" })).status, 400);
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, pedido })).status, 201);
  assert.equal((await f("POST", "/cadastro", { ...CADASTRO, pedido })).status, 409);
  const { d } = await f("GET", "/eu");
  assert.deepEqual([d.email, d.telefone, d.enderecos[0].cep], ["ana@x.com", "19912345678", "13450000"]);
  await f("POST", "/sair", {});
  assert.equal((await f("GET", "/eu")).d, null);
  const outro = (await f("POST", "/codigo", { email: "ana@x.com" })).d.pedido;
  assert.deepEqual((await f("POST", "/entrar", { pedido: outro, codigo })).d, { cadastro: false });
  assert.equal((await f("GET", "/eu")).d.nome, "Ana Lima");
});

test("e-mail que não sai vira aviso e não gasta o limite; o sétimo código é recusado", async () => {
  const loja = pizzaria(), f = loja.pessoa();
  emailCai = true;
  assert.equal((await f("POST", "/codigo", { email: "a@x.com" })).status, 503);
  assert.equal(loja.db.prepare("SELECT count(*) n FROM codigos").get()!.n, 0);
  emailCai = false;
  for (let i = 0; i < 6; i++) assert.equal((await f("POST", "/codigo", { email: "a@x.com" })).status, 200);
  assert.equal((await f("POST", "/codigo", { email: "a@x.com" })).status, 429);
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

test("cada item tem um id só dele", () => assert.equal(new Set(ITENS.map((i) => i.id)).size, ITENS.length));

test("uma rede IPv6 sozinha não esgota os códigos dos outros", async () => {
  const loja = pizzaria();
  const de = async (ip: string, i: number) => (await loja.pessoa(ip)("POST", "/codigo", { email: `p${i}@x.com` })).status;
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
