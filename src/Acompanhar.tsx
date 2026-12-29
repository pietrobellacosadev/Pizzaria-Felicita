import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type ComponentProps, useEffect, useState } from "react";
import { useParams } from "react-router";
import { AVALIAR, WHATSAPP } from "../compartilhado/loja.ts";
import { type Etapa, etapa, formaDePagar, hora, mensagem, type Pedido, previsao, reais, recado } from "../compartilhado/pedido.ts";
import { api, useAcao, useVivo, zap } from "./api.ts";
import { comoInstalar } from "./aplicativo.ts";
import { useAvisos } from "./avisos.ts";
import { Cena } from "./Cenas.tsx";
import { Entrar } from "./Perfil.tsx";
import { useConta } from "./Site.tsx";
import { CHEGA, Enviar, Erro, Falha, Icone, WhatsApp } from "./ui.tsx";

export function Acompanhar() {
  const { numero } = useParams();
  const { eu, erroDaConta, recarregar } = useConta();
  return (
    <div className="mx-auto max-w-6xl px-4 pt-26 pb-36 md:px-8 md:pt-32">
      {eu ? <Andamento key={numero} numero={Number(numero)} /> : eu === null ? <div className="grid justify-items-center"><Entrar frase="É só para acompanhar o seu pedido." /></div>
        : erroDaConta ? <Falha erro={erroDaConta} tentar={recarregar} /> : <p role="status">Carregando…</p>}
    </div>
  );
}

const TITULOS: Record<Etapa, [entrega: string, retirada: string]> = {
  enviado: ["Pedido enviado", "Pedido enviado"],
  preparo: ["Está no forno", "Está no forno"],
  saiu: ["Está a caminho", "Está pronto"],
  entregue: ["Buon appetito!", "Buon appetito!"],
  cancelado: ["Pedido cancelado", "Pedido cancelado"],
};

function Andamento({ numero }: { numero: number }) {
  const { dados: p, erro: semRede, reler, setDados } = useVivo<Pedido>(`/pedidos/${numero}`);
  const { ocupado, erro, executar } = useAcao();
  const { recarregar } = useConta();
  const acabou = !!(p?.entregue_em || p?.cancelado_em);
  useEffect(() => { if (acabou) recarregar(); }, [acabou, recarregar]); // tira o atalho do pedido das outras telas
  if (!p) return semRede ? <Falha erro={semRede} tentar={reler} /> : <p role="status">Carregando…</p>;

  const onde = etapa(p), entrega = p.tipo === "entrega", andando = onde === "preparo" || (onde === "saiu" && entrega);
  const atrasou = andando && Date.now() > previsao(p) + 5 * 60_000;
  const semResposta = onde === "enviado" && Date.now() > p.criado_em + 10 * 60_000;
  const confirma = (feito: "recebi" | "avaliei") => executar(async () => setDados(await api(`/pedidos/${numero}/${feito}`, undefined, "PUT")));
  return (
    <div className="grid items-start gap-x-14 gap-y-10 lg:grid-cols-[1.35fr_1fr]">
      <section aria-label="Andamento do pedido" className="min-w-0">
        <div className="relative overflow-hidden rounded-3xl border border-ouro/60 bg-[radial-gradient(ellipse_at_50%_35%,#5a1a15,#240f0b_75%)]">
          <AnimatePresence initial={false} mode="popLayout"><m.div key={onde} initial={{ opacity: 0, x: 60 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -60 }} className="w-full"><Cena etapa={onde} entrega={entrega} numero={numero} /></m.div></AnimatePresence>
        </div>
        <div role="status"><m.div key={onde} {...CHEGA} className="mt-7 text-center">
          <p className="text-base text-cinza">Pedido nº {numero}</p>
          <h1 className="friso mt-1 text-[2.6rem]! sm:text-5xl!">{TITULOS[onde][entrega ? 0 : 1]}</h1>
          {atrasou ? <p className="mx-auto mt-4 max-w-md text-balance">Passou um pouco da hora prevista. Já deve estar {onde === "saiu" ? "chegando" : "terminando"}; se precisar, chame no WhatsApp.</p>
            : andando ? <p className="mt-4">{entrega ? "Chega" : "Fica pronto"} por volta das <strong className="block font-titulo text-5xl leading-tight font-semibold text-acento lining-nums">{hora(previsao(p))}</strong></p>
              : <p className="mx-auto mt-4 max-w-md text-balance">{semResposta ? "A pizzaria ainda não confirmou. Para garantir, envie o pedido pelo WhatsApp." : recado(p).texto}</p>}
        </m.div></div>
        {onde !== "cancelado" && <Caminho p={p} onde={onde} entrega={entrega} />}
        <div className="mx-auto mt-8 grid max-w-md gap-3">
          <Erro>{erro || (semRede && "Sem conexão: esta tela pode estar atrasada.")}</Erro>
          {onde === "saiu" && <form className="grid" onSubmit={(e) => (e.preventDefault(), confirma("recebi"))}><Enviar ocupado={ocupado} className="min-h-14! text-lg">{entrega ? "Recebi meu pedido" : "Já retirei"}</Enviar></form>}
          {onde === "entregue" && AVALIAR && <Avaliar p={p} ocupado={ocupado} avaliei={() => confirma("avaliei")} />}
          {(onde === "enviado" || onde === "preparo" || onde === "saiu") && <LigarAvisos texto="Quer saber de cada etapa sem ficar nesta tela?" />}
        </div>
      </section>

      <section aria-labelledby="t-itens" className="cartao lg:sticky lg:top-28">
        <h2 id="t-itens" className="text-3xl!">O que você pediu</h2>
        <ul className="mt-3 grid gap-1.5">{p.itens.map((i, n) => <li key={n} className="flex justify-between gap-4"><span>{i.qtd}x {i.nome}{i.obs && <span className="block text-base text-cinza wrap-anywhere">{i.obs}</span>}</span><span className="tabular-nums">{reais(i.preco * i.qtd)}</span></li>)}</ul>
        <p className="mt-3 flex justify-between gap-4 border-t border-linha pt-3 text-lg font-semibold"><span>Total{entrega && <span className="text-base font-normal text-cinza"> + entrega</span>}</span><span className="tabular-nums">{reais(p.total)}</span></p>
        <p className="mt-1 text-base text-cinza">{p.endereco || "Retirada no local"}. {formaDePagar(p)}.</p>
        <a href={zap(WHATSAPP, onde === "enviado" ? mensagem(p) : `Olá! É sobre o pedido nº ${numero}.`)} target="_blank" rel="noreferrer" className="vazado mt-4 w-full text-confirma"><WhatsApp />{onde === "enviado" ? "Enviar de novo no WhatsApp" : "Falar com a pizzaria"}</a>
      </section>
    </div>
  );
}

/** As quatro paradas. O traço entre elas enche conforme o pedido anda. */
function Caminho({ p, onde, entrega }: { p: Pedido; onde: Etapa; entrega: boolean }) {
  const paradas: { nome: string; icone: ComponentProps<typeof Icone>["nome"]; em: number | null }[] = [
    { nome: "Enviado", icone: "comanda", em: p.criado_em },
    { nome: "Preparo", icone: "fogo", em: p.aceito_em },
    entrega ? { nome: "Entrega", icone: "moto", em: p.saiu_em } : { nome: "Pronto", icone: "sacola", em: p.saiu_em },
    { nome: entrega ? "Chegou" : "Retirado", icone: "pizza", em: p.entregue_em },
  ];
  const atual = ["enviado", "preparo", "saiu", "entregue"].indexOf(onde);
  return (
    <ol className="mx-auto mt-9 grid max-w-lg grid-cols-4">
      {paradas.map(({ nome, icone, em }, i) => (
        <li key={nome} aria-current={i === atual ? "step" : undefined} className="relative grid content-start justify-items-center text-center">
          {i > 0 && <span aria-hidden className="absolute top-6 right-[calc(50%+1.5rem)] h-1 w-[calc(100%-3rem)] -translate-y-1/2 bg-tinta/15"><m.span initial={false} animate={{ scaleX: i <= atual ? 1 : 0 }} transition={{ duration: 0.9 }} className="block size-full origin-left bg-ouro" /></span>}
          <span className={`relative grid size-12 place-items-center rounded-full border-2 transition-colors duration-700 ${i < atual || onde === "entregue" ? "border-ouro bg-verde text-creme" : i === atual ? "border-ouro bg-vinho text-creme" : "border-linha bg-papel text-cinza"}`}>
            {i === atual && onde !== "entregue" && <span aria-hidden className="pulsa absolute inset-0 -z-1" />}<Icone nome={icone} className="size-6" />
          </span>
          <span className={`mt-2 text-base leading-tight ${i === atual ? "font-semibold" : i > atual ? "text-cinza" : ""}`}>{nome}</span>
          <span className="text-base leading-tight text-cinza tabular-nums">{em ? hora(em) : <span className="sr-only">ainda não</span>}</span>
        </li>
      ))}
    </ol>
  );
}

/** O Google não conta para o site se a avaliação foi feita: quem diz é a pessoa, ao voltar de lá. */
function Avaliar({ p, ocupado, avaliei }: { p: Pedido; ocupado: boolean; avaliei: () => void }) {
  const [foi, setFoi] = useState(false);
  if (p.avaliado_em) return <p className="cartao text-center">Sua avaliação ajuda muito. Grazie mille!</p>;
  return (
    <div className="cartao grid justify-items-center gap-3 text-center">
      <p className="text-balance">Conte no Google como foi. É rápido e ajuda outras pessoas a nos encontrar.</p>
      <a href={AVALIAR} target="_blank" rel="noreferrer" onClick={() => setFoi(true)} className={foi ? "vazado w-full" : "botao w-full"}>Avaliar no Google</a>
      {foi && <button type="button" disabled={ocupado} onClick={avaliei} className="botao zap w-full">Já avaliei</button>}
    </div>
  );
}

/** O convite para ligar as notificações, igual para o cliente e para a pizzaria. */
export function LigarAvisos({ texto }: { texto: string }) {
  const { avisos, pede } = useAvisos();
  const { ocupado, erro, executar } = useAcao();
  if (avisos === "nao") return import.meta.env.DEV ? <p className="text-center text-base text-cinza">No teste não há notificações: elas funcionam no site publicado.</p> : null;
  if (avisos === "ligados") return <p className="flex items-center justify-center gap-2 text-base text-confirma"><Icone nome="sino" />Notificações ligadas neste aparelho</p>;
  return (
    <div className="cartao grid justify-items-center gap-3 text-center">
      <p className="text-balance">{texto}</p>
      {avisos === "instalar" ? <p className="text-base text-cinza">No iPhone e no iPad, as notificações chegam com o app instalado. {comoInstalar}</p>
        : avisos === "negados" ? <p className="text-base text-cinza">As notificações estão bloqueadas para este site. Para ligar, abra as configurações do navegador e permita.</p>
          : <button type="button" disabled={ocupado} onClick={() => executar(pede)} className="vazado w-full"><Icone nome="sino" />{ocupado ? "Ligando…" : "Ligar notificações"}</button>}
      <Erro>{erro}</Erro>
    </div>
  );
}
