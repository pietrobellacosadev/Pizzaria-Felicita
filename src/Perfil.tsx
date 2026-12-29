import { Dialog, SegmentedControl } from "glisse";
import { AnimatePresence, useIsPresent } from "motion/react";
import * as m from "motion/react-m";
import { type ChangeEvent, type FormEvent, type ReactNode, type Ref, useEffect, useId, useState, useLayoutEffect, useRef } from "react";
import { Link, useLocation, useSearchParams } from "react-router";
import { etapa, formaDePagar, hora, type Pedido, reais, recado, telefone } from "../compartilhado/pedido.ts";
import { embaralha } from "../compartilhado/senha.ts";
import { ACESSO, api, type Endereco, type Eu, useAcao } from "./api.ts";
import { useConta } from "./Site.tsx";
import { Campo, CHEGA, Enviar, Erro, Estica, Falha, FotoDaCapa, MOLA, rolagem, Surge, Topo } from "./ui.tsx";

export const linhaDoEndereco = (e: Endereco) => [e.rua, e.numero, e.complemento].filter(Boolean).join(", ");
const campos = (e: FormEvent<HTMLFormElement>) => (e.preventDefault(), Object.fromEntries(new FormData(e.currentTarget)));

const CamposDaPessoa = ({ eu, autoFocus }: { eu: { nome?: string; telefone?: string }; autoFocus?: boolean }) => (
  <div className="grid gap-4">
    <Campo autoFocus={autoFocus} nome="Nome" name="nome" defaultValue={eu.nome} required maxLength={80} autoComplete="name" />
    <Campo nome="Telefone com DDD" name="telefone" defaultValue={eu.telefone && telefone(eu.telefone)} required type="tel" pattern="\D*((5\D*5|0)\D*)?(\d\D*){10,11}" title="Coloque o DDD e o número." maxLength={30} autoComplete="tel-national" placeholder="(19) 91234-5678" />
  </div>
);

/** O botão mostra o que foi digitado, no lugar de pedir a senha duas vezes. */
function CampoDaSenha({ nome, nova, ...resto }: { nome: string; nova?: boolean; name: string; defaultValue?: string; autoFocus?: boolean }) {
  const [aberta, setAberta] = useState(false);
  const id = useId();
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-base font-medium">{nome}</label>
      <div className="relative">
        <input id={id} type={aberta ? "text" : "password"} className="campo pr-24" required pattern={nova ? ".{8,}" : undefined} title={nova ? "Use pelo menos 8 caracteres." : undefined} maxLength={200} autoComplete={nova ? "new-password" : "current-password"} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-describedby={nova ? `${id}-dica` : undefined} {...resto} />
        <button type="button" aria-pressed={aberta} aria-label="Mostrar a senha" aria-controls={id} onClick={() => setAberta(!aberta)} className="absolute inset-y-0 right-0 rounded-xl px-3.5 text-base font-semibold text-acento">{aberta ? "Ocultar" : "Mostrar"}</button>
      </div>
      {nova && <p id={`${id}-dica`} className="text-base text-cinza">Pelo menos 8 caracteres.</p>}
    </div>
  );
}

const comTraco = (cep = "") => cep.replace(/\D/g, "").slice(0, 8).replace(/^(\d{5})(\d)/, "$1-$2");
const consulta = (url: string) => fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) => (r.ok ? r.json() : Promise.reject()));
/** `null` é CEP que não existe. A BrasilAPI só entra se o ViaCEP não responder, porque ela inventa rua para CEP inexistente. */
const buscaCep = (cep: string): Promise<{ rua: string; bairro: string; cidade: string } | null> =>
  consulta(`https://viacep.com.br/ws/${cep}/json/`).then(
    (d) => (d.erro ? null : { rua: d.logradouro, bairro: d.bairro, cidade: d.localidade }),
    () => consulta(`https://brasilapi.com.br/api/cep/v1/${cep}`).then((d) => ({ rua: d.street ?? "", bairro: d.neighborhood ?? "", cidade: d.city })),
  );

/** Com o CEP completo, rua, bairro e cidade se preenchem. Se não der, a pessoa digita. */
function CamposDoEndereco({ e, autoFocus }: { e?: Partial<Endereco>; autoFocus?: boolean }) {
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
  <div className="@container"><div className="grid grid-cols-6 gap-4">
    <div className="col-span-6 grid grid-cols-2 items-end gap-x-2 @lg:col-span-2 @lg:grid-cols-1 @lg:content-start">
      <Campo autoFocus={autoFocus} nome="CEP" name="cep" defaultValue={comTraco(e?.cep)} onChange={aoDigitar} required inputMode="numeric" pattern="\d{5}-?\d{3}" title="São 8 números." autoComplete="postal-code" placeholder="00000-000" />
      <p role="status" className="self-center text-base leading-tight text-cinza @max-lg:pt-8 @lg:not-empty:mt-1.5">{aviso}</p>
    </div>
    <Campo className="col-span-6 @lg:col-span-4" nome="Rua" name="rua" defaultValue={e?.rua} required maxLength={120} autoComplete="address-line1" />
    <Campo className="col-span-6 @min-[14rem]:col-span-2" nome="Número" name="numero" defaultValue={e?.numero} required maxLength={20} />
    <Campo className="col-span-6 @min-[14rem]:col-span-4" nome="Complemento" name="complemento" defaultValue={e?.complemento} maxLength={80} placeholder="Opcional" autoComplete="address-line2" />
    <Campo className="col-span-6 @xs:col-span-3" nome="Bairro" name="bairro" defaultValue={e?.bairro} required maxLength={80} autoComplete="address-level3" />
    <Campo className="col-span-6 @xs:col-span-3" nome="Cidade" name="cidade" defaultValue={e?.cidade} required maxLength={80} autoComplete="address-level2" />
  </div></div>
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
      <div className="flex flex-wrap gap-3"><Enviar ocupado={ocupado} className="min-h-12!">Salvar endereço</Enviar>{aoVoltar && <button type="button" className="vazado" onClick={aoVoltar}>Voltar</button>}</div>
    </form>
  );
}

/** O acesso em andamento fica nesta aba por um tempo: sair para ler o e-mail não pode custar outro código nem o que já foi digitado. */
type Passo = "dados" | "endereco" | "codigo" | "pessoa";
type Acesso = { modo: string; passo: Passo; dados: Record<string, string>; envio: { pedido: string; codigo?: string }; ate: number };
function acessoAberto(): Acesso | null {
  try {
    const a = JSON.parse(sessionStorage.getItem(ACESSO)!) as Acesso | null;
    return a && a.ate > Date.now() ? a : null;
  } catch {
    return null;
  }
}

/** Um campo só, invisível por cima de seis casas: assim colar e o preenchimento do celular funcionam. Completo, envia sozinho. O cursor nunca fica no meio, porque as casas não mostram onde ele está. */
function CampoDoCodigo({ erro, ocupado }: { erro: string; ocupado: boolean }) {
  const [codigo, setCodigo] = useState("");
  const campo = useRef<HTMLInputElement>(null);
  useEffect(() => void (erro && campo.current!.select()), [erro]); // o próximo número digitado já substitui o código recusado
  const aoDigitar = ({ target }: ChangeEvent<HTMLInputElement>) => {
    target.value = target.value.replace(/\D/g, "").slice(0, 6);
    setCodigo(target.value);
    if (target.value.length === 6 && target.value !== codigo) target.form!.requestSubmit();
  };
  return (
    <label className="group grid gap-2">
      <span className="text-base font-medium">Código de 6 números</span>
      <span className={`relative grid grid-cols-6 gap-2 sm:gap-2.5 ${erro ? "treme" : ""}`}>
        {Array.from({ length: 6 }, (_, i) => <span key={i} aria-hidden className={`casa ${erro ? "border-acento" : ""} ${i === Math.min(codigo.length, 5) ? "group-focus-within:border-acento group-focus-within:ring-2 group-focus-within:ring-acento/30" : ""}`}>{codigo[i] && <span className="digito">{codigo[i]}</span>}</span>)}
        <input ref={campo} className="absolute inset-0 size-full cursor-text text-base opacity-0" name="codigo" value={codigo} onChange={aoDigitar} onSelect={({ currentTarget: c }) => c.selectionStart === c.selectionEnd && c.setSelectionRange(codigo.length === 6 ? 0 : 6, 6)} readOnly={ocupado} required autoFocus inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" title="São 6 números." />
      </span>
    </label>
  );
}

/** Uma etapa sai para um lado e a outra entra pelo outro. A que está saindo fica desligada: seus campos não entram no envio. */
const LADO = 44;
const Etapa = ({ ref, rumo, children }: { ref?: Ref<HTMLFieldSetElement>; rumo: number; children: ReactNode }) => (
  <m.fieldset ref={ref} disabled={!useIsPresent()} custom={rumo} variants={{ vem: (r: number) => ({ opacity: 0, x: r * LADO }), fica: { opacity: 1, x: 0 }, vai: (r: number) => ({ opacity: 0, x: -r * LADO }) }} initial="vem" animate="fica" exit="vai" transition={{ ...MOLA, opacity: { duration: 0.22 } }} className="grid w-full min-w-0 grid-cols-1 gap-5">{children}</m.fieldset>
);

const LogoGoogle = () => (
  <svg viewBox="0 0 48 48" aria-hidden className="size-5 shrink-0">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
  </svg>
);
/** O navegador de dentro destes aplicativos é recusado pelo Google. */
const DENTRO_DE_APP = /Instagram|FBAN|FBAV/.test(navigator.userAgent);
/** Serve para entrar e para criar conta. O Google devolve a pessoa a esta mesma tela. */
function Google({ guarda }: { guarda: () => void }) {
  const { pathname } = useLocation();
  const [indo, setIndo] = useState(false);
  return DENTRO_DE_APP ? <p className="rounded-xl bg-areia px-4 py-3 text-center text-base">Para entrar com o Google, abra esta página no navegador do celular.</p>
    : <a href={`/api/google?volta=${pathname}`} aria-busy={indo} onClick={(e) => (guarda(), setIndo(!(e.ctrlKey || e.metaKey || e.shiftKey)))} className="google"><span className="rotulo flex items-center gap-2.5"><LogoGoogle />Continuar com o Google</span>{indo && <span aria-hidden className="giro" />}</a>;
}

/** Com o Google, ou com e-mail e senha. O código só confirma que o e-mail é da pessoa, ao criar a conta e ao trocar a senha esquecida. Criar conta pede os dados em etapas curtas. */
export function Entrar({ titulo: Titulo = "h1", frase }: { titulo?: "h1" | "h2"; frase: string }) {
  const { novo, recarregar, erroDaConta } = useConta();
  const [busca, setBusca] = useSearchParams();
  const { ocupado, erro, setErro, executar } = useAcao();
  const [antes] = useState(acessoAberto);
  const [modo, setModo] = useState(antes?.modo ?? "entrar");
  const [passoEscolhido, setPasso] = useState<Passo>(antes?.passo ?? "dados");
  const [senha, setSenha] = useState(""); // nunca vai para o sessionStorage: se a página recarregar, é digitada de novo
  // Com o e-mail confirmado só falta o cadastro; sem ele, não há como estar nas etapas que vêm depois.
  const passo: Passo = novo ? (passoEscolhido === "endereco" ? "endereco" : "pessoa") : passoEscolhido === "pessoa" || (passoEscolhido === "endereco" && !(modo === "criar" && senha)) ? "dados" : passoEscolhido;
  const [dados, setDados] = useState(antes?.dados ?? {}); // o que já foi digitado, para não pedir duas vezes
  const [envio, setEnvio] = useState<Acesso["envio"]>(antes?.envio ?? { pedido: "" });
  const [ate, setAte] = useState(antes?.ate ?? 0);
  const [aviso, setAviso] = useState("");
  const [rumo, setRumo] = useState(1); // 1 avança, -1 volta
  useEffect(() => {
    try {
      if (passo === "dados") sessionStorage.removeItem(ACESSO);
      else sessionStorage.setItem(ACESSO, JSON.stringify({ modo, passo, dados, envio, ate } satisfies Acesso));
    } catch {} // sem espaço ou em aba anônima, vale só enquanto a tela estiver aberta
  }, [modo, passo, dados, envio, ate]);
  // A sessão pode ter aberto numa tentativa cuja resposta se perdeu: relê a conta antes de mostrar a recusa.
  const confere = async (e: unknown): Promise<never> => { await recarregar(); throw e; };
  const cria = modo === "criar", esqueceu = modo === "esqueci", { pedido } = envio;
  const manda = async (email: string, s = senha) => (setEnvio(await api("/codigo", { email, senha: await embaralha(email, s) })), setAte(Date.now() + 600_000), setPasso("codigo"));
  const enviar = (e: FormEvent<HTMLFormElement>) => {
    const { senha: s = senha, ...digitados } = campos(e) as Record<string, string>, d: Record<string, string> = { ...dados, ...digitados };
    setDados(d);
    setSenha(s);
    setAviso("");
    setRumo(1);
    if (busca.has("google")) setBusca({}, { replace: true }); // o aviso já foi lido
    executar(async () => {
      if (passo === "pessoa" || (passo === "dados" && cria)) return setAte(Date.now() + 3_600_000), setPasso("endereco");
      if ((passo === "dados" && esqueceu) || (passo === "endereco" && !novo)) return manda(d.email, s);
      if (passo === "dados") await api("/entrar/senha", { email: d.email, senha: await embaralha(d.email, s) });
      else if (passo === "endereco") await api("/cadastro", d).catch(confere);
      else {
        // Se a resposta do código certo se perdeu, a segunda tentativa é recusada, mas o cadastro já está aberto.
        const r = await api<{ cadastro: boolean }>("/entrar", { codigo: d.codigo, pedido }).catch(async (e) => { if (!(await recarregar())) throw e; });
        if (!r) return;
        // Quem pediu para entrar ainda não tem conta; quem está criando só volta se algum dado for recusado.
        if (r.cadastro && !cria) return void (await recarregar());
        if (r.cadastro) await api("/cadastro", d).catch(confere);
        // Já tinha conta e preencheu tudo de novo: vale o que acabou de digitar. O código já foi gasto, então um dado recusado avisa, mas não barra a entrada.
        else if (cria) try {
          const { enderecos } = await api<Eu>("/eu");
          if (!enderecos.some((x) => x.cep === d.cep.replace(/\D/g, "") && x.numero === d.numero.trim() && x.complemento === d.complemento.trim())) await api("/enderecos", d);
          await api("/eu", d, "PUT");
        } catch (e) {
          alert(`Você já tinha conta e entrou, mas os dados novos não foram guardados. ${(e as Error).message}`);
        }
      }
      mostra("instant");
      await recarregar();
    });
  };
  // Um formulário comprido dá lugar a outro curto: sem isto a tela ficaria parada no rodapé.
  const caixa = useRef<HTMLDivElement>(null);
  const mostra = (behavior: ScrollBehavior) => caixa.current && caixa.current.getBoundingClientRect().top < 0 && caixa.current.scrollIntoView({ behavior });
  useLayoutEffect(() => void mostra(rolagem()), [passo, modo]);
  const digitado = () => {
    const { senha: _, ...d } = Object.fromEntries(new FormData(caixa.current!.querySelector("form")!)) as Record<string, string>;
    return { ...dados, ...d };
  };
  /** Ir ao Google sai do site: na volta, o que já foi digitado continua no lugar. */
  const guarda = () => {
    try {
      sessionStorage.setItem(ACESSO, JSON.stringify({ modo: "entrar", passo: "dados", dados: digitado(), envio: { pedido: "" }, ate: Date.now() + 3_600_000 } satisfies Acesso));
    } catch {}
  };
  /** Muda de tela sem perder o que está digitado nesta. */
  const vai = (para: Passo, outroModo = modo) => {
    setDados(digitado());
    setErro("");
    setAviso("");
    setRumo(passo === "dados" && outroModo !== "entrar" ? 1 : -1);
    if (outroModo !== modo) setSenha(""); // a de entrar e a nova são campos diferentes
    setModo(outroModo);
    setPasso(para);
    if (para === "dados") setEnvio({ pedido: "" });
  };
  const etapas: Passo[] = novo ? ["pessoa", "endereco"] : cria ? ["dados", "endereco", "codigo"] : [];
  const etapa = etapas.indexOf(passo) + 1;
  const email = <strong className="block font-semibold wrap-anywhere text-tinta">{novo?.email ?? dados.email}</strong>;
  const [titulo, texto, botao] = {
    dados: cria ? ["Crie sua conta", "É uma vez só. Depois é só entrar.", "Continuar"] : esqueceu ? ["Crie uma senha nova", "Serve também para quem ainda não tem uma. Mandamos um código para confirmar que o e-mail é seu.", "Receber código"] : ["Entre na sua conta", frase, "Entrar"],
    pessoa: ["Falta pouco", <>Ainda não há conta com {email} Complete seus dados para criar.</>, "Continuar"],
    endereco: ["Onde entregamos?", "Digite o CEP, e a rua aparece sozinha.", novo ? "Criar conta" : "Continuar"],
    codigo: ["Confira seu e-mail", <>Mandamos um código para {email} Olhe também no spam.</>, cria ? "Criar conta" : "Salvar e entrar"],
  }[passo];
  return (
    <div ref={caixa} className="w-full max-w-md scroll-mt-24 rounded-3xl border border-linha bg-cartao p-5 text-tinta min-[400px]:p-6 sm:p-9">
      <div className="@container">
        <Surge se={passo === "dados" && !esqueceu}><div className="pb-7"><SegmentedControl aria-label="Entrar ou criar conta" className="escolha" inert={ocupado} value={modo} onValueChange={(v) => vai("dados", v)} items={[{ value: "entrar", label: "Entrar" }, { value: "criar", label: "Criar conta" }]} /></div></Surge>
        <Surge se={etapa}>
          <div className="pb-4 text-center">
            <p className="text-base text-cinza">Etapa {etapa || 1} de {etapas.length || 3}</p>
            <div aria-hidden className="mx-auto mt-2 flex max-w-40 gap-1.5">{etapas.map((x, i) => <span key={x} className="h-1 flex-1 overflow-hidden rounded-full bg-tinta/15"><span className={`block h-full origin-left rounded-full bg-acento transition-transform duration-500 ease-out motion-reduce:transition-none ${i < etapa ? "" : "scale-x-0"}`} /></span>)}</div>
          </div>
        </Surge>
        <form onSubmit={enviar}>
          <Estica>
            <AnimatePresence mode="popLayout" initial={false} custom={rumo}>
              <Etapa key={passo + modo} rumo={rumo}>
                <div className="text-center">
                  <Titulo className={`text-4xl! leading-none! wrap-anywhere sm:text-[2.5rem]! ${etapa ? "" : "friso"}`}>{titulo}</Titulo>
                  <p className={`text-balance text-cinza ${etapa ? "mt-3" : "mt-4"}`}>{texto}</p>
                </div>
                {passo === "dados" && !esqueceu && <><Google guarda={guarda} /><p className="flex items-center gap-3 text-base text-cinza before:h-px before:flex-1 before:bg-linha after:h-px after:flex-1 after:bg-linha">ou com seu e-mail</p></>}
                {((passo === "dados" && cria) || passo === "pessoa") && <CamposDaPessoa eu={{ ...dados, nome: dados.nome || novo?.nome }} autoFocus={passo === "pessoa"} />}
                {passo === "dados" && <Campo autoFocus={esqueceu} nome="E-mail" name="email" type="email" pattern="[^\s@]+@[^\s@]+\.[^\s@]+" title="Confira o e-mail." required autoComplete="username" maxLength={200} defaultValue={dados.email} placeholder="voce@exemplo.com" />}
                {passo === "dados" && <CampoDaSenha nome={esqueceu ? "Senha nova" : "Senha"} name="senha" nova={cria || esqueceu} defaultValue={senha} />}
                {passo === "endereco" && <CamposDoEndereco e={dados} autoFocus />}
                {passo === "codigo" && (
                  <>
                    {import.meta.env.DEV && <p className="rounded-xl bg-areia px-4 py-3 text-center text-base">Neste computador o e-mail não é enviado. Código: <strong>{envio.codigo}</strong></p>}
                    <CampoDoCodigo key={pedido} erro={erro} ocupado={ocupado} />
                  </>
                )}
              </Etapa>
            </AnimatePresence>
          </Estica>
          <Estica>
            <div className="grid *:mt-5"><Erro>{erro || erroDaConta || (passo === "dados" && busca.has("google") && "Não deu para entrar com o Google agora. Tente de novo ou use seu e-mail.")}</Erro><p role="status" className="text-center text-base text-confirma empty:hidden">{aviso}</p></div>
          </Estica>
          <Enviar ocupado={ocupado} className="mt-5 w-full">{botao}</Enviar>
          <Estica>
            <m.div key={passo} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.4 }} className="grid justify-items-center *:mt-3">
              {passo === "codigo" && (
                <div className="flex flex-wrap justify-center gap-x-6">
                  <button type="button" className="texto" disabled={ocupado} onClick={() => (senha ? executar(async () => (setAviso(""), await manda(dados.email), setAviso("Mandamos outro código. Só o mais novo funciona."))) : (vai("dados"), setErro("A página foi recarregada. Digite a senha de novo para receber outro código.")))}>Mandar outro código</button>
                  <button type="button" className="texto" disabled={ocupado} onClick={() => vai("dados")}>Trocar e-mail</button>
                </div>
              )}
              {passo === "dados" && (esqueceu ? <button type="button" className="texto" disabled={ocupado} onClick={() => vai("dados", "entrar")}>Voltar</button> : (
                <>
                  {!cria && <button type="button" className="texto" disabled={ocupado} onClick={() => vai("dados", "esqueci")}>Esqueci a senha</button>}
                  <p className="flex flex-wrap items-center justify-center gap-x-2">{cria ? "Já tem conta?" : "Ainda não tem conta?"}<button type="button" className="texto text-acento" disabled={ocupado} onClick={() => vai("dados", cria ? "entrar" : "criar")}>{cria ? "Entre" : "Cadastre-se"}</button></p>
                </>
              ))}
              {passo === "pessoa" && <button type="button" className="texto" disabled={ocupado} onClick={() => executar(async () => (await api("/sair", {}), vai("dados"), await recarregar()))}>Usar outra conta</button>}
              {passo === "endereco" && <button type="button" className="texto" disabled={ocupado} onClick={() => vai(novo ? "pessoa" : "dados")}>Voltar</button>}
              {((passo === "dados" && cria) || passo === "pessoa") && (
                <details className="text-base text-cinza">
                  <summary className="cursor-pointer py-2 text-center underline-offset-4 hover:underline">Como usamos seus dados</summary>
                  <p>Guardamos nome, telefone, e-mail, endereços e pedidos só para atender você. Do Google guardamos só seu nome e e-mail, e ele nunca nos passa a senha. A senha que você cria aqui é embaralhada antes de sair do seu aparelho: nem a pizzaria consegue ler. O código é enviado pelo Resend, e o CEP é consultado no ViaCEP ou na BrasilAPI. Dá para apagar tudo no seu perfil. <Link to="/privacidade" target="_blank" className="font-semibold text-acento underline underline-offset-4">Leia mais</Link></p>
                </details>
              )}
            </m.div>
          </Estica>
        </form>
      </div>
    </div>
  );
}

export function Perfil() {
  const { eu, erroDaConta, recarregar } = useConta();
  if (eu) return <Conta eu={eu} />;
  if (eu === undefined) return <section className="grid min-h-svh place-content-center px-4">{erroDaConta ? <Falha erro={erroDaConta} tentar={recarregar} /> : <p role="status">Carregando…</p>}</section>;
  return (
    <section data-foto className="relative grid min-h-svh place-items-center overflow-hidden bg-noite px-4 pt-26 pb-28 md:pb-16">
      <div className="absolute inset-0"><FotoDaCapa /></div>
      <div aria-hidden className="absolute inset-0 bg-[#140b07]/55" />
      <m.div {...CHEGA} className="relative grid w-full justify-items-center"><Entrar frase="Com o Google ou com seu e-mail e senha." /></m.div>
    </section>
  );
}

function Conta({ eu }: { eu: Eu }) {
  const { recarregar } = useConta();
  const { ocupado, erro, setErro, executar } = useAcao();
  const [edita, setEdita] = useState<"dados" | "senha" | "novo" | number | null>(null);
  const [trocou, setTrocou] = useState(false);
  const trocaSenha = (e: FormEvent<HTMLFormElement>) => {
    const { atual, nova } = campos(e) as Record<string, string>;
    executar(async () => {
      const [a, n] = await Promise.all([embaralha(eu.email, atual), embaralha(eu.email, nova)]);
      await api("/senha", { atual: a, nova: n }, "PUT");
      await recarregar();
      fecha();
      setTrocou(true);
    });
  };
  const [apaga, setApaga] = useState(false);
  const [pedidos, setPedidos] = useState<Pedido[]>();
  const [erroPedidos, setErroPedidos] = useState("");
  useEffect(() => void api<Pedido[]>("/pedidos").then(setPedidos, (e) => setErroPedidos(e.message)), []);
  const fecha = () => (setErro(""), setTrocou(false), setEdita(null));
  return (
    <m.div {...CHEGA}>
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
            <Estica>
            <ul className="mt-3.5 grid gap-3">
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
            </Estica>
          </section>
          <section aria-labelledby="t-dados">
            <h2 id="t-dados" className="text-3xl!">Seus dados</h2>
            <Estica>
            {edita === "dados" ? (
              <form className="cartao mt-3.5 grid gap-4" onSubmit={(e) => { const d = campos(e); executar(async () => (await api("/eu", d, "PUT"), await recarregar(), fecha())); }}>
                <CamposDaPessoa eu={eu} />
                <div className="flex gap-3"><Enviar ocupado={ocupado} className="min-h-12!">Salvar</Enviar><button type="button" className="vazado" onClick={fecha}>Voltar</button></div>
              </form>
            ) : edita === "senha" ? (
              <form className="cartao mt-3.5 grid gap-4" onSubmit={trocaSenha}>
                <input type="email" name="email" autoComplete="username" value={eu.email} readOnly hidden />
                <CampoDaSenha nome="Senha atual" name="atual" autoFocus />
                <CampoDaSenha nome="Senha nova" name="nova" nova />
                <p className="text-base text-cinza">Os outros aparelhos com a sua conta aberta vão precisar entrar de novo.</p>
                <div className="flex gap-3"><Enviar ocupado={ocupado} className="min-h-12!">Salvar</Enviar><button type="button" className="vazado" onClick={fecha}>Voltar</button></div>
              </form>
            ) : (
              <div className="cartao mt-3.5"><p className="font-semibold">{eu.nome}</p><p className="tabular-nums">{telefone(eu.telefone)}</p><p className="wrap-anywhere text-cinza">{eu.email}</p><div className="mt-1 flex flex-wrap gap-x-5"><button type="button" className="texto" onClick={() => setEdita("dados")}>Editar</button>{eu.senha && <button type="button" className="texto" onClick={() => (setTrocou(false), setEdita("senha"))}>Trocar a senha</button>}</div>{!eu.senha && <p className="text-base text-cinza">Você entra com o Google. Para ter também uma senha, saia da conta e toque em Esqueci a senha.</p>}<p role="status" className="text-base text-confirma empty:hidden">{trocou && "Senha salva."}</p></div>
            )}
            </Estica>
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
    </m.div>
  );
}

export const quando = (ms: number) => new Date(ms).toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
const Comanda = ({ p }: { p: Pedido }) => (
  <article aria-label={`Pedido ${p.numero}`} className="cartao">
    <div className="flex flex-wrap items-baseline justify-between gap-x-4 border-b border-linha pb-3"><h3>Pedido nº {p.numero}</h3><p className="text-base text-cinza">{quando(p.criado_em)}</p></div>
    <p className={`mt-3 font-semibold ${etapa(p) === "cancelado" ? "text-acento" : "text-confirma"}`}>{p.entregue_em && !p.cancelado_em ? `${p.tipo === "entrega" ? "Entregue" : "Retirado"} às ${hora(p.entregue_em)}` : recado(p).titulo}</p>
    <ul className="mt-3 grid gap-1.5">{p.itens.map((i, n) => <li key={n} className="flex justify-between gap-4"><span>{i.qtd}x {i.nome}{i.obs && <span className="block text-base text-cinza wrap-anywhere">{i.obs}</span>}</span><span className="tabular-nums">{reais(i.preco * i.qtd)}</span></li>)}</ul>
    <p className="mt-3 flex justify-between gap-4 border-t border-linha pt-3 text-lg font-semibold"><span>Total{p.tipo === "entrega" && <span className="text-base font-normal text-cinza"> + entrega</span>}</span><span className="tabular-nums">{reais(p.total)}</span></p>
    <p className="mt-1 text-base text-cinza">{p.endereco || "Retirada no local"}. {formaDePagar(p)}.</p>
    <Link to={`/pedido/${p.numero}`} className="texto mt-1">{etapa(p) === "entregue" || etapa(p) === "cancelado" ? "Ver pedido" : "Acompanhar"}</Link>
  </article>
);
