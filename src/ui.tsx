import { Glass } from "glisse";
import { AnimatePresence, type Transition, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { type ComponentProps, type InputHTMLAttributes, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { CAPA, CAPA_EM_PE } from "../compartilhado/cardapio.ts";
import { situacao, WHATSAPP } from "../compartilhado/loja.ts";
import { zap } from "./api.ts";
import { atualizaCardapio, useCardapio } from "./cardapio.ts";

const TRACOS = {
  inicio: "M3 9.500 10 3.500l7 6V17h-4.500v-4.500h-5V17H3z",
  pizza: "M10 17.500 2.500 5.500C7 3 13 3 17.500 5.500zM7.500 8.500h.01M12 8h.01M10 12h.01",
  sacola: "M4 7h12l1 10H3zM7 9V6a3 3 0 0 1 6 0v3",
  carrinho: "M2.500 3.500h2l2.200 9h7.800l2-6.500H5.200M7.700 16h.01M13.500 16h.01",
  pessoa: "M10 9.500a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM3.500 17c.6-3.300 3.200-5 6.500-5s5.900 1.700 6.500 5",
  mais: "M10 4v12M4 10h12",
  menos: "M4 10h12",
  fechar: "M5 5l10 10M15 5 5 15",
  relogio: "M10 17a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM10 6v4.200l2.700 1.600",
  local: "M10 17.500s5.500-4.700 5.500-9.200a5.500 5.500 0 0 0-11 0c0 4.500 5.500 9.200 5.500 9.200zM10 10.200a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  cartao: "M2.500 5h15v10h-15zM2.500 8.500h15M5.500 12h3",
  casa: "M3 9.500 10 3.500l7 6V17H3zM10 14.500s2.500-1.500 2.500-3.200a1.300 1.300 0 0 0-2.500-.5 1.300 1.300 0 0 0-2.500.5c0 1.700 2.500 3.200 2.500 3.200z",
  lua: "M16.500 11.800A7 7 0 0 1 8.200 3.500a7 7 0 1 0 8.300 8.300z",
  sol: "M10 13.300a3.300 3.300 0 1 0 0-6.600 3.300 3.300 0 0 0 0 6.600zM10 2v1.500M10 16.500V18M2 10h1.500M16.500 10H18M4.300 4.300l1.100 1.100M14.600 14.600l1.100 1.100M4.300 15.700l1.100-1.100M14.600 5.400l1.100-1.100",
  lapis: "M4 16l.8-3.500 8.700-8.700 2.700 2.700-8.700 8.700zM11.800 5.500l2.700 2.700",
  segue: "M7.500 4.500 13 10l-5.500 5.500",
  sobe: "M10 16V4M5 9l5-5 5 5",
  desce: "M10 4v12M5 11l5 5 5-5",
  lixo: "M3.500 5.500h13M8 5.500V3.500h4v2M5 5.500l.8 11h8.400l.8-11M8.500 8.500v5M11.500 8.500v5",
  comanda: "M5 3h10v14.500l-1.700-1.300-1.600 1.300L10 16.200 8.300 17.500l-1.600-1.300L5 17.500zM7.500 7h5M7.500 10.500h5",
  fogo: "M10 17.500c3 0 5-2 5-4.800 0-3.400-3-4.900-3.500-9.200-2.300 1.400-3.300 3.300-3 5.600-.9-.4-1.400-1.100-1.600-2.100C5.700 8.500 5 10.300 5 12.700c0 2.800 2 4.800 5 4.800z",
  moto: "M5 16.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM15.500 16.500a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM10 4.500h2.500l2.700 8M7 14.500h4.500l2-3.500M3 12c.3-2.300 1.800-3.500 4-3.500h2.500M3 6h4v2.500H3z",
  sino: "M4.500 14h11c-1-1.200-1.500-2.500-1.500-5a4 4 0 0 0-8 0c0 2.500-.5 3.800-1.500 5zM8.500 16.500a1.600 1.600 0 0 0 3 0",
  baixar: "M10 3v9.500M6 9l4 4 4-4M4 16.500h12",
};
export const Icone = ({ nome, className = "size-5" }: { nome: keyof typeof TRACOS; className?: string }) => (
  <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" aria-hidden className={className}><path d={TRACOS[nome]} /></svg>
);
export const WhatsApp = ({ className = "size-5 shrink-0" }: { className?: string }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

/** Com `crossOrigin` a cópia guardada pelo aplicativo ocupa só o tamanho da foto. Sem internet e sem cópia, fica o fundo. */
export function Foto({ className = "", ...resto }: ComponentProps<"img">) {
  const [falhas, setFalhas] = useState(0); // a rede do celular oscila: tenta mais duas vezes antes de desistir
  return falhas > 2 || !resto.src ? <span className="grid size-full place-items-center bg-tinta/10 text-cinza"><Icone nome="pizza" className="size-1/4" /></span>
    : <img key={falhas} alt="" loading="lazy" crossOrigin="anonymous" {...resto} onError={() => setTimeout(setFalhas, 1500, falhas + 1)} className={`size-full object-cover ${className}`} />;
}

/** A foto da abertura, também atrás da entrada: de uma tela para a outra ela já está no aparelho. */
export const FotoDaCapa = () => <FotoLarga src={CAPA} emPe={CAPA_EM_PE} loading="eager" decoding="sync" fetchPriority="high" />;
/** Com a tela em pé, um corte menor da foto: o celular baixa e desenha bem menos. */
export const FotoLarga = ({ emPe, ...resto }: { emPe: string } & ComponentProps<"img">) => <picture><source media="(orientation: portrait)" srcSet={emPe} /><Foto {...resto} /></picture>;

/** Se a pizzaria está aberta, reavaliado enquanto a página fica na tela: quem espera as 18h não precisa recarregar. */
export function useSituacao() {
  const [, repinta] = useState(0);
  useEffect(() => {
    const relogio = setInterval(() => repinta((n) => n + 1), 20_000);
    return () => clearInterval(relogio);
  }, []);
  return situacao();
}

/** No lugar do cardápio, até ele chegar. */
export function EsperaCardapio() {
  const { erro } = useCardapio();
  return erro ? <Falha erro={erro} tentar={atualizaCardapio} /> : <p role="status">Carregando o cardápio…</p>;
}

/** Abertura das telas de dentro. */
export const Topo = ({ titulo }: { titulo: string }) => <header className="mx-auto max-w-6xl px-4 pt-26 md:px-8 md:pt-32"><h1>{titulo}</h1></header>;

/** Vidro líquido por cima de foto, no formato de botão. */
export const BotaoVidro = (p: ComponentProps<"a">) => <Glass interactive variant="clear" data-theme="dark" style={{ borderRadius: 999 }}><a target="_blank" rel="noreferrer" {...p} className="vidro-botao w-full" /></Glass>;
export const linkZap = zap(WHATSAPP);

export function Quantidade({ qtd, aoMudar, nome, min = 1, max }: { qtd: number; aoMudar: (n: number) => void; nome: string; min?: number; max: number }) {
  const botao = "grid size-12 place-items-center rounded-full transition hover:bg-tinta/8 active:scale-85 disabled:opacity-30";
  return (
    <div role="group" aria-label={`Quantidade de ${nome}`} className="inline-flex items-center rounded-full border border-tinta/25">
      <button type="button" className={botao} aria-label={qtd === 1 && !min ? `Tirar ${nome}` : "Diminuir"} disabled={qtd <= min} onClick={() => aoMudar(qtd - 1)}><Icone nome="menos" /></button>
      <output className="min-w-6 overflow-hidden text-center font-semibold tabular-nums"><m.span key={qtd} initial={{ y: -10, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ duration: 0.2 }} className="block">{qtd}</m.span></output>
      <button type="button" className={botao} aria-label="Aumentar" disabled={qtd >= max} onClick={() => aoMudar(qtd + 1)}><Icone nome="mais" /></button>
    </div>
  );
}

export const MOLA: Transition = { type: "spring", duration: 0.5, bounce: 0 };
/** O que chega à tela sobe um pouco enquanto aparece. */
export const CHEGA = { initial: { opacity: 0, y: 14 }, animate: { opacity: 1, y: 0 }, transition: MOLA };
export const rolagem = () => (matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth");

/** Acompanha a altura do conteúdo: o que vem embaixo desliza para o lugar em vez de pular. A folga em volta é para não cortar o contorno do foco. */
export function Estica({ children, className = "" }: { children: ReactNode; className?: string }) {
  const [altura, setAltura] = useState<number | "auto">("auto");
  const dentro = useRef<HTMLDivElement>(null);
  const parado = useReducedMotion();
  useLayoutEffect(() => {
    const olho = new ResizeObserver(() => dentro.current && setAltura(dentro.current.offsetHeight));
    olho.observe(dentro.current!);
    return () => olho.disconnect();
  }, []);
  return <m.div initial={false} animate={{ height: altura }} transition={parado ? { duration: 0 } : MOLA} className="-mx-4 -my-1.5 min-w-0 overflow-clip"><div ref={dentro} className={`relative flow-root px-4 py-1.5 ${className}`}>{children}</div></m.div>;
}
/** Aparece e some sem empurrão. */
export const Surge = ({ se, children }: { se: unknown; children: ReactNode }) => <Estica><AnimatePresence initial={false} mode="popLayout">{se ? <m.div key="1" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="w-full">{children}</m.div> : null}</AnimatePresence></Estica>;

/** O botão que envia. Enquanto espera, gira no lugar do texto, sem mudar de cor nem de tamanho; o texto novo entra por baixo do antigo. */
export const Enviar = ({ ocupado, disabled, className = "", children }: { ocupado: boolean; disabled?: boolean; className?: string; children: ReactNode }) => (
  <button type="submit" disabled={ocupado || disabled} aria-busy={ocupado} className={`botao relative z-1 overflow-hidden ${className}`}>
    <span className="rotulo grid"><AnimatePresence initial={false} mode="popLayout"><m.span key={typeof children === "string" ? children : ""} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.25 }} className="flex items-center justify-center gap-2.5 whitespace-nowrap">{children}</m.span></AnimatePresence></span>
    {ocupado && <span aria-hidden className="giro" />}
  </button>
);
export const Erro = ({ children }: { children?: ReactNode }) => (children ? <p role="alert" className="rounded-xl bg-vinho px-4 py-3 font-medium text-white">{children}</p> : null);
export const Falha = ({ erro, tentar }: { erro: string; tentar: () => void }) => <div className="grid justify-items-start gap-4"><Erro>{erro}</Erro><button type="button" className="vazado" onClick={tentar}>Tentar de novo</button></div>;
export const Campo = ({ nome, className = "", ...resto }: { nome: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={`grid content-start gap-1.5 ${className}`}><span className="text-base font-medium">{nome}</span><input className="campo" {...resto} /></label>
);
