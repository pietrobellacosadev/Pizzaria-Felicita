import { SegmentedControl } from "glisse";
import { AnimatePresence, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { type FormEvent, useState } from "react";
import { Link, useNavigate } from "react-router";
import { ENDERECO, LUGAR, WHATSAPP } from "../compartilhado/loja.ts";
import { mensagem, type Pagamento, PAGAMENTOS, type Pedido as TipoPedido, reais, telefone } from "../compartilhado/pedido.ts";
import { api, centavos, type Eu, useAcao, zap } from "./api.ts";
import { atualizaCardapio, useCardapio } from "./cardapio.ts";
import { esvazia, LIMITE, soEstas, mudaQtd, useCarrinho } from "./carrinho.ts";
import { Entrar, FormEndereco, linhaDoEndereco } from "./Perfil.tsx";
import { useConta } from "./Site.tsx";
import { Campo, Erro, Enviar, EsperaCardapio, Estica, Falha, Foto, Quantidade, Topo, useSituacao, WhatsApp } from "./ui.tsx";

export function Pedido() {
  const { eu, erroDaConta, recarregar } = useConta();
  const { linhas, total, sumiram } = useCarrinho();
  const { secoes } = useCardapio();
  const parado = useReducedMotion();
  return (
    <>
      <Topo titulo="Seu pedido" />
      <div className="mx-auto max-w-6xl px-4 pt-8 pb-36 md:px-8 md:pt-12">
      {sumiram > 0 && <div role="status" className="cartao mb-8 flex flex-wrap items-center justify-between gap-x-6 gap-y-2"><p>{sumiram === 1 ? "Um item do seu pedido esgotou ou saiu do cardápio, e foi tirado do total." : `${sumiram} itens do seu pedido esgotaram ou saíram do cardápio, e foram tirados do total.`}</p><button type="button" className="texto" onClick={() => soEstas(linhas)}>Entendi</button></div>}
      {!secoes ? <EsperaCardapio /> : !linhas.length ? <div className="grid justify-items-start gap-6"><p>Ainda não tem nada aqui. Escolha uma pizza para começar.</p><Link to="/cardapio" className="botao">Ver cardápio</Link></div> : (
        <div className="grid items-start gap-x-20 gap-y-12 lg:grid-cols-2">
          <section aria-label="Itens" className="lg:sticky lg:top-28">
            <ul>
              <AnimatePresence initial={false}>
              {linhas.map(({ linha, item }) => (
                <m.li key={`${linha.id} ${linha.obs}`} exit={{ opacity: 0, height: 0, paddingBlock: 0, overflow: "hidden" }} transition={{ duration: parado ? 0 : 0.3 }} className="grid grid-cols-[4.5rem_1fr_auto] items-center gap-x-4 gap-y-2 border-b border-linha py-4">
                  <span className="aspect-square overflow-hidden rounded-xl"><Foto src={item.foto} /></span>
                  <div className="min-w-0"><h2 className="font-sans text-lg! leading-snug! font-semibold!">{item.nome}</h2>{linha.obs && <p className="text-base leading-tight text-cinza wrap-anywhere">{linha.obs}</p>}<p className="mt-1 font-semibold tabular-nums">{reais(item.preco * linha.qtd)}</p></div>
                  <Quantidade min={0} max={LIMITE} qtd={linha.qtd} nome={item.nome} aoMudar={(n) => mudaQtd(linha, n)} />
                </m.li>
              ))}
              </AnimatePresence>
            </ul>
            <p className="mt-5 flex justify-between text-2xl font-semibold"><span>Total</span><span className="tabular-nums">{reais(total)}</span></p>
            <Link to="/cardapio" className="texto mt-2">Escolher mais</Link>
          </section>
          {eu ? <Fechar eu={eu} /> : eu === null ? <Entrar titulo="h2" frase="É só para fechar o pedido. O que você escolheu continua guardado." /> : erroDaConta ? <Falha erro={erroDaConta} tentar={recarregar} /> : <p role="status">Carregando…</p>}
        </div>
      )}
      </div>
    </>
  );
}

const INICIO = { email: "", tipo: "entrega", pagamento: "pix" as Pagamento, troco: "", escolhido: undefined as number | undefined };
let escolhas = INICIO; // fora da tela, para "Escolher mais" e "Alterar" não apagarem o que já foi marcado

function Fechar({ eu }: { eu: Eu }) {
  const { linhas, total } = useCarrinho();
  const { ocupado, erro, executar } = useAcao();
  const ir = useNavigate();
  const { recarregar } = useConta();
  const [{ tipo, pagamento, troco, escolhido }, setEscolhas] = useState(escolhas.email === eu.email ? escolhas : { ...INICIO, email: eu.email });
  const muda = (m: Partial<typeof INICIO>) => setEscolhas((a) => (escolhas = { ...a, ...m }));
  const [novo, setNovo] = useState(false);
  const { aberta, texto } = useSituacao();
  const entrega = tipo === "entrega", formEndereco = novo || !eu.enderecos.length;
  const endereco = escolhido ? eu.enderecos.find((x) => x.id === escolhido) : eu.enderecos[0]; // o primeiro é o último usado
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    executar(async () => {
      const paraTroco = pagamento === "dinheiro" ? centavos(troco) : null;
      if (Number.isNaN(paraTroco)) throw new Error("Troco: digite um valor como 100,00, ou deixe vazio.");
      const p = await api<TipoPedido>("/pedidos", { tipo, endereco_id: entrega ? endereco?.id : null, pagamento, troco: paraTroco, total, itens: linhas.map((l) => l.linha) }).catch(async (e) => {
        await atualizaCardapio(); // a recusa pode ser por preço ou item que mudou: a tela já mostra o novo
        throw e;
      });
      esvazia();
      escolhas = INICIO;
      ir(`/pedido/${p.numero}`, { replace: true });
      recarregar();
      // Na mesma aba: aberto em outra depois da espera, o navegador bloquearia. O Voltar cai na tela de acompanhar.
      location.assign(zap(WHATSAPP, mensagem(p)));
    });
  };
  return (
    <div className="grid min-w-0 gap-9">
      <p className="flex flex-wrap items-center justify-between gap-x-4 border-b border-linha pb-2"><span><strong className="font-semibold">{eu.nome}</strong>, <span className="tabular-nums">{telefone(eu.telefone)}</span></span><Link to="/perfil" className="texto">Alterar</Link></p>
      <section aria-labelledby="t-receber" className="@container grid gap-4">
        <h2 id="t-receber" className="text-3xl!">Como quer receber</h2>
        <SegmentedControl aria-labelledby="t-receber" className="escolha" value={tipo} onValueChange={(tipo) => muda({ tipo })} items={[{ value: "entrega", label: "Entrega" }, { value: "retirada", label: "Vou retirar" }]} />
        <Estica className="space-y-4">{!entrega ? <p>Retire em <a href={`https://www.google.com/maps/dir/?api=1&destination=${LUGAR}`} target="_blank" rel="noreferrer" className="font-semibold underline underline-offset-4">{ENDERECO}</a>. A pizzaria diz o horário quando aceitar o pedido.</p> : (
          <>
            {eu.enderecos.length > 0 && (
              <div role="radiogroup" aria-label="Endereço da entrega" className="grid gap-3">
                {eu.enderecos.map((x) => (
                  <label key={x.id} className="opcao"><input type="radio" name="endereco" checked={x === endereco} onChange={() => (muda({ escolhido: x.id }), setNovo(false))} className="size-5 shrink-0 accent-confirma" /><span><span className="block font-semibold">{linhaDoEndereco(x)}</span><span className="text-base text-cinza">{x.bairro}, {x.cidade}</span></span></label>
                ))}
              </div>
            )}
            {formEndereco ? <FormEndereco aoSalvar={(id) => (muda({ escolhido: id }), setNovo(false))} aoVoltar={eu.enderecos.length ? () => setNovo(false) : undefined} />
              : <button type="button" className="texto justify-self-start" onClick={() => setNovo(true)}>Entregar em outro endereço</button>}
            <p className="text-base text-cinza">A taxa de entrega é combinada pelo WhatsApp.</p>
          </>
        )}</Estica>
      </section>
      <form onSubmit={enviar} className="@container grid gap-4">
        <h2 id="t-pagar" className="text-3xl!">Como vai pagar</h2>
        <SegmentedControl aria-labelledby="t-pagar" className="escolha" value={pagamento} onValueChange={(v) => muda({ pagamento: v as Pagamento })} items={Object.entries(PAGAMENTOS).map(([value, label]) => ({ value, label }))} />
        <Estica className="space-y-4">
        {pagamento === "dinheiro" && <Campo nome="Troco para quanto?" value={troco} onChange={(e) => muda({ troco: e.target.value })} inputMode="decimal" placeholder="Deixe vazio se não precisa" />}
        <p className="text-base text-cinza">Nada é cobrado pelo site. Você acerta direto com a pizzaria.</p>
        <Erro>{erro}</Erro>
        {!aberta && <p className="cartao">Estamos fechados. {texto}, e seu pedido fica guardado até lá.{import.meta.env.DEV && " (No teste dá para enviar assim mesmo.)"}</p>}
        {entrega && formEndereco && <p role="status" className="cartao">Salve o endereço da entrega para poder enviar.</p>}
        {entrega && !formEndereco && !endereco && <Erro>O endereço escolhido não apareceu na lista. Marque outro ou <button type="button" className="underline underline-offset-4" onClick={recarregar}>atualize a lista</button>.</Erro>}
        </Estica>
        <Enviar ocupado={ocupado} disabled={(!aberta && !import.meta.env.DEV) || (entrega && (formEndereco || !endereco))} className="zap min-h-14! text-lg"><WhatsApp />Enviar pelo WhatsApp</Enviar>
        <p className="text-center text-base text-balance text-cinza">O WhatsApp abre com o pedido pronto. Toque em enviar e, na volta, acompanhe cada etapa por aqui.</p>
      </form>
    </div>
  );
}
