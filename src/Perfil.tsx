import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import { Link } from "react-router";
import { foto } from "../compartilhado/cardapio.ts";
import { WHATSAPP } from "../compartilhado/loja.ts";
import { formaDePagar, mensagem, type Pedido, reais, telefone } from "../compartilhado/pedido.ts";
import { api, type Endereco, type Eu, useAcao, zap } from "./api.ts";
import { useConta } from "./Site.tsx";
import { Campo, Erro, Foto, Topo, WhatsApp } from "./ui.tsx";

export const linhaDoEndereco = (e: Endereco) => [e.rua, e.numero, e.complemento].filter(Boolean).join(", ");
const campos = (e: FormEvent<HTMLFormElement>) => (e.preventDefault(), Object.fromEntries(new FormData(e.currentTarget)));

const CamposDaPessoa = ({ eu }: { eu?: Eu }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <Campo nome="Nome" name="nome" defaultValue={eu?.nome} autoFocus={!eu} required maxLength={80} autoComplete="name" />
    <Campo nome="Telefone com DDD" name="telefone" defaultValue={eu && telefone(eu.telefone)} required type="tel" maxLength={30} autoComplete="tel-national" placeholder="(19) 91234-5678" />
  </div>
);

/** Com o CEP completo, rua, bairro e cidade se preenchem. Se a consulta falhar, a pessoa digita. */
async function buscaCep({ target }: ChangeEvent<HTMLInputElement>) {
  const cep = target.value.replace(/\D/g, ""), form = target.form!;
  if (cep.length !== 8) return;
  const d = await fetch(`https://viacep.com.br/ws/${cep}/json/`, { signal: AbortSignal.timeout(6000) }).then((r) => r.json()).catch(() => null);
  if (!d || d.erro || target.value.replace(/\D/g, "") !== cep) return;
  const poe = (nome: string, valor: string) => valor && ((form.elements.namedItem(nome) as HTMLInputElement).value = valor);
  poe("rua", d.logradouro), poe("bairro", d.bairro), poe("cidade", d.localidade);
  (form.elements.namedItem("numero") as HTMLInputElement).focus();
}
const CamposDoEndereco = ({ e }: { e?: Endereco }) => (
  <div className="grid grid-cols-6 gap-4">
    <Campo className="col-span-3 sm:col-span-2" nome="CEP" name="cep" defaultValue={e?.cep} onChange={buscaCep} required inputMode="numeric" pattern="\d{5}-?\d{3}" title="São 8 números." maxLength={9} autoComplete="postal-code" placeholder="00000-000" />
    <Campo className="col-span-6 sm:col-span-4" nome="Rua" name="rua" defaultValue={e?.rua} required maxLength={120} autoComplete="address-line1" />
    <Campo className="col-span-2" nome="Número" name="numero" defaultValue={e?.numero} required maxLength={20} />
    <Campo className="col-span-4" nome="Complemento" name="complemento" defaultValue={e?.complemento} maxLength={80} placeholder="Opcional" autoComplete="address-line2" />
    <Campo className="col-span-6 sm:col-span-3" nome="Bairro" name="bairro" defaultValue={e?.bairro} required maxLength={80} autoComplete="address-level3" />
    <Campo className="col-span-6 sm:col-span-3" nome="Cidade" name="cidade" defaultValue={e?.cidade} required maxLength={80} autoComplete="address-level2" />
  </div>
);

/** Novo endereço, ou a edição de um. `aoSalvar` recebe o número dele depois que a conta foi relida. */
export function FormEndereco({ e, aoSalvar, aoVoltar }: { e?: Endereco; aoSalvar: (id: number) => void; aoVoltar?: () => void }) {
  const { recarregar } = useConta();
  const { ocupado, erro, executar } = useAcao();
  const salvar = (ev: FormEvent<HTMLFormElement>) => {
    const d = campos(ev);
    executar(async () => {
      const novo = await api<{ id: number }>(`/enderecos${e ? `/${e.id}` : ""}`, d, e ? "PUT" : "POST");
      await recarregar();
      aoSalvar(e?.id ?? novo.id);
    });
  };
  return (
    <form className="cartao grid gap-4" onSubmit={salvar}>
      <CamposDoEndereco e={e} />
      <Erro>{erro}</Erro>
      <div className="flex flex-wrap gap-3"><button type="submit" disabled={ocupado} className="botao min-h-12!">Salvar endereço</button>{aoVoltar && <button type="button" className="vazado" onClick={aoVoltar}>Voltar</button>}</div>
    </form>
  );
}

/** Três passos numa tela só: e-mail, código e, para quem é novo, o cadastro. */
export function Entrar({ titulo: Titulo = "h1", frase }: { titulo?: "h1" | "h2"; frase: string }) {
  const { recarregar, erroDaConta } = useConta();
  const { ocupado, erro, setErro, executar } = useAcao();
  const [passo, setPasso] = useState<"email" | "codigo" | "cadastro">("email");
  const [email, setEmail] = useState("");
  const [envio, setEnvio] = useState<{ pedido: string; codigo?: string }>({ pedido: "" });
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    const d = campos(e);
    executar(async () => {
      if (passo === "email") return setEnvio(await api("/codigo", { email })), setPasso("codigo");
      if (passo === "codigo" && (await api<{ cadastro: boolean }>("/entrar", { ...d, pedido: envio.pedido })).cadastro) return setPasso("cadastro");
      if (passo === "cadastro") await api("/cadastro", { ...d, pedido: envio.pedido });
      await recarregar();
    });
  };
  const volta = () => (setErro(""), setPasso("email"));
  return (
    <AnimatePresence mode="wait" initial={false}>
      <m.form key={passo} onSubmit={enviar} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }} className="grid w-full max-w-lg gap-5">
        {passo === "email" && (
          <>
            <div><Titulo className="text-[2.75rem]! leading-none!">Entre ou crie sua conta</Titulo><p className="mt-3">{frase}</p></div>
            <Campo nome="E-mail" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          </>
        )}
        {passo === "codigo" && (
          <>
            <div><Titulo className="text-[2.75rem]! leading-none!">Confira seu e-mail</Titulo><p className="mt-3">Mandamos um código para <strong className="wrap-anywhere">{email}</strong>. Olhe também no spam.</p></div>
            {import.meta.env.DEV && <p className="cartao">Neste computador o e-mail não é enviado. Código: <strong>{envio.codigo}</strong></p>}
            <Campo nome="Código de 6 números" name="codigo" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="São 6 números." maxLength={6} />
          </>
        )}
        {passo === "cadastro" && (
          <>
            <div><Titulo className="text-[2.75rem]! leading-none!">Falta só o cadastro</Titulo><p className="mt-3">É uma vez só. Usamos esses dados apenas para o seu pedido.</p></div>
            <CamposDaPessoa />
            <h3 className="mt-2">Endereço de entrega</h3>
            <CamposDoEndereco />
          </>
        )}
        <Erro>{erro || erroDaConta}</Erro>
        <button type="submit" disabled={ocupado} className="botao">{passo === "email" ? "Receber código" : passo === "codigo" ? "Entrar" : "Criar conta"}</button>
        {passo !== "email" && <button type="button" className="texto justify-self-center" onClick={volta}>{passo === "codigo" ? "Pedir outro código ou trocar o e-mail" : "Usar outro e-mail"}</button>}
      </m.form>
    </AnimatePresence>
  );
}

export function Perfil() {
  const { eu, erroDaConta, recarregar } = useConta();
  if (eu) return <Conta eu={eu} />;
  return (
    <section className="grid min-h-svh lg:grid-cols-2">
      <div className="max-lg:hidden"><Foto src={foto("1565299624946-b28f40a0ae38", 1100, 1300, 0.45)} loading="eager" /></div>
      <div className="grid content-center justify-items-center px-4 pt-24 pb-20 sm:px-8">
      {eu === null ? <Entrar frase="Informe seu e-mail e mandamos um código, sem senha para decorar. Seus endereços e pedidos ficam guardados aqui." /> : erroDaConta ? <div className="grid justify-items-start gap-4"><Erro>{erroDaConta}</Erro><button type="button" className="vazado" onClick={recarregar}>Tentar de novo</button></div> : <p role="status">Carregando…</p>}
      </div>
    </section>
  );
}

function Conta({ eu }: { eu: Eu }) {
  const { recarregar } = useConta();
  const { ocupado, erro, executar } = useAcao();
  const [edita, setEdita] = useState<"dados" | "novo" | number | null>(null);
  const [pedidos, setPedidos] = useState<Pedido[]>();
  const [erroPedidos, setErroPedidos] = useState("");
  useEffect(() => void api<Pedido[]>("/pedidos").then(setPedidos, (e) => setErroPedidos(e.message)), []);
  const fecha = () => setEdita(null);
  return (
    <>
      <Topo titulo={`Olá, ${eu.nome.split(" ")[0]}`} />
      <div className="mx-auto grid max-w-6xl px-4 pt-10 pb-36 md:px-8 md:pt-14 items-start gap-x-16 gap-y-14 lg:grid-cols-[1fr_26rem]">
        <section aria-labelledby="t-pedidos">
          <h2 id="t-pedidos" className="text-3xl!">Seus pedidos</h2>
          <div className="mt-5 grid gap-4">
            <Erro>{erroPedidos}</Erro>
            {!pedidos && !erroPedidos && <p role="status">Carregando…</p>}
            {pedidos?.length === 0 && <div className="grid justify-items-start gap-5"><p>Quando você fizer o primeiro pedido, ele aparece aqui.</p><Link to="/cardapio" className="botao">Ver cardápio</Link></div>}
            {pedidos?.map((p) => <Comanda key={p.numero} p={p} />)}
          </div>
        </section>
        <div className="grid gap-12">
          <section aria-labelledby="t-enderecos">
            <h2 id="t-enderecos" className="text-3xl!">Endereços</h2>
            <ul className="mt-5 grid gap-3">
              {eu.enderecos.map((e) => (
                <li key={e.id}>
                  {edita === e.id ? <FormEndereco e={e} aoSalvar={fecha} aoVoltar={fecha} /> : (
                    <div className="cartao">
                      <p className="font-semibold">{linhaDoEndereco(e)}</p>
                      <p className="text-base text-cinza">{e.bairro}, {e.cidade}</p>
                      <div className="mt-1 flex gap-5">
                        <button type="button" className="texto" aria-label={`Editar ${linhaDoEndereco(e)}`} onClick={() => setEdita(e.id)}>Editar</button>
                        <button type="button" className="texto" aria-label={`Apagar ${linhaDoEndereco(e)}`} disabled={ocupado} onClick={() => executar(async () => (await api(`/enderecos/${e.id}`, undefined, "DELETE"), await recarregar()))}>Apagar</button>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
            <div className="mt-3">{edita === "novo" ? <FormEndereco aoSalvar={fecha} aoVoltar={fecha} /> : <button type="button" className="vazado w-full" onClick={() => setEdita("novo")}>Adicionar endereço</button>}</div>
          </section>
          <section aria-labelledby="t-dados">
            <h2 id="t-dados" className="text-3xl!">Seus dados</h2>
            {edita === "dados" ? (
              <form className="cartao mt-5 grid gap-4" onSubmit={(e) => { const d = campos(e); executar(async () => (await api("/eu", d, "PUT"), await recarregar(), fecha())); }}>
                <CamposDaPessoa eu={eu} />
                <div className="flex gap-3"><button type="submit" disabled={ocupado} className="botao min-h-12!">Salvar</button><button type="button" className="vazado" onClick={fecha}>Voltar</button></div>
              </form>
            ) : (
              <div className="cartao mt-5"><p className="font-semibold">{eu.nome}</p><p className="tabular-nums">{telefone(eu.telefone)}</p><p className="wrap-anywhere text-cinza">{eu.email}</p><button type="button" className="texto mt-1" onClick={() => setEdita("dados")}>Editar</button></div>
            )}
            <div className="mt-3 grid gap-3"><Erro>{erro}</Erro><button type="button" className="vazado" disabled={ocupado} onClick={() => executar(async () => (await api("/sair", {}), await recarregar()))}>Sair da conta</button></div>
          </section>
        </div>
      </div>
    </>
  );
}

const quando = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const Comanda = ({ p }: { p: Pedido }) => (
  <article aria-label={`Pedido ${p.numero}`} className="cartao">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-linha pb-3"><h3>Pedido nº {p.numero}</h3><p className="text-base text-cinza">{quando(p.criado_em)}</p></div>
    <ul className="mt-3 grid gap-1.5">{p.itens.map((i, n) => <li key={n} className="flex justify-between gap-4"><span>{i.qtd}x {i.nome}{i.obs && <span className="block text-base text-cinza wrap-anywhere">{i.obs}</span>}</span><span className="tabular-nums">{reais(i.preco * i.qtd)}</span></li>)}</ul>
    <p className="mt-3 flex justify-between gap-4 border-t border-linha pt-3 text-lg font-semibold"><span>Total{p.tipo === "entrega" && <span className="text-base font-normal text-cinza"> + entrega</span>}</span><span className="tabular-nums">{reais(p.total)}</span></p>
    <p className="mt-1 text-base text-cinza">{p.endereco || "Retirada no local"}. {formaDePagar(p)}.</p>
    <a href={zap(WHATSAPP, mensagem(p))} target="_blank" rel="noreferrer" className="texto mt-2 gap-2 text-confirma"><WhatsApp />Abrir no WhatsApp</a>
  </article>
);
