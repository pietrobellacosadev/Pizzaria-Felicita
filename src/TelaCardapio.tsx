import * as m from "motion/react-m";
import { Link } from "react-router";
import type { Item } from "../compartilhado/cardapio.ts";
import { reais } from "../compartilhado/pedido.ts";
import { useCardapio } from "./cardapio.ts";
import { EsperaCardapio, Foto, Icone, useSituacao } from "./ui.tsx";

export function Cardapio() {
  const { aberta, texto } = useSituacao();
  const secoes = useCardapio().secoes?.filter((s) => s.itens.length);
  return (
    <div className="mx-auto max-w-6xl px-4 pt-26 pb-24 md:px-8 md:pt-32 md:pb-32">
      <header className="text-center">
        <h1 className="friso">Nosso cardápio</h1>
        <p className="mx-auto mt-5 max-w-md text-balance text-cinza">{aberta ? "Toque em um item para escolher a quantidade e deixar uma observação." : `${texto}. Você já pode montar o pedido, e ele fica guardado.`}</p>
        <nav aria-label="Seções do cardápio" className="mt-7 flex flex-wrap justify-center gap-3">{secoes?.map((s, i) => <Link key={s.nome} to={`#secao-${i}`} className="borda min-h-11! px-5!">{s.nome}</Link>)}</nav>
      </header>
      {!secoes && <div className="mt-12 grid justify-items-center"><EsperaCardapio /></div>}
      {secoes?.map((s, i) => (
        <section key={s.nome} id={`secao-${i}`} aria-label={s.nome} className="pt-12 md:scroll-mt-12 md:pt-20">
          <h2 className="sm:text-center">{s.nome}</h2>
          <ul className="mt-4 grid sm:mt-8 sm:grid-cols-2 sm:gap-7 lg:grid-cols-3">{s.itens.map((i) => <Prato key={i.id} item={i} emLinha />)}</ul>
        </section>
      ))}
    </div>
  );
}

/** `emLinha`: no celular o cartão vira uma linha com a foto ao lado, para a lista inteira ser vista mais rápido. */
export const Prato = ({ item, emLinha }: { item: Item; emLinha?: boolean }) => (
  <m.li initial={{ opacity: 0, y: 24 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, amount: 0.15 }} className={`group relative flex flex-col sm:overflow-hidden sm:rounded-2xl sm:border sm:border-linha sm:bg-cartao ${emLinha ? "max-sm:flex-row max-sm:gap-4 max-sm:border-b max-sm:border-linha max-sm:py-5" : "max-sm:overflow-hidden max-sm:rounded-2xl max-sm:border max-sm:border-linha max-sm:bg-cartao"}`}>
    <span className={`relative block aspect-4/3 overflow-hidden ${emLinha ? "max-sm:aspect-square max-sm:w-29 max-sm:shrink-0 max-sm:self-start max-sm:rounded-xl" : ""}`}><Foto src={item.foto} className="transition-transform duration-700 ease-out group-hover:scale-105" />{item.esgotado && <span className="absolute inset-x-0 bottom-0 bg-noite/85 py-1 text-center text-base font-semibold text-white">Esgotado</span>}</span>
    <div className={`flex flex-1 flex-col ${emLinha ? "sm:p-5" : "p-5"}`}>
      {/* O link cobre o cartão inteiro, e o nome dele é só o do item. */}
      <h3><Link to={{ search: `?item=${item.id}` }} state={{ daqui: true }} preventScrollReset className="after:absolute after:inset-0 after:rounded-2xl">{item.nome}</Link></h3>
      <p className="mt-1 text-base leading-snug text-cinza">{item.descricao}</p>
      <p className="mt-auto flex items-center justify-between gap-3 pt-4 max-sm:pt-2"><span className="text-lg font-semibold text-confirma tabular-nums">{reais(item.preco)}</span><span aria-hidden className="grid size-10 place-items-center rounded-full border border-acento text-acento transition-colors group-hover:border-vinho group-hover:bg-vinho group-hover:text-white"><Icone nome="mais" /></span></p>
    </div>
  </m.li>
);
