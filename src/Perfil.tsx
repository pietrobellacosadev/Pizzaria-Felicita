import { Dialog, SegmentedControl } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ChangeEvent, type FormEvent, useEffect, useState, useLayoutEffect, useRef } from "react";
import { Link } from "react-router";
import { foto } from "../compartilhado/cardapio.ts";
import { WHATSAPP } from "../compartilhado/loja.ts";
import { formaDePagar, mensagem, type Pedido, reais, telefone } from "../compartilhado/pedido.ts";
import { api, type Endereco, type Eu, useAcao, zap } from "./api.ts";
import { useConta } from "./Site.tsx";
import { Campo, Erro, Falha, Foto, Topo, WhatsApp } from "./ui.tsx";

export const linhaDoEndereco = (e: Endereco) => [e.rua, e.numero, e.complemento].filter(Boolean).join(", ");
const campos = (e: FormEvent<HTMLFormElement>) => (e.preventDefault(), Object.fromEntries(new FormData(e.currentTarget)));

const CamposDaPessoa = ({ eu }: { eu: { nome?: string; telefone?: string } }) => (
  <div className="grid gap-4 sm:grid-cols-2">
    <Campo nome="Nome" name="nome" defaultValue={eu.nome} required maxLength={80} autoComplete="name" />
    <Campo nome="Telefone com DDD" name="telefone" defaultValue={eu.telefone && telefone(eu.telefone)} required type="tel" pattern="(\D*\d){10,13}\D*" title="Coloque o DDD e o número." maxLength={30} autoComplete="tel-national" placeholder="(19) 91234-5678" />
  </div>
);

const comTraco = (cep = "") => cep.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");
const consulta = (url: string) => fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : Promise.reject()));
/** `null` é CEP que não existe. A BrasilAPI só entra se o ViaCEP não responder, porque ela inventa rua para CEP inexistente. */
const buscaCep = (cep: string): Promise<{ rua: string; bairro: string; cidade: string } | null> =>
  consulta(`https://viacep.com.br/ws/${cep}/json/`).then(
    (d) => (d.erro ? null : { rua: d.logradouro, bairro: d.bairro, cidade: d.localidade }),
    () => consulta(`https://brasilapi.com.br/api/cep/v1/${cep}`).then((d) => ({ rua: d.street ?? "", bairro: d.neighborhood ?? "", cidade: d.city })),
  );

/** Com o CEP completo, rua, bairro e cidade se preenchem. Se não der, a pessoa digita. */
function CamposDoEndereco({ e }: { e?: Partial<Endereco> }) {
  const [aviso, setAviso] = useState("");
  const aoDigitar = async ({ target }: ChangeEvent<HTMLInputElement>) => {
    // No meio do número o cursor pularia para o fim.
    if (target.selectionStart === target.value.length) target.value = comTraco(target.value);
    const cep = target.value.replace(/\D/g, ""), campo = (nome: string) => target.form!.elements.namedItem(nome) as HTMLInputElement;
    if (cep.length !== 8) return setAviso("");
    setAviso("Buscando o endereço…");
    const achado = await buscaCep(cep).catch(() => undefined);
    if (!target.isConnected || target.value.replace(/\D/g, "") !== cep) return; // já mudou enquanto buscava
    setAviso(achado ? "" : achado === null ? "CEP não encontrado. Confira os números." : "A busca não respondeu. Preencha abaixo.");
    if (!achado) return;
    for (const [nome, valor] of Object.entries(achado)) campo(nome).value = valor; // CEP de cidade inteira vem sem rua: a antiga não pode ficar
    if (document.activeElement === target) ["rua", "bairro", "numero"].map(campo).find((c) => !c.value || c.name === "numero")!.focus();
  };
  return (
  <div className="grid grid-cols-6 gap-4">
    <div className="col-span-6 grid grid-cols-2 items-end gap-x-4 sm:col-span-2 sm:grid-cols-1 sm:content-start">
      <Campo nome="CEP" name="cep" defaultValue={comTraco(e?.cep)} onChange={aoDigitar} required inputMode="numeric" pattern="\d{5}-?\d{3}" title="São 8 números." autoComplete="postal-code" placeholder="00000-000" />
      <p role="status" className="self-center text-base leading-tight text-cinza max-sm:pt-8 sm:not-empty:mt-1.5">{aviso}</p>
    </div>
    <Campo className="col-span-6 sm:col-span-4" nome="Rua" name="rua" defaultValue={e?.rua} required maxLength={120} autoComplete="address-line1" />
    <Campo className="col-span-2" nome="Número" name="numero" defaultValue={e?.numero} required maxLength={20} />
    <Campo className="col-span-4" nome="Complemento" name="complemento" defaultValue={e?.complemento} maxLength={80} placeholder="Opcional" autoComplete="address-line2" />
    <Campo className="col-span-6 sm:col-span-3" nome="Bairro" name="bairro" defaultValue={e?.bairro} required maxLength={80} autoComplete="address-level3" />
    <Campo className="col-span-6 sm:col-span-3" nome="Cidade" name="cidade" defaultValue={e?.cidade} required maxLength={80} autoComplete="address-level2" />
  </div>
  );
}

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

/** O acesso em andamento fica nesta aba por 10 minutos, o prazo do código: sair para ler o e-mail não pode custar outro. */
const ACESSO = "felicita:acesso";
type Passo = "dados" | "codigo" | "cadastro";
type Acesso = { modo: string; passo: Passo; dados: Record<string, string>; envio: { pedido: string; codigo?: string }; ate: number };
function acessoAberto(): Acesso | null {
  try {
    const a = JSON.parse(sessionStorage.getItem(ACESSO)!) as Acesso | null;
    return a && a.ate > Date.now() ? a : null;
  } catch {
    return null;
  }
}

/** Entrar pede só o e-mail. Criar conta pede tudo antes. Nos dois, um código confirma que o e-mail é da pessoa. */
export function Entrar({ titulo: Titulo = "h1", frase }: { titulo?: "h1" | "h2"; frase: string }) {
  const { recarregar, erroDaConta } = useConta();
  const { ocupado, erro, setErro, executar } = useAcao();
  const [antes] = useState(acessoAberto);
  const [modo, setModo] = useState(antes?.modo ?? "entrar");
  const [passo, setPasso] = useState<Passo>(antes?.passo ?? "dados");
  const [dados, setDados] = useState(antes?.dados ?? {}); // o que já foi digitado, para não pedir duas vezes
  const [envio, setEnvio] = useState<Acesso["envio"]>(antes?.envio ?? { pedido: "" });
  const [ate, setAte] = useState(antes?.ate ?? 0);
  useEffect(() => {
    try {
      if (passo === "dados") sessionStorage.removeItem(ACESSO);
      else sessionStorage.setItem(ACESSO, JSON.stringify({ modo, passo, dados, envio, ate } satisfies Acesso));
    } catch {} // sem espaço ou em aba anônima, vale só enquanto a tela estiver aberta
  }, [modo, passo, dados, envio, ate]);
  // A sessão pode ter aberto numa tentativa cuja resposta se perdeu: relê a conta antes de mostrar a recusa.
  const confere = async (e: unknown): Promise<never> => { await recarregar(); throw e; };
  const cria = modo === "criar";
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    const d = { ...dados, ...(campos(e) as Record<string, string>) };
    setDados(d);
    executar(async () => {
      if (passo === "dados") return setEnvio(await api("/codigo", { email: d.email })), setAte(Date.now() + 600_000), setPasso("codigo");
      const { pedido } = envio;
      if (passo === "cadastro") await api("/cadastro", { ...d, pedido }).catch(confere);
      else if ((await api<{ cadastro: boolean }>("/entrar", { codigo: d.codigo, pedido }).catch(confere)).cadastro) {
        // Quem pediu para entrar ainda não tem conta; quem está criando só volta aqui se algum dado for recusado, porque o código já foi gasto.
        if (!cria) return setPasso("cadastro");
        await api("/cadastro", { ...d, pedido }).catch((e) => (setPasso("cadastro"), confere(e)));
      }
      // Já tinha conta e preencheu tudo de novo: vale o que acabou de digitar. O código já foi gasto, então um dado recusado avisa, mas não barra a entrada.
      else if (cria) try {
        const { enderecos } = await api<Eu>("/eu");
        if (!enderecos.some((x) => x.cep === d.cep.replace(/\D/g, "") && x.numero === d.numero.trim() && x.complemento === d.complemento.trim())) await api("/enderecos", d);
        await api("/eu", d, "PUT");
      } catch (e) {
        alert(`Você já tinha conta e entrou, mas os dados novos não foram guardados. ${(e as Error).message}`);
      }
      mostra();
      await recarregar();
      sessionStorage.removeItem(ACESSO);
    });
  };
  // Um formulário comprido dá lugar a outro curto: sem isto a tela ficaria parada no rodapé.
  const caixa = useRef<HTMLDivElement>(null);
  const mostra = () => caixa.current!.getBoundingClientRect().top < 0 && caixa.current!.scrollIntoView();
  useLayoutEffect(() => void mostra(), [passo]);
  const troca = (v: string) => {
    setDados({ ...dados, ...(Object.fromEntries(new FormData(caixa.current!.querySelector("form")!)) as Record<string, string>) });
    setErro("");
    setModo(v);
  };
  const volta = () => (setErro(""), setPasso("dados"));
  const titulo = passo === "codigo" ? "Confira seu e-mail" : passo === "cadastro" ? "Falta só o cadastro" : cria ? "Crie sua conta" : "Entre na sua conta";
  const ficha = <><CamposDaPessoa eu={dados} /><h3 className="mt-2">Endereço de entrega</h3><CamposDoEndereco e={dados} /><p className="text-base text-cinza">Guardamos nome, telefone, e-mail, endereços e pedidos só para atender você. O código é enviado pelo Resend, e o CEP é consultado no ViaCEP ou na BrasilAPI. Dá para apagar tudo no seu perfil.</p></>;
  return (
    <div ref={caixa} className="@container grid w-full max-w-lg scroll-mt-24 gap-6">
      {passo === "dados" && <SegmentedControl aria-label="Entrar ou criar conta" className="escolha" value={modo} onValueChange={troca} items={[{ value: "entrar", label: "Entrar" }, { value: "criar", label: "Criar conta" }]} />}
      <AnimatePresence mode="wait" initial={false}>
        <m.form key={passo + modo} onSubmit={enviar} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -40 }} transition={{ duration: 0.25 }} className="grid gap-5">
          <div>
            <Titulo className="text-[2.75rem]! leading-none!">{titulo}</Titulo>
            <p className="mt-3">{passo === "codigo" ? <>Mandamos um código para <strong className="wrap-anywhere">{dados.email}</strong>. Olhe também no spam.</>
              : passo === "cadastro" ? <>Ainda não há conta com <strong className="wrap-anywhere">{dados.email}</strong>. Complete os dados para criar.</>
              : cria ? "É uma vez só, sem senha para decorar." : frase}</p>
          </div>
          {passo === "dados" && <Campo nome="E-mail" name="email" type="email" required autoComplete="email" maxLength={200} defaultValue={dados.email} />}
          {passo === "codigo" && (
            <>
              {import.meta.env.DEV && <p className="cartao">Neste computador o e-mail não é enviado. Código: <strong>{envio.codigo}</strong></p>}
              <Campo nome="Código de 6 números" name="codigo" required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="São 6 números." maxLength={6} />
            </>
          )}
          {(passo === "cadastro" || (passo === "dados" && cria)) && ficha}
          <Erro>{erro || erroDaConta}</Erro>
          <button type="submit" disabled={ocupado} className="botao">{passo === "cadastro" || (passo === "codigo" && cria) ? "Criar conta" : passo === "codigo" ? "Entrar" : cria ? "Continuar" : "Receber código"}</button>
          {passo !== "dados" && <button type="button" className="texto justify-self-center" onClick={volta}>{passo === "codigo" ? "Pedir outro código ou trocar o e-mail" : "Usar outro e-mail"}</button>}
        </m.form>
      </AnimatePresence>
    </div>
  );
}

export function Perfil() {
  const { eu, erroDaConta, recarregar } = useConta();
  if (eu) return <Conta eu={eu} />;
  return (
    <section className="grid min-h-svh lg:grid-cols-2">
      <div className="max-lg:hidden"><Foto src={foto("1565299624946-b28f40a0ae38", 1100, 1300, 0.45)} loading="eager" /></div>
      <div className="grid content-center justify-items-center px-4 pt-24 pb-20 sm:px-8">
      {eu === null ? <Entrar frase="Mandamos um código para o seu e-mail, sem senha para decorar." /> : erroDaConta ? <Falha erro={erroDaConta} tentar={recarregar} /> : <p role="status">Carregando…</p>}
      </div>
    </section>
  );
}

function Conta({ eu }: { eu: Eu }) {
  const { recarregar } = useConta();
  const { ocupado, erro, executar } = useAcao();
  const [edita, setEdita] = useState<"dados" | "novo" | number | null>(null);
  const [apaga, setApaga] = useState(false);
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
            <div className="mt-3 grid gap-3"><Erro>{erro}</Erro><button type="button" className="vazado" disabled={ocupado} onClick={() => executar(async () => (await api("/sair", {}), await recarregar()))}>Sair da conta</button><button type="button" className="texto justify-self-center" onClick={() => setApaga(true)}>Apagar minha conta</button></div>
            <Dialog className="ajuda" open={apaga} onOpenChange={setApaga} title="Apagar sua conta?" description="Seus dados, endereços e o histórico de pedidos somem do site. Não dá para desfazer." actions={
              <>
                <button type="button" className="vazado flex-1 text-base!" onClick={() => setApaga(false)}>Voltar</button>
                <button type="button" className="botao min-h-12! flex-1 text-base!" onClick={() => (setApaga(false), executar(async () => (await api("/eu", undefined, "DELETE"), await recarregar())))}>Apagar</button>
              </>
            } />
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
