import { Dialog, Glass, Menu, TabBar } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ComponentProps, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Link, Outlet, useLocation, useNavigate, useOutletContext } from "react-router";
import { BAIRRO, CIDADE, HORARIO, RUA, WHATSAPP } from "../compartilhado/loja.ts";
import { telefone } from "../compartilhado/pedido.ts";
import { ACESSO, api, type Eu, type Novo } from "./api.ts";
import { comoInstalar, instalar, jaInstalado, useConvite } from "./aplicativo.ts";
import { useCarrinho } from "./carrinho.ts";
import { Detalhe } from "./Detalhe.tsx";
import { trocaTema, useEscuro } from "./tema.ts";
import { CHEGA, Icone, linkZap, WhatsApp } from "./ui.tsx";

const Aba = ({ href, ...resto }: ComponentProps<"a">) => <Link to={href!} {...resto} />;
const TITULOS: Record<string, string> = { "/cardapio": "Cardápio", "/pedido": "Seu pedido", "/perfil": "Perfil", "/painel": "Painel", "/privacidade": "Privacidade" };
const LINKS = [["/", "Início"], ["/cardapio", "Cardápio"], ["/#onde", "Delivery e retirada"]];

/** `eu`: indefinido enquanto carrega, nulo sem conta aberta. `novo`: cadastro por terminar. */
export type Conta = { eu?: Eu | null; novo?: Novo; erroDaConta: string; recarregar: () => Promise<Novo | void> };
export const useConta = () => useOutletContext<Conta>();

export function Site() {
  const { pathname, hash, key } = useLocation(); // na primeira página aberta, `key` é "default"
  const { qtd } = useCarrinho();
  const [eu, setEu] = useState<Eu | null>();
  const [novo, setNovo] = useState<Novo>();
  const [erroDaConta, setErro] = useState("");
  const recarregar = useCallback(async () => {
    try {
      const r = await api<Eu | { novo: Novo } | null>("/eu");
      const cadastro = r && "novo" in r ? r.novo : undefined;
      setNovo(cadastro);
      setEu(cadastro ? null : (r as Eu | null));
      setErro("");
      return cadastro;
    } catch (e) {
      setErro((e as Error).message);
    }
  }, []);
  useEffect(() => {
    recarregar();
    const saiu = () => (setEu(null), setErro("Seu acesso venceu. Entre de novo para continuar."));
    addEventListener("sem-sessao", saiu);
    return () => removeEventListener("sem-sessao", saiu);
  }, [recarregar]);
  useEffect(() => { if (eu) try { sessionStorage.removeItem(ACESSO); } catch {} }, [eu]); // já entrou: o código pedido não serve mais
  // Com `#`, vai até a seção, também quando o mesmo link é tocado de novo. As chaves são de propósito: no Chrome novo scrollTo devolve uma Promise, e o React a chamaria como limpeza.
  useLayoutEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else scrollTo(0, 0);
  }, [pathname, hash, hash && key]);
  const titulo = TITULOS[pathname] ?? (pathname.startsWith("/pedido/") && `Pedido nº ${pathname.slice(8)}`);
  useEffect(() => void (document.title = titulo ? `${titulo} · Pizzaria Felicità` : "Pizzaria Felicità"), [titulo]);

  const [topoNaFoto, abasNaFoto] = useNaFoto(pathname, eu);
  const logoNaCapa = pathname === "/" && topoNaFoto; // a capa já tem a logo grande
  const escuro = useEscuro();
  const abas = [
    { value: "/", label: "Início", href: "/", icon: <Icone nome="inicio" /> },
    { value: "/cardapio", label: "Cardápio", href: "/cardapio", icon: <Icone nome="pizza" /> },
    { value: "/pedido", label: "Carrinho", href: "/pedido", icon: <Sacola qtd={qtd} className="size-6" /> },
  ];
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      {/* No celular quem navega são as abas de baixo: em cima, a logo sai da tela ao rolar e só o perfil acompanha (menos no painel, onde cobriria os botões). */}
      <header className={`inset-x-0 top-0 z-30 transition-colors duration-300 max-md:absolute md:fixed ${topoNaFoto ? "text-white [--color-acento:var(--color-ouro)]" : ""}`}>
        <div aria-hidden className={`absolute inset-0 -z-10 border-b border-ouro/70 transition-opacity duration-300 max-md:hidden ${topoNaFoto ? "opacity-0" : ""}`}><Glass className="topo size-full" style={{ borderRadius: 0 }} /></div>
        <div className="mx-auto flex h-20 max-w-6xl items-center gap-10 px-4 max-md:justify-center md:h-18 md:px-8">
          <Link to="/" inert={logoNaCapa} className={`shrink-0 transition-opacity duration-300 ${logoNaCapa ? "opacity-0" : ""}`}><img src="/marca/logo-foto.svg" alt="Pizzaria Felicità, início" width={131} height={58} className="w-31 md:w-28" /></Link>
          <nav aria-label="Principal" className="flex flex-1 gap-8 text-base font-medium max-md:hidden">
            {LINKS.map(([para, nome]) => <Link key={para} to={para} aria-current={para === pathname && !hash ? "page" : undefined} className={`py-2 underline-offset-8 hover:underline ${topoNaFoto ? "" : "aria-[current]:text-acento"} aria-[current]:font-semibold`}>{nome}</Link>)}
          </nav>
          <div data-theme={topoNaFoto || escuro ? "dark" : "light"} className={`grid ${pathname === "/painel" ? "max-md:absolute" : "max-md:fixed"} max-md:top-[max(1.125rem,env(safe-area-inset-top))] max-md:right-4`}><MenuDoPerfil eu={eu} escuro={escuro} /></div>
        </div>
      </header>
      <nav aria-label="Principal" data-theme={abasNaFoto || escuro ? "dark" : "light"} className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center *:pointer-events-auto md:hidden"><TabBar items={abas} value={pathname} link={Aba} /></nav>
      <AnimatePresence>{qtd > 0 && pathname !== "/pedido" && <Carrinho qtd={qtd} />}</AnimatePresence>
      <AnimatePresence>{eu?.andamento && (pathname === "/" || pathname === "/cardapio") && <EmAndamento numero={eu.andamento} />}</AnimatePresence>
      <m.main key={pathname} {...CHEGA} initial={key !== "default" && CHEGA.initial} className="flex-1"><Outlet context={{ eu, novo, erroDaConta, recarregar } satisfies Conta} /></m.main>
      <Rodape />
      <Detalhe />
    </div>
  );
}

function MenuDoPerfil({ eu, escuro }: { eu?: Eu | null; escuro: boolean }) {
  const ir = useNavigate();
  const convite = useConvite();
  const [ajuda, setAjuda] = useState(false);
  return (
    <>
      <Menu className="perfil opcoes" align="end" aria-label={eu ? "Meu perfil e opções" : "Entrar e opções"} icon={<Icone nome="pessoa" className="size-6" />} items={[
        { label: eu ? "Meu perfil" : "Entrar", icon: <Icone nome="pessoa" />, onSelect: () => ir("/perfil") },
        ...(eu?.equipe ? [{ label: "Painel", icon: <Icone nome="lapis" />, onSelect: () => ir("/painel") }] : []),
        { label: escuro ? "Modo claro" : "Modo escuro", icon: <Icone nome={escuro ? "sol" : "lua"} />, onSelect: trocaTema },
        ...(jaInstalado ? [] : [{ label: "Instalar o app", icon: <Icone nome="baixar" />, onSelect: () => (convite ? instalar() : setAjuda(true)) }]),
      ]} />
      <Dialog className="ajuda" open={ajuda} onOpenChange={setAjuda} title="Instalar o app" description={comoInstalar} actions={<button type="button" className="botao min-h-12! w-full text-base!" onClick={() => setAjuda(false)}>Entendi</button>} />
    </>
  );
}

/** A quantidade dá um pulo a cada item que entra. */
const Sacola = ({ qtd, className }: { qtd: number; className: string }) => (
  <m.span key={qtd} initial={{ scale: 1.35, rotate: -12 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", duration: 0.5, bounce: 0.55 }} className="relative grid">
    <Icone nome="carrinho" className={className} />
    {qtd > 0 && <span className="absolute -top-1.5 -right-3 grid h-5 min-w-5 place-items-center rounded-full bg-ouro px-1 text-sm leading-none font-bold text-noite tabular-nums">{qtd}</span>}
  </m.span>
);

/** No computador não há a barra de baixo: o carrinho acompanha a pessoa no canto. */
const Carrinho = ({ qtd }: { qtd: number }) => (
  <m.div initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.4 }} transition={{ type: "spring", duration: 0.5, bounce: 0.35 }} className="fixed right-8 bottom-7 z-20 origin-bottom-right max-md:hidden">
    <Glass interactive tint="#850e1c" className="carrinho" style={{ borderRadius: 999 }}>
      <Link to="/pedido" aria-label={`Ver pedido: ${qtd} ${qtd === 1 ? "item" : "itens"}`} className="grid size-16 place-items-center rounded-full text-white">
        <Sacola qtd={qtd} className="size-8" />
      </Link>
    </Glass>
  </m.div>
);

/** Com um pedido a caminho, um toque leva até ele de qualquer lugar do cardápio. */
const EmAndamento = ({ numero }: { numero: number }) => (
  <m.div {...CHEGA} exit={{ opacity: 0, y: 14 }} className="fixed inset-x-0 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-20 mx-auto w-fit md:bottom-8">
    <Link to={`/pedido/${numero}`} className="flex min-h-12 items-center gap-2.5 rounded-full border border-ouro bg-verde pr-3.5 pl-5 font-semibold text-creme shadow-lg shadow-black/30"><span className="relative size-2.5 rounded-full bg-ouro [--color-acento:var(--color-ouro)]"><span aria-hidden className="pulsa absolute inset-0" /></span>Acompanhar pedido nº {numero}<Icone nome="segue" /></Link>
  </m.div>
);

const Rodape = () => (
  <footer className="cheio border-t-3 border-ouro bg-verde pb-24 text-base leading-relaxed md:pb-0">
    <div className="mx-auto grid max-w-6xl grid-cols-[1.2fr_1fr] gap-x-6 gap-y-5 px-4 pt-8 pb-4 md:px-8 md:py-10 lg:grid-cols-[1.1fr_1.4fr_1fr_1fr] lg:gap-x-10">
      <img src="/marca/logo-foto.svg" alt="" loading="lazy" width={150} height={66} className="max-lg:col-span-2" />
      <div><p className="font-semibold text-acento">Endereço</p><p className="text-cinza">{[RUA, BAIRRO, CIDADE].map((parte) => <span key={parte} className="block">{parte}</span>)}</p></div>
      <div><p className="font-semibold text-acento">Horário</p><p className="text-cinza">{HORARIO.dias}<br />{HORARIO.horas}</p></div>
      <div className="max-lg:col-span-2 max-lg:flex max-lg:flex-wrap max-lg:items-center max-lg:gap-x-5"><p className="font-semibold text-acento max-lg:hidden">Pedidos e dúvidas</p><a href={linkZap} target="_blank" rel="noreferrer" className="inline-flex min-h-12 items-center gap-2 font-semibold whitespace-nowrap tabular-nums max-lg:rounded-full max-lg:border max-lg:border-ouro max-lg:px-5 lg:min-h-8 lg:underline-offset-4 lg:hover:underline"><WhatsApp />{telefone(WHATSAPP)}</a><Link to="/privacidade" className="flex min-h-12 items-center text-cinza underline-offset-4 hover:underline lg:min-h-8">Privacidade</Link></div>
    </div>
  </footer>
);

/** Se o topo e as abas de baixo estão sobre a foto de abertura (`data-foto`): ali eles são claros, e no resto da página, escuros. */
function useNaFoto(pathname: string, eu: unknown) {
  const [na, setNa] = useState([pathname === "/", pathname === "/"]);
  useEffect(() => {
    const ve = () => {
      const fim = document.querySelector("[data-foto]")?.getBoundingClientRect().bottom ?? 0;
      // Na entrada, o cartão claro sobe para baixo do topo assim que a página rola.
      const novo = [fim > 60 && (pathname === "/" || scrollY < 24), fim > innerHeight - 45];
      setNa((a) => (a[0] === novo[0] && a[1] === novo[1] ? a : novo));
    };
    ve();
    addEventListener("scroll", ve, { passive: true });
    addEventListener("resize", ve);
    return () => (removeEventListener("scroll", ve), removeEventListener("resize", ve));
  }, [pathname, eu]); // sem conta aberta, o perfil também tem foto
  return na;
}
