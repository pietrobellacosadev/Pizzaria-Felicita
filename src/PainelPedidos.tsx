import { Dialog, Menu } from "glisse";
import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { type FormEvent, useState } from "react";
import { type Etapa, etapa, formaDePagar, hora, manchete, mensagemAoCliente, type Pedido, previsao, reais, telefone } from "../compartilhado/pedido.ts";
import { LigarAvisos } from "./Acompanhar.tsx";
import { api, useAcao, useVivo, zap } from "./api.ts";
import { quando } from "./Perfil.tsx";
import { CHEGA, Enviar, Erro, Falha, Icone, WhatsApp } from "./ui.tsx";

type Passo = (p: Pedido, corpo: { etapa: Etapa; volta?: true; preparo?: number; entrega?: number }) => Promise<void>;
const GRUPOS: { etapa: Etapa; titulo: string; vazio?: string }[] = [
  { etapa: "enviado", titulo: "Novos", vazio: "Nenhum pedido novo. Esta lista se atualiza sozinha." },
  { etapa: "preparo", titulo: "Em preparo" },
  { etapa: "saiu", titulo: "Na rua ou prontos" },
];

export function PainelPedidos() {
  const { dados: pedidos, erro: semRede, reler, setDados } = useVivo<Pedido[]>("/painel/pedidos");
  const [avisar, setAvisar] = useState<Pedido>();
  const [cancelar, setCancelar] = useState<Pedido>();
  const [confirma, setConfirma] = useState(false);
  const { ocupado, erro, setErro, executar } = useAcao();
  if (!pedidos) return semRede ? <Falha erro={semRede} tentar={reler} /> : <p role="status">Carregando os pedidos…</p>;

  const passo: Passo = (p, corpo) => executar(async () => {
    try {
      const novo = await api<Pedido>(`/painel/pedidos/${p.numero}`, corpo, "PUT");
      setDados((lista) => lista?.map((x) => (x.numero === novo.numero ? novo : x)));
      setAvisar((corpo.volta && corpo.etapa !== "cancelado") || novo.entregue_em ? undefined : novo);
    } catch (e) {
      reler(); // outro aparelho da pizzaria ou o próprio cliente pode ter andado com ele
      throw e;
    }
  });
  const cartao = (p: Pedido) => <m.li key={p.numero} layout="position" {...CHEGA} exit={{ opacity: 0 }}><Cartao p={p} ocupado={ocupado} passo={passo} cancelar={() => (setCancelar(p), setConfirma(true))} /></m.li>;
  const fim = pedidos.filter((p) => ["entregue", "cancelado"].includes(etapa(p)));
  return (
    <>
      <div className="max-w-md"><LigarAvisos texto="Quer receber um aviso neste aparelho a cada pedido novo?" /></div>
      {(erro || semRede) && <div className="fixed inset-x-4 top-20 z-40 mx-auto max-w-md"><Erro>{erro || "Sem conexão: esta lista pode estar atrasada."}{erro && <button type="button" className="ml-2 underline underline-offset-4" onClick={() => setErro("")}>Fechar</button>}</Erro></div>}
      {GRUPOS.map(({ etapa: e, titulo, vazio }) => {
        const lista = pedidos.filter((p) => etapa(p) === e).reverse(); // o que espera há mais tempo vem primeiro
        return (!!lista.length || vazio) && (
          <section key={e} aria-label={titulo} className="mt-9">
            <h2 className="text-3xl!">{titulo}{!!lista.length && ` (${lista.length})`}</h2>
            {!lista.length && <p className="mt-2 text-cinza">{vazio}</p>}
            <ul className="mt-4 grid items-start gap-4 md:grid-cols-2"><AnimatePresence initial={false}>{lista.map(cartao)}</AnimatePresence></ul>
          </section>
        );
      })}
      {!!fim.length && <details className="mt-9"><summary className="cursor-pointer font-titulo text-3xl font-semibold text-acento">Concluídos ({fim.length})</summary><ul className="mt-4 grid items-start gap-4 md:grid-cols-2">{fim.map(cartao)}</ul></details>}

      <AnimatePresence>
        {avisar && (
          <m.div key={`${avisar.numero} ${etapa(avisar)}`} {...CHEGA} exit={{ opacity: 0, y: 14 }} role="status" className="cartao fixed inset-x-4 bottom-[calc(max(0.75rem,env(safe-area-inset-bottom))+4.75rem)] z-30 mx-auto grid max-w-md gap-3 border-ouro! shadow-xl shadow-black/30 md:bottom-8">
            <p><strong className="block">{manchete(avisar)}</strong>Se o cliente ligou as notificações, já foi avisado. Avisar também pelo WhatsApp?</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" className="vazado px-5! text-base!" onClick={() => setAvisar(undefined)}>Fechar</button>
              <a href={zap(avisar.telefone, mensagemAoCliente(avisar, location.origin))} target="_blank" rel="noreferrer" onClick={() => setAvisar(undefined)} className="botao zap min-h-12! flex-1 px-4! text-base! whitespace-nowrap"><WhatsApp />Avisar no WhatsApp</a>
            </div>
          </m.div>
        )}
      </AnimatePresence>
      <Dialog className="ajuda" open={confirma} onOpenChange={setConfirma} title={`Cancelar o pedido nº ${cancelar?.numero}?`} description="O cliente é avisado de que a pizzaria não pôde seguir com ele." actions={
        <>
          <button type="button" className="vazado flex-1 text-base!" onClick={() => setConfirma(false)}>Voltar</button>
          <button type="button" className="botao min-h-12! flex-1 text-base!" onClick={() => (setConfirma(false), passo(cancelar!, { etapa: "cancelado" }))}>Sim, cancelar</button>
        </>
      } />
    </>
  );
}

function Cartao({ p, ocupado, passo, cancelar }: { p: Pedido; ocupado: boolean; passo: Passo; cancelar: () => void }) {
  const onde = etapa(p), entrega = p.tipo === "entrega", correndo = onde === "preparo" || (onde === "saiu" && entrega);
  const atrasado = correndo && Date.now() > previsao(p), deOutroDia = Date.now() - p.criado_em > 12 * 3_600_000; // o que ficou em aberto continua na lista
  return (
    <article className="cartao grid gap-3" aria-label={`Pedido nº ${p.numero}`}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="font-titulo text-2xl font-semibold lining-nums">Nº {p.numero} · {entrega ? "Entrega" : "Retirada"}</h3>
          <p className="text-base text-cinza">{deOutroDia ? <strong className="text-acento">Pedido de {quando(p.criado_em)}</strong> : <>Pedido às {hora(p.criado_em)}</>}{correndo && !deOutroDia && <>, previsto para <strong className={atrasado ? "text-acento" : "text-tinta"}>{hora(previsao(p))}{atrasado && " (atrasado)"}</strong></>}</p>
        </div>
        {!p.avaliado_em && (
          <Menu className="opcoes" align="end" aria-label={`Opções do pedido nº ${p.numero}`} items={[
            ...(onde === "enviado" ? [] : [{ label: onde === "cancelado" ? "Desfazer cancelamento" : "Voltar uma etapa", icon: <Icone nome="sobe" />, disabled: ocupado, onSelect: () => void passo(p, { etapa: onde, volta: true }) }]),
            ...(onde === "cancelado" || onde === "entregue" ? [] : [{ label: onde === "enviado" ? "Recusar pedido" : "Cancelar pedido", icon: <Icone nome="fechar" />, destructive: true, disabled: ocupado, onSelect: cancelar }]),
          ]} />
        )}
      </div>
      <ul className="grid gap-1 border-y border-linha py-3">{p.itens.map((i, n) => <li key={n} className="wrap-anywhere"><strong>{i.qtd}x</strong> {i.nome}{i.obs && <span className="block font-semibold text-acento">{i.obs}</span>}</li>)}</ul>
      <div className="text-base wrap-anywhere">
        <p><strong>{reais(p.total)}</strong>{entrega && " + entrega"} · {formaDePagar(p)}</p>
        {entrega && <p>{p.endereco}</p>}
        <a href={zap(p.telefone, mensagemAoCliente(p, location.origin))} target="_blank" rel="noreferrer" className="texto gap-2 text-confirma"><WhatsApp />{p.nome}, {telefone(p.telefone)}</a>
      </div>
      {onde === "enviado" && <Aceitar p={p} ocupado={ocupado} passo={passo} />}
      {onde === "preparo" && <button type="button" disabled={ocupado} className="botao" onClick={() => passo(p, { etapa: "saiu" })}><Icone nome={entrega ? "moto" : "sacola"} />{entrega ? "Saiu para entrega" : "Pronto para retirar"}</button>}
      {onde === "saiu" && <button type="button" disabled={ocupado} className="vazado" onClick={() => passo(p, { etapa: "entregue" })}>{entrega ? "Marcar como entregue" : "Marcar como retirado"}</button>}
      {onde === "entregue" && <p className="text-base text-confirma">{entrega ? "Entregue" : "Retirado"} às {hora(p.entregue_em!)}{p.avaliado_em && ", e o cliente avaliou"}</p>}
      {onde === "cancelado" && <p className="text-base text-acento">Cancelado às {hora(p.cancelado_em!)}</p>}
    </article>
  );
}

/** O último tempo usado vale de ponto de partida: numa noite cheia, todos os pedidos demoram parecido. */
const TEMPOS = "felicita:tempos";
function lembrados(): { preparo: number; entrega: number } {
  try { return { preparo: 40, entrega: 20, ...JSON.parse(localStorage.getItem(TEMPOS) ?? "{}") }; } catch { return { preparo: 40, entrega: 20 }; }
}
function Aceitar({ p, ocupado, passo }: { p: Pedido; ocupado: boolean; passo: Passo }) {
  const [mexido, setTempos] = useState<ReturnType<typeof lembrados>>();
  const tempos = mexido ?? lembrados(); // relido a cada vez: quem já esperava na lista também pega o último tempo usado
  const aceita = (e: FormEvent) => {
    e.preventDefault();
    try { localStorage.setItem(TEMPOS, JSON.stringify(tempos)); } catch {}
    passo(p, { etapa: "preparo", ...tempos });
  };
  return (
    <form onSubmit={aceita} className="grid gap-3">
      <div className="flex flex-wrap gap-x-4 gap-y-3">
        <Minutos nome="Preparo" valor={tempos.preparo} aoMudar={(preparo) => setTempos({ ...tempos, preparo })} />
        {p.tipo === "entrega" && <Minutos nome="Entrega" valor={tempos.entrega} aoMudar={(entrega) => setTempos({ ...tempos, entrega })} />}
      </div>
      <Enviar ocupado={ocupado} className="zap">Aceitar pedido</Enviar>
    </form>
  );
}
function Minutos({ nome, valor, aoMudar }: { nome: string; valor: number; aoMudar: (n: number) => void }) {
  const botao = "grid size-11 place-items-center rounded-full transition hover:bg-tinta/8 active:scale-85 disabled:opacity-30";
  return (
    <div role="group" aria-label={`Tempo de ${nome.toLowerCase()}`}>
      <p className="text-base font-medium">{nome}</p>
      <div className="mt-1 inline-flex items-center rounded-full border border-tinta/25">
        <button type="button" className={botao} aria-label="5 minutos a menos" disabled={valor <= 5} onClick={() => aoMudar(valor - 5)}><Icone nome="menos" /></button>
        <output className="min-w-14 text-center font-semibold tabular-nums">{valor} min</output>
        <button type="button" className={botao} aria-label="5 minutos a mais" disabled={valor >= 240} onClick={() => aoMudar(valor + 5)}><Icone nome="mais" /></button>
      </div>
    </div>
  );
}
