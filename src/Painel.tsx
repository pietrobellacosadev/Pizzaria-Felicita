import { Dialog, Menu, SegmentedControl, Sheet, Switch } from "glisse";
import { type ChangeEvent, type FormEvent, useEffect, useState } from "react";
import type { Item, Secao } from "../compartilhado/cardapio.ts";
import { reais } from "../compartilhado/pedido.ts";
import { api, centavos, useAcao } from "./api.ts";
import { atualizaCardapio, useCardapio } from "./cardapio.ts";
import { PainelPedidos } from "./PainelPedidos.tsx";
import { Entrar } from "./Perfil.tsx";
import { useConta } from "./Site.tsx";
import { Campo, Erro, Enviar, EsperaCardapio, Falha, Foto, Icone, Topo } from "./ui.tsx";

type Ficha = { tipo: "secao"; secao?: Secao } | { tipo: "item"; secao: Secao; item?: Item };
type Apagar = { rota: string; nome: string; aviso: string };

export function Painel() {
  const { eu, erroDaConta, recarregar } = useConta();
  const [aba, setAba] = useState("pedidos");
  // Tocou na notificação com o painel já aberto. Com uma ficha aberta fica onde está: trocar de aba jogaria fora o que foi digitado.
  useEffect(() => {
    const ouve = (e: MessageEvent) => e.data === "abrir" && !document.querySelector("dialog[open]") && setAba("pedidos");
    const sw = navigator.serviceWorker as ServiceWorkerContainer | undefined;
    sw?.addEventListener("message", ouve);
    return () => sw?.removeEventListener("message", ouve);
  }, []);
  return (
    <>
      <Topo titulo="Painel" />
      <div className="mx-auto max-w-6xl px-4 pt-6 pb-36 md:px-8">
        {eu?.equipe ? (
          <>
            <div className="@container mb-8 max-w-md"><SegmentedControl aria-label="Parte do painel" className="escolha" value={aba} onValueChange={setAba} items={[{ value: "pedidos", label: "Pedidos" }, { value: "cardapio", label: "Cardápio" }]} /></div>
            {aba === "pedidos" ? <PainelPedidos /> : <Editor />}
          </>
        ) : eu ? <p>Esta parte é só da pizzaria. Você entrou como <strong className="wrap-anywhere">{eu.email}</strong>.</p>
          : eu === null ? <Entrar titulo="h2" frase="Use o Google ou o e-mail e a senha da pizzaria." /> : erroDaConta ? <Falha erro={erroDaConta} tentar={recarregar} /> : <p role="status">Carregando…</p>}
      </div>
    </>
  );
}

function Editor() {
  const { secoes, erro: desatualizado } = useCardapio();
  const { ocupado, erro, setErro, executar } = useAcao();
  const [ficha, setFicha] = useState<Ficha>();
  const [aberta, setAberta] = useState(false); // a ficha continua na folha enquanto ela desce
  const [apagar, setApagar] = useState<Apagar>();
  const [confirma, setConfirma] = useState(false);
  if (!secoes) return <EsperaCardapio />;

  const abre = (f: Ficha) => (setErro(""), setFicha(f), setAberta(true));
  const pede = (a: Apagar) => (setApagar(a), setConfirma(true));
  const grava = (rota: string, corpo: unknown, metodo = "PUT") => executar(async () => { await api(`/painel/${rota}`, corpo, metodo).finally(atualizaCardapio); });
  /** Subir, descer, editar e apagar valem igual para seções e itens. */
  const opcoes = (tabela: "secoes" | "itens", lista: { id: number }[], n: number, editar: () => void, apaga: () => void) => {
    const troca = (com: number) => grava(`${tabela}/ordem`, { ids: lista.with(n, lista[com]).with(com, lista[n]).map((x) => x.id) });
    return [
      { label: tabela === "secoes" ? "Mudar o nome" : "Editar", icon: <Icone nome="lapis" />, onSelect: editar },
      { label: "Subir", icon: <Icone nome="sobe" />, disabled: !n || ocupado, onSelect: () => troca(n - 1) },
      { label: "Descer", icon: <Icone nome="desce" />, disabled: n === lista.length - 1 || ocupado, onSelect: () => troca(n + 1) },
      { label: "Apagar", icon: <Icone nome="lixo" />, destructive: true, onSelect: apaga },
    ];
  };
  return (
    <>
      <p className="max-w-prose text-cinza">O que você muda aqui aparece na hora para os clientes. Os três primeiros itens da primeira seção são os destaques da página inicial.</p>
      {(erro || desatualizado) && <div className="fixed inset-x-4 top-20 z-40 mx-auto max-w-md"><Erro>{erro || <>Esta lista não atualizou. <button type="button" className="underline underline-offset-4" onClick={atualizaCardapio}>Tentar de novo</button></>}</Erro></div>}
      {secoes.map((s, n) => (
        <section key={s.id} aria-label={s.nome} className="mt-10 max-w-4xl">
          <div className="flex items-center justify-between gap-4 border-b border-linha pb-3">
            <h2 className="min-w-0 text-3xl! wrap-anywhere">{s.nome}</h2>
            <Menu className="opcoes" align="end" aria-label={`Opções da seção ${s.nome}`} items={opcoes("secoes", secoes, n, () => abre({ tipo: "secao", secao: s }), () => pede({ rota: `secoes/${s.id}`, nome: s.nome, aviso: `${s.itens.length > 1 ? `Os ${s.itens.length} itens dela saem junto. ` : s.itens.length ? "O item dela sai junto. " : ""}Não dá para desfazer.` }))} />
          </div>
          <ul>
            {s.itens.map((i, m) => (
              <li key={i.id} className="flex items-center gap-3 border-b border-linha py-3 sm:gap-4">
                <button type="button" onClick={() => abre({ tipo: "item", secao: s, item: i })} aria-label={`Editar ${i.nome}`} className="flex min-w-0 flex-1 items-center gap-3 rounded-xl text-left sm:gap-4">
                  <span className={`size-16 shrink-0 overflow-hidden rounded-xl ${i.esgotado ? "opacity-45 grayscale" : ""}`}><Foto key={i.foto} src={i.foto} /></span>
                  <span className="min-w-0"><span className="block leading-snug font-semibold wrap-anywhere">{i.nome}</span><span className="tabular-nums text-cinza">{reais(i.preco)}{i.esgotado && ", esgotado"}</span></span>
                </button>
                <Switch checked={!i.esgotado} aria-label={`${i.nome} à venda`} onCheckedChange={(v) => grava(`itens/${i.id}/esgotado`, { esgotado: !v })} />
                <Menu className="opcoes" align="end" aria-label={`Opções de ${i.nome}`} items={opcoes("itens", s.itens, m, () => abre({ tipo: "item", secao: s, item: i }), () => pede({ rota: `itens/${i.id}`, nome: i.nome, aviso: "Não dá para desfazer. Se for só por hoje, desligue a chave para marcar como esgotado." }))} />
              </li>
            ))}
          </ul>
          <button type="button" className="texto mt-2 gap-2 text-left text-acento" onClick={() => abre({ tipo: "item", secao: s })}><Icone nome="mais" className="size-5 shrink-0" />Adicionar item em {s.nome}</button>
        </section>
      ))}
      <button type="button" className="borda mt-12" onClick={() => abre({ tipo: "secao" })}><Icone nome="mais" />Nova seção</button>

      {/* Um toque fora não pode jogar fora o que foi digitado: fecha só no Voltar. */}
      <Sheet open={aberta} onOpenChange={setAberta} dismissible={false} closeButton={false} aria-label={ficha?.tipo === "item" ? "Item" : "Seção"}>
        {ficha?.tipo === "secao" && <FormSecao key={`${ficha.secao?.id} ${aberta}`} secao={ficha.secao} aoFechar={() => setAberta(false)} />}
        {ficha?.tipo === "item" && <FormItem key={`${ficha.item?.id} ${ficha.secao.id} ${aberta}`} secoes={secoes} secao={ficha.secao} item={ficha.item} aoFechar={() => setAberta(false)} />}
      </Sheet>
      <Dialog className="ajuda" open={confirma} onOpenChange={setConfirma} title={`Apagar ${apagar?.nome}?`} description={apagar?.aviso} actions={
        <>
          <button type="button" className="vazado flex-1 text-base!" onClick={() => setConfirma(false)}>Voltar</button>
          <button type="button" className="botao min-h-12! flex-1 text-base!" onClick={() => (setConfirma(false), grava(apagar!.rota, undefined, "DELETE"))}>Apagar</button>
        </>
      } />
    </>
  );
}

const Botoes = ({ ocupado, aoFechar }: { ocupado: boolean; aoFechar: () => void }) => (
  <div className="flex gap-3"><button type="button" className="vazado" onClick={aoFechar}>Voltar</button><Enviar ocupado={ocupado} className="min-h-12! flex-1">Salvar</Enviar></div>
);

function FormSecao({ secao, aoFechar }: { secao?: Secao; aoFechar: () => void }) {
  const { ocupado, erro, executar } = useAcao();
  const [nome, setNome] = useState(secao?.nome ?? "");
  const salvar = (e: FormEvent) => (e.preventDefault(), executar(async () => {
    await api(`/painel/secoes${secao ? `/${secao.id}` : ""}`, { nome }, secao ? "PUT" : "POST");
    await atualizaCardapio();
    aoFechar();
  }));
  return (
    <form onSubmit={salvar} className="grid gap-5 pt-4 pb-2 sm:px-4 sm:pb-4">
      <h2 className="text-3xl!">{secao ? "Mudar o nome" : "Nova seção"}</h2>
      <Campo nome="Nome da seção" value={nome} onChange={(e) => setNome(e.target.value)} required maxLength={40} autoFocus placeholder="Ex.: Pizzas doces" />
      <Erro>{erro}</Erro>
      <Botoes ocupado={ocupado} aoFechar={aoFechar} />
    </form>
  );
}

function FormItem({ secoes, secao, item, aoFechar }: { secoes: Secao[]; secao: Secao; item?: Item; aoFechar: () => void }) {
  const { ocupado, erro, executar } = useAcao();
  const [foto, setFoto] = useState(item?.foto ?? "");
  const salvar = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const d = new FormData(e.currentTarget);
    executar(async () => {
      const preco = centavos(String(d.get("preco")));
      if (!preco) throw new Error("Preço: digite um valor como 52,00.");
      await api(`/painel/itens${item ? `/${item.id}` : ""}`, { nome: d.get("nome"), descricao: d.get("descricao"), preco, foto, secao_id: Number(d.get("secao")) }, item ? "PUT" : "POST");
      await atualizaCardapio();
      aoFechar();
    });
  };
  const escolhe = ({ target }: ChangeEvent<HTMLInputElement>) => {
    const arquivo = target.files?.[0];
    target.value = ""; // para poder escolher a mesma foto de novo depois de um erro
    if (arquivo) executar(async () => setFoto((await api<{ foto: string }>("/painel/fotos", await reduz(arquivo))).foto));
  };
  return (
    <form onSubmit={salvar} className="grid gap-5 pt-4 pb-2 sm:px-4 sm:pb-4">
      <h2 className="text-3xl!">{item ? "Editar item" : "Novo item"}</h2>
      <div className="flex items-center gap-4">
        <span className="aspect-4/3 w-32 shrink-0 overflow-hidden rounded-xl"><Foto key={foto} src={foto} loading="eager" /></span>
        <div className="grid justify-items-start gap-1">
          <label className="vazado relative min-h-11! cursor-pointer px-4! has-focus-visible:outline-3 has-focus-visible:outline-acento">{foto ? "Trocar a foto" : "Escolher foto"}<input type="file" accept="image/jpeg,image/png,image/webp" disabled={ocupado} onChange={escolhe} className="absolute inset-0 cursor-pointer opacity-0" /></label>
          {foto && <button type="button" className="texto text-base" onClick={() => setFoto("")}>Tirar a foto</button>}
        </div>
      </div>
      <Campo nome="Nome" name="nome" defaultValue={item?.nome} required maxLength={80} />
      <label className="grid gap-1.5"><span className="text-base font-medium">Descrição</span><textarea name="descricao" defaultValue={item?.descricao} maxLength={300} rows={2} placeholder="O que vem nela" className="campo py-2.5" /></label>
      <div className="grid grid-cols-2 gap-4">
        <Campo nome="Preço" name="preco" defaultValue={item && (item.preco / 100).toFixed(2).replace(".", ",")} required inputMode="decimal" placeholder="52,00" />
        <label className="grid content-start gap-1.5"><span className="text-base font-medium">Seção</span><select name="secao" defaultValue={secao.id} className="campo">{secoes.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}</select></label>
      </div>
      <Erro>{erro}</Erro>
      <Botoes ocupado={ocupado} aoFechar={aoFechar} />
    </form>
  );
}

/** A foto do celular tem vários MB: corta no meio em 4:3, o formato dos cartões, e reduz antes de enviar. */
async function reduz(arquivo: File) {
  const img = await createImageBitmap(arquivo).catch(() => { throw new Error("Não deu para abrir essa foto. Tente outra, em JPG ou PNG."); });
  const L = 1000, A = 750, tela = Object.assign(document.createElement("canvas"), { width: L, height: A }), t = tela.getContext("2d")!;
  const z = Math.max(L / img.width, A / img.height), l = img.width * z, a = img.height * z;
  t.fillStyle = "white"; // PNG transparente
  t.fillRect(0, 0, L, A);
  t.drawImage(img, (L - l) / 2, (A - a) / 2, l, a);
  return new Promise<Blob>((ok, nao) => tela.toBlob((b) => (b ? ok(b) : nao(new Error("Não deu para preparar essa foto. Tente outra."))), "image/jpeg", 0.82));
}
