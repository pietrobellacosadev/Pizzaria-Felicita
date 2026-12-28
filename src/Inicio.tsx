import { useInView, useReducedMotion, useScroll, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { type ComponentProps, useRef } from "react";
import { Link } from "react-router";
import { foto } from "../compartilhado/cardapio.ts";
import { BAIRRO, CIDADE, ENDERECO, HORARIO, LUGAR, RUA, SEMANA } from "../compartilhado/loja.ts";
import { useCardapio } from "./cardapio.ts";
import { Prato } from "./TelaCardapio.tsx";
import { LogoAnimada } from "./Logo.tsx";
import { EsperaCardapio, BotaoVidro, Foto, Icone, linkZap, useSituacao, WhatsApp } from "./ui.tsx";

const CAPA = "1762922425256-621f056e1ebb";
type NomeDoIcone = ComponentProps<typeof Icone>["nome"];
const FATOS: [NomeDoIcone, string][] = [["casa", "Entrega na sua casa"], ["sacola", "Ou retirada no local"], ["relogio", `${HORARIO.dias}, ${HORARIO.horas}`], ["cartao", "Pix, cartão ou dinheiro"]];
const PASSOS: [NomeDoIcone, string, string][] = [["pizza", "Escolha as pizzas", "Monte o pedido pelo cardápio e deixe uma observação se precisar."], ["local", "Entrega ou retirada", "Diga o endereço da entrega ou avise que vem buscar."], ["sacola", "Confirme no WhatsApp", "A mensagem vai pronta. Você só toca em enviar."]];
const aparece = (i = 0) => ({ initial: { opacity: 0, y: 28 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, amount: 0.2 }, transition: { duration: 0.7, delay: i * 0.1 } });
const Redondo = ({ nome }: { nome: NomeDoIcone }) => <span className="grid size-11 shrink-0 place-items-center rounded-full bg-acento/12 text-acento"><Icone nome={nome} /></span>;

export function Inicio() {
  const { aberta, texto } = useSituacao();
  const destaques = useCardapio().secoes?.find((s) => s.itens.length)?.itens.filter((i) => !i.esgotado).slice(0, 3);
  const parado = useReducedMotion();
  const { scrollY } = useScroll();
  const desce = useTransform(scrollY, [0, 900], [0, parado ? 0 : 140]);
  return (
    <>
      <section data-foto className="[--color-acento:var(--color-ouro)] relative grid min-h-svh place-items-center overflow-hidden bg-noite px-6 pt-20 pb-28 text-white md:pb-16">
        <m.div style={{ y: desce }} initial={{ scale: 1.08 }} animate={{ scale: 1 }} transition={{ duration: 2.6, ease: [0.2, 0.7, 0.2, 1] }} className="absolute inset-0">
          <picture>
            <source media="(orientation: portrait)" srcSet={foto(CAPA, 900, 1600, 0.75, 0.5)} />
            <Foto src={foto(CAPA, 1920, 1200)} loading="eager" fetchPriority="high" />
          </picture>
        </m.div>
        <div aria-hidden className="absolute inset-0 bg-[#140b07]/62" />
        <div className="relative grid w-full max-w-3xl justify-items-center text-center">
          <h1 className="w-full max-w-md md:max-w-lg"><LogoAnimada className="w-full overflow-visible drop-shadow-[0_8px_22px_rgb(0_0_0/.45)]" /></h1>
          <m.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.9, duration: 0.8 }} className="mt-8 grid w-full justify-items-center md:mt-10">
            <p className="sobre-foto font-titulo text-[2rem] leading-tight font-medium text-balance sm:text-[2.75rem]">A pizza italiana na sua casa</p>
            <p className="sobre-foto mt-3 text-lg text-balance">Delivery e retirada, {HORARIO.dias.toLowerCase()}, {HORARIO.horas}</p>
            <div className="mt-8 flex justify-center gap-3 max-sm:w-full max-sm:flex-col">
              <Link to="/cardapio" className="botao">Fazer pedido</Link>
              <BotaoVidro href={linkZap}><WhatsApp />Falar no WhatsApp</BotaoVidro>
            </div>
            <p className="sobre-foto mt-6 flex items-center gap-2.5"><span aria-hidden className={`size-2.5 rounded-full ${aberta ? "bg-[#6fdc8c]" : "bg-ouro"}`} />{texto}</p>
          </m.div>
        </div>
      </section>

      <section className="mx-auto grid max-w-6xl items-center gap-x-16 gap-y-9 px-4 py-20 md:grid-cols-2 md:px-8 md:py-28">
        <m.div {...aparece()} className="aspect-4/3 overflow-hidden rounded-2xl"><Foto src={foto("1573821663912-569905455b1c", 1100, 825)} /></m.div>
        <m.div {...aparece(1)}>
          <h2 className="friso">Do forno para a sua mesa</h2>
          <p className="mt-5 max-w-prose text-cinza">Na Felicità a pizza vai até você. Escolha os sabores pelo site, receba em casa ou passe para retirar, e acerte o pagamento direto com a gente.</p>
          <ul className="mt-8 grid gap-x-6 gap-y-5 lg:grid-cols-2">{FATOS.map(([icone, frase]) => <li key={frase} className="flex items-center gap-3.5 leading-snug"><Redondo nome={icone} />{frase}</li>)}</ul>
          <Link to="/cardapio" className="borda mt-9">Ver cardápio</Link>
        </m.div>
      </section>

      <section className="relative grid min-h-112 [--color-acento:var(--color-ouro)] items-end overflow-hidden bg-noite text-white md:min-h-[42rem] md:items-center">
        <div className="absolute inset-0"><Foto src={foto("1520201163981-8cc95007dd2a", 1920, 1100)} className="max-md:object-[62%_50%]" /></div>
        <div aria-hidden className="absolute inset-0 bg-linear-to-t from-noite/90 via-noite/60 to-transparent md:bg-linear-to-r md:from-noite/90 md:via-noite/50" />
        <m.div {...aparece()} className="relative mx-auto w-full max-w-6xl px-4 py-12 md:px-8">
          <h2 className="max-w-md text-white text-5xl! md:text-7xl!">Hoje pede pizza</h2>
          <p className="mt-4 max-w-sm text-lg text-balance">Aberto de {HORARIO.dias.toLowerCase()}, {HORARIO.horas}.</p>
          <Link to="/cardapio" className="botao mt-7 bg-white! text-vinho!">Escolher a minha</Link>
        </m.div>
      </section>

      {destaques?.length !== 0 && (
      <section className="mx-auto max-w-6xl px-4 py-20 md:px-8 md:py-28">
        <div className="text-center"><h2 className="friso">Destaques do cardápio</h2><p className="mt-3 text-cinza">Alguns sabores para começar</p></div>
        {!destaques && <div className="mt-10 grid justify-items-center"><EsperaCardapio /></div>}
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-7 sm:max-lg:[&>:nth-child(3)]:hidden">{destaques?.map((i) => <Prato key={i.id} item={i} />)}</ul>
        <div className="mt-10 text-center"><Link to="/cardapio" className="borda">Ver cardápio completo</Link></div>
      </section>
      )}

      <section className="cheio bg-vinho px-4 py-20 md:px-8 md:py-24">
        <h2 className="friso text-center">Como pedir</h2>
        <ol className="mx-auto mt-10 grid max-w-5xl gap-10 md:mt-12 md:grid-cols-3">
          {PASSOS.map(([icone, titulo, frase], i) => <m.li key={titulo} {...aparece(i)} className="grid content-start justify-items-center text-center"><Redondo nome={icone} /><h3 className="mt-4">{titulo}</h3><p className="mt-1.5 max-w-xs text-balance text-cinza">{frase}</p></m.li>)}
        </ol>
      </section>

      <section id="onde" className="mx-auto grid max-w-6xl gap-x-16 md:scroll-mt-10 gap-y-10 px-4 py-20 md:grid-cols-2 md:px-8 md:py-28">
        <m.div {...aparece()}>
          <h2 className="friso">Delivery e retirada</h2>
          <p className="mt-5 text-cinza">Entregamos na sua casa, e a taxa é combinada pelo WhatsApp conforme o endereço. Se preferir buscar, estamos aqui:</p>
          <p className="mt-4 text-lg font-semibold">{RUA}<br />{BAIRRO}, {CIDADE}</p>
          <table className="mt-7 w-full text-left tabular-nums"><caption className="sr-only">Horário de funcionamento</caption><tbody>{SEMANA.map(([dia, horas]) => <tr key={dia} className="border-b border-linha"><th scope="row" className="py-3 font-normal">{dia}</th><td className={`py-3 text-right ${horas === "Fechado" ? "text-cinza" : "font-semibold"}`}>{horas}</td></tr>)}</tbody></table>
          <div className="mt-8 flex flex-wrap gap-3">
            <a href={`https://www.google.com/maps/dir/?api=1&destination=${LUGAR}`} target="_blank" rel="noreferrer" className="botao min-h-12! px-6!">Como chegar</a>
            <a href={linkZap} target="_blank" rel="noreferrer" className="borda"><WhatsApp />Falar no WhatsApp</a>
          </div>
        </m.div>
        <Mapa />
      </section>
    </>
  );
}

/** O mapa do Google é pesado: só carrega quando a pessoa chega perto dele, e não durante a abertura da página. */
function Mapa() {
  const caixa = useRef<HTMLDivElement>(null);
  const perto = useInView(caixa, { once: true, margin: "400px" });
  return (
    <div ref={caixa} className="h-96 overflow-hidden rounded-2xl bg-areia md:h-full">
      {/* shortcut: mapa pela busca, sem chave nem custo, num formato que o Google não documenta. Se parar, usar o código de "Compartilhar, Incorporar um mapa". */}
      {perto && <iframe src={`https://www.google.com/maps?q=${LUGAR}&hl=pt-BR&z=16&output=embed`} title={`Mapa: Pizzaria Felicità, ${ENDERECO}`} allowFullScreen className="size-full" />}
    </div>
  );
}
