import { Glass, TabBar } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ComponentProps, useCallback, useEffect, useLayoutEffect, useState } from "react";
import { Link, Outlet, useLocation, useOutletContext } from "react-router";
import { ENDERECO, HORARIO, WHATSAPP } from "../compartilhado/loja.ts";
import { reais, telefone } from "../compartilhado/pedido.ts";
import { api, type Eu } from "./api.ts";
import { useCarrinho } from "./carrinho.ts";
import { Detalhe } from "./Detalhe.tsx";
import { Icone, Instalar, linkZap, WhatsApp } from "./ui.tsx";

const Aba = ({ href, ...resto }: ComponentProps<"a">) => <Link to={href!} {...resto} />;
const TITULOS: Record<string, string> = { "/cardapio": "Cardápio", "/pedido": "Seu pedido", "/perfil": "Perfil" };
const LINKS = [["/", "Início"], ["/cardapio", "Cardápio"], ["/#onde", "Delivery e retirada"]];

/** `eu`: indefinido enquanto carrega, nulo sem conta aberta. */
export type Conta = { eu?: Eu | null; erroDaConta: string; recarregar: () => Promise<void> };
export const useConta = () => useOutletContext<Conta>();

export function Site() {
  const { pathname, hash, key } = useLocation();
  const { qtd, total } = useCarrinho();
  const [eu, setEu] = useState<Eu | null>();
  const [erroDaConta, setErro] = useState("");
  const recarregar = useCallback(async () => {
    try {
      setEu(await api<Eu | null>("/eu"));
      setErro("");
    } catch (e) {
      setErro((e as Error).message);
    }
  }, []);
  useEffect(() => {
    recarregar();
    const saiu = () => setEu(null);
    addEventListener("sem-sessao", saiu);
    return () => removeEventListener("sem-sessao", saiu);
  }, [recarregar]);
  // Com `#`, vai até a seção, também quando o mesmo link é tocado de novo. As chaves são de propósito: no Chrome novo scrollTo devolve uma Promise, e o React a chamaria como limpeza.
  useLayoutEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView();
    else scrollTo(0, 0);
  }, [pathname, hash, hash && key]);
  useEffect(() => void (document.title = TITULOS[pathname] ? `${TITULOS[pathname]} · Pizzaria Felicità` : "Pizzaria Felicità"), [pathname]);

  const [topoNaFoto, abasNaFoto] = useNaFoto(pathname);
  const logoNaCapa = pathname === "/" && topoNaFoto; // a capa já tem a logo grande
  const conta = eu ? "Perfil" : "Entrar";
  const abas = [
    { value: "/", label: "Início", href: "/", icon: <Icone nome="inicio" /> },
    { value: "/cardapio", label: "Cardápio", href: "/cardapio", icon: <Icone nome="pizza" /> },
    { value: "/pedido", label: "Pedido", href: "/pedido", icon: <span className="relative grid"><Icone nome="sacola" className="size-6.5" />{qtd > 0 && <m.span key={qtd} initial={{ scale: 1.7 }} animate={{ scale: 1 }} transition={{ type: "spring", duration: 0.45, bounce: 0.5 }} className="absolute -top-1.5 left-[calc(100%-6px)] grid h-4.5 min-w-4.5 place-items-center rounded-full bg-vinho px-1 text-xs leading-none font-bold text-white tabular-nums">{qtd}</m.span>}</span> },
    { value: "/perfil", label: conta, href: "/perfil", icon: <Icone nome="pessoa" /> },
  ];
  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip">
      {/* No celular quem navega são as abas de baixo: em cima fica só a logo, solta, que sai da tela ao rolar. Na capa ela já é a grande. */}
      <header className={`inset-x-0 top-0 z-30 transition-colors duration-300 max-md:absolute md:fixed ${topoNaFoto ? "text-white" : ""} ${pathname === "/" ? "max-md:hidden" : ""}`}>
        <div aria-hidden className={`absolute inset-0 -z-10 border-b border-linha transition-opacity duration-300 max-md:hidden ${topoNaFoto ? "opacity-0" : ""}`}><Glass className="topo size-full" style={{ borderRadius: 0 }} /></div>
        <div className="mx-auto flex h-20 max-w-7xl items-center gap-10 px-4 max-md:justify-center md:h-18 md:px-8">
          <Link to="/" inert={logoNaCapa} className={`shrink-0 transition-opacity duration-300 ${logoNaCapa ? "opacity-0" : ""}`}><img src="/marca/logo-foto.svg" alt="Pizzaria Felicità, início" width={131} height={58} className="w-31 md:w-28" /></Link>
          <nav aria-label="Principal" className="flex flex-1 gap-8 text-base font-medium max-md:hidden">
            {LINKS.map(([para, nome]) => <Link key={para} to={para} aria-current={para === pathname && !hash ? "page" : undefined} className={`py-2 underline-offset-8 hover:underline ${topoNaFoto ? "" : "aria-[current]:text-vinho"} aria-[current]:font-semibold`}>{nome}</Link>)}
          </nav>
          <div className="flex gap-3 max-md:hidden">
            <Link to="/perfil" className={`borda min-h-11! px-5! ${topoNaFoto ? "border-white/70! text-white!" : ""}`}>{conta}</Link>
            <Link to={qtd ? "/pedido" : "/cardapio"} className="botao min-h-11! px-5! tabular-nums">{qtd ? `Ver pedido (${qtd})` : "Fazer pedido"}</Link>
          </div>
        </div>
      </header>
      <nav aria-label="Principal" data-theme={abasNaFoto ? "dark" : "light"} className="pointer-events-none fixed inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-30 flex justify-center *:pointer-events-auto md:hidden"><TabBar items={abas} value={pathname} link={Aba} /></nav>
      {/* Enquanto a pessoa escolhe, o caminho para fechar o pedido fica à mão. No computador ele está no topo. */}
      <AnimatePresence>
        {qtd > 0 && pathname === "/cardapio" && (
          <m.div initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 40 }} className="fixed inset-x-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-20 mx-auto max-w-sm md:hidden">
            <Glass interactive tint="#850e1c" style={{ borderRadius: 999 }}>
              <Link to="/pedido" className="flex min-h-14 items-center justify-between rounded-full px-6 font-semibold text-white"><span>Ver pedido ({qtd})</span><span className="tabular-nums">{reais(total)}</span></Link>
            </Glass>
          </m.div>
        )}
      </AnimatePresence>
      <m.main key={pathname} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="flex-1"><Outlet context={{ eu, erroDaConta, recarregar } satisfies Conta} /></m.main>
      <Rodape />
      <Detalhe />
    </div>
  );
}

const Rodape = () => (
  <footer className="bg-noite pb-22 text-base leading-snug text-white/80 md:pb-0">
    <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-10 px-4 py-4 md:gap-y-3 md:px-8 md:py-5">
      <img src="/marca/logo-foto.svg" alt="" loading="lazy" width={104} height={46} className="max-md:hidden" />
      <p className="max-md:order-last max-md:w-full max-md:pt-1 max-md:pb-3">{ENDERECO}<span className="block">{HORARIO.dias}, {HORARIO.horas}</span></p>
      <a href={linkZap} target="_blank" rel="noreferrer" className="inline-flex min-h-11 items-center gap-2 tabular-nums underline-offset-4 hover:underline"><WhatsApp />{telefone(WHATSAPP)}</a>
      <Instalar className="inline-flex min-h-11 items-center gap-2 underline-offset-4 hover:underline" />
    </div>
  </footer>
);

/** Se o topo e as abas de baixo estão sobre a foto de abertura (`data-foto`): ali eles são claros, e no resto da página, escuros. */
function useNaFoto(pathname: string) {
  const [na, setNa] = useState([pathname === "/", pathname === "/"]);
  useEffect(() => {
    const ve = () => {
      const fim = document.querySelector("[data-foto]")?.getBoundingClientRect().bottom ?? 0;
      const novo = [fim > 60, fim > innerHeight - 45];
      setNa((a) => (a[0] === novo[0] && a[1] === novo[1] ? a : novo));
    };
    ve();
    addEventListener("scroll", ve, { passive: true });
    addEventListener("resize", ve);
    return () => (removeEventListener("scroll", ve), removeEventListener("resize", ve));
  }, [pathname]);
  return na;
}
