import { Button, Sheet } from "glisse";
import { type FormEvent, useEffect, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router";
import type { Item } from "../compartilhado/cardapio.ts";
import { reais } from "../compartilhado/pedido.ts";
import { useCardapio } from "./cardapio.ts";
import { adiciona, LIMITE } from "./carrinho.ts";
import { Campo, Foto, Icone, Quantidade } from "./ui.tsx";

/** O item aberto fica no endereço: o Voltar do celular fecha a folha, e o link pode ser enviado. */
export function Detalhe() {
  const [params] = useSearchParams();
  const { state, pathname } = useLocation();
  const ir = useNavigate();
  const aberto = useCardapio().secoes?.flatMap((s) => s.itens).find((i) => i.id === Number(params.get("item")));
  const [item, setItem] = useState(aberto); // continua na folha enquanto ela desce
  useEffect(() => void (aberto && setItem(aberto)), [aberto]);
  const fecha = () => (state?.daqui ? ir(-1) : ir(pathname, { replace: true, preventScrollReset: true }));
  return <Sheet open={!!aberto} onOpenChange={(o) => o || fecha()} action={<Button aria-label="Fechar" icon={<Icone nome="fechar" />} onClick={fecha} />} aria-label={item?.nome}>{item && <Escolha key={`${item.id} ${!!aberto}`} item={item} aoFechar={fecha} />}</Sheet>;
}

function Escolha({ item, aoFechar }: { item: Item; aoFechar: () => void }) {
  const [qtd, setQtd] = useState(1);
  const [obs, setObs] = useState("");
  const enviar = (e: FormEvent) => (e.preventDefault(), adiciona(item.id, qtd, obs.trim()), aoFechar());
  return (
    <form onSubmit={enviar} className="grid gap-5 pb-2 sm:px-4 sm:pb-4">
      <div className="aspect-4/3 max-h-[38svh] w-full overflow-hidden rounded-2xl"><Foto src={item.foto} loading="eager" /></div>
      <div>
        <div className="flex items-baseline justify-between gap-4"><h2 className="text-4xl!">{item.nome}</h2><p className="text-xl font-semibold whitespace-nowrap tabular-nums">{reais(item.preco)}</p></div>
        <p className="mt-1.5">{item.descricao}</p>
      </div>
      <Campo nome="Alguma observação?" maxLength={140} placeholder="Ex.: sem cebola" value={obs} onChange={(e) => setObs(e.target.value)} />
      <div className="flex flex-wrap items-center gap-3">
        <Quantidade qtd={qtd} aoMudar={setQtd} nome={item.nome} max={LIMITE} />
        <button type="submit" disabled={item.esgotado} className="botao flex-1 px-3! whitespace-nowrap">{item.esgotado ? "Esgotado" : `Adicionar ${reais(item.preco * qtd)}`}</button>
      </div>
    </form>
  );
}
