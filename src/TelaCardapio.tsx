import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { Link } from "react-router";
import type { Item } from "../compartilhado/cardapio.ts";
import { reais } from "../compartilhado/pedido.ts";
import { useCardapio } from "./cardapio.ts";
import { EsperaCardapio, Foto, Icone, rolagem, useSituacao } from "./ui.tsx";

export function Cardapio() {
  const { aberta, texto } = useSituacao();
  const secoes = useCardapio().secoes?.filter((s) => s.itens.length);
  return (
    <div className="pt-26 pb-24 md:pt-32 md:pb-32">
      <header className="px-4 text-center">
        <h1 className="friso">Nosso cardápio</h1>
        <p className="mx-auto mt-5 max-w-md text-balance text-cinza">{aberta ? "Toque em um item para escolher a quantidade e deixar uma observação." : `${texto}. Você já pode montar o pedido, e ele fica guardado.`}</p>
      </header>
      {!secoes && <div className="mt-12 grid justify-items-center px-4"><EsperaCardapio /></div>}
      {secoes && secoes.length > 1 && <Filtro nomes={secoes.map((s) => s.nome)} />}
      <div className="mx-auto max-w-6xl px-4 md:px-8">
        {secoes?.map((s, i) => (
          <section key={s.id} id={`secao-${i}`} aria-label={s.nome} tabIndex={-1} className="scroll-mt-14 pt-10 outline-none md:scroll-mt-26 md:pt-16">
            <h2 className="flex items-center gap-5 text-center before:h-px before:flex-1 before:bg-[#c9a24e]/60 after:h-px after:flex-1 after:bg-[#c9a24e]/60 sm:gap-8"><span className="min-w-0 wrap-anywhere">{s.nome}</span></h2>
            {/* flex, e não grid: a última fileira incompleta fica no meio. */}
            <ul className="mt-3 flex flex-col sm:mt-9 sm:flex-row sm:flex-wrap sm:justify-center sm:gap-6">{s.itens.map((i) => <Prato key={i.id} item={i} emLinha />)}</ul>
          </section>
        ))}
      </div>
    </div>
  );
}

const secao = (i: number) => document.getElementById(`secao-${i}`)!;

/** Fica preso no alto e marca a seção que está na tela. */
function Filtro({ nomes }: { nomes: string[] }) {
  const [atual, setAtual] = useState(0);
  const tocada = useRef({ i: -1, falta: 0 }); // `falta`: o mais perto que a página já chegou dela
  const trilho = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const ve = () => {
      if (tocada.current.i >= nomes.length) tocada.current.i = -1; // a seção tocada saiu do cardápio
      const topos = nomes.map((_, i) => secao(i).getBoundingClientRect().top);
      // A seção tocada vale enquanto a página vai até ela ou está parada nela. Se a pessoa se afasta, vale a que está na tela.
      const t = tocada.current, falta = t.i < 0 ? NaN : Math.abs(topos[t.i] - parseFloat(getComputedStyle(secao(t.i)).scrollMarginTop));
      if (falta <= t.falta + 8) {
        t.falta = Math.min(t.falta, falta);
        return setAtual(t.i);
      }
      t.i = -1;
      const fim = innerHeight + scrollY >= document.documentElement.scrollHeight - 2;
      setAtual(Math.max(0, fim ? topos.length - 1 : topos.findLastIndex((y) => y < innerHeight * 0.35)));
    };
    ve();
    addEventListener("scroll", ve, { passive: true });
    return () => removeEventListener("scroll", ve);
  }, [nomes.length]);
  useEffect(() => {
    if (atual >= nomes.length) return; // uma seção acabou de sair do cardápio
    const t = trilho.current!, a = t.children[atual] as HTMLElement;
    t.scrollTo({ left: a.offsetLeft - (t.clientWidth - a.offsetWidth) / 2, behavior: rolagem() });
    // A marca verde escorrega de uma seção para a outra. A largura muda quando a letra carrega ou a tela gira.
    const marca = () => {
      t.style.setProperty("--x", `${a.offsetLeft}px`);
      t.style.setProperty("--w", `${a.offsetWidth}px`);
      (t.lastElementChild as HTMLElement).hidden = false; // antes da medida, ela viria voando da esquerda
    };
    const olho = new ResizeObserver(marca);
    olho.observe(a);
    olho.observe(t);
    return () => olho.disconnect();
  }, [atual, nomes.join()]);
  const vai = (i: number) => {
    tocada.current = { i, falta: Infinity };
    setAtual(i); // já no fim da página nada rola
    secao(i).focus({ preventScroll: true }); // quem usa teclado continua a partir da seção
    secao(i).scrollIntoView({ behavior: rolagem() });
  };
  return (
    <nav aria-label="Seções do cardápio" className="sticky top-0 z-20 mt-6 border-b border-ouro/70 bg-papel pt-[env(safe-area-inset-top)] md:top-18 md:mt-8">
      <div ref={trilho} className="trilho relative flex justify-center-safe gap-1 overflow-x-auto px-4 py-3">
        {nomes.map((nome, i) => <button key={i} type="button" onClick={() => vai(i)} aria-current={i === atual || undefined} className="inline-flex min-h-12 shrink-0 items-center rounded-full px-5 font-semibold whitespace-nowrap transition-colors duration-300 not-aria-[current]:hover:bg-tinta/6 focus-visible:-outline-offset-3 aria-[current]:text-white">{nome}</button>)}
        <span hidden aria-hidden className="marca" />
      </div>
    </nav>
  );
}

/** `emLinha`: no celular o cartão vira uma linha com a foto ao lado, para a lista inteira ser vista mais rápido. */
export const Prato = ({ item, emLinha }: { item: Item; emLinha?: boolean }) => (
  <m.li initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} className={`group relative flex flex-col sm:overflow-hidden sm:rounded-2xl sm:border sm:border-linha sm:bg-cartao ${emLinha ? "max-sm:flex-row max-sm:gap-4 max-sm:border-linha max-sm:py-5 max-sm:not-last:border-b sm:w-[calc((100%-1.5rem)/2)] lg:w-[calc((100%-3rem)/3)] xl:w-[calc((100%-4.5rem)/4)]" : "max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:border-linha max-sm:bg-cartao"}`}>
    <span className={`relative block aspect-4/3 overflow-hidden ${emLinha ? "max-sm:aspect-square max-sm:w-29 max-sm:shrink-0 max-sm:self-start max-sm:rounded-xl" : ""}`}><Foto src={item.foto} className="transition-transform duration-700 ease-out group-hover:scale-105" />{item.esgotado && <span className="absolute inset-x-0 bottom-0 bg-noite/85 py-1 text-center text-base font-semibold text-white">Esgotado</span>}</span>
    <div className={`flex flex-1 flex-col ${emLinha ? "sm:p-5" : "p-5"}`}>
      {/* O link cobre o cartão inteiro, e o nome dele é só o do item. */}
      <h3><Link to={{ search: `?item=${item.id}` }} state={{ daqui: true }} preventScrollReset className="scroll-my-28 md:scroll-mt-40 after:absolute after:inset-0 after:rounded-2xl">{item.nome}</Link></h3>
      <p className="mt-1 text-base leading-snug text-cinza">{item.descricao}</p>
      <p className="mt-auto flex items-center justify-between gap-3 pt-4 max-sm:pt-2"><span className="text-lg font-semibold text-confirma tabular-nums">{reais(item.preco)}</span><span aria-hidden className="grid size-10 place-items-center rounded-full border border-acento text-acento transition-colors group-hover:border-vinho group-hover:bg-vinho group-hover:text-white"><Icone nome="mais" /></span></p>
    </div>
  </m.li>
);
