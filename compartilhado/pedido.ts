export type Pagamento = "pix" | "cartao" | "dinheiro";
export type Pedido = {
  numero: number; criado_em: number; nome: string; telefone: string; tipo: "entrega" | "retirada"; endereco: string;
  pagamento: Pagamento; troco: number | null; itens: { nome: string; qtd: number; preco: number; obs: string }[]; total: number;
};

export const PAGAMENTOS: Record<Pagamento, string> = { pix: "Pix", cartao: "Cartão", dinheiro: "Dinheiro" };
export const reais = (centavos: number) => (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" }).replace(/\s/g, " ");
export const telefone = (t: string) => t.replace(/^(\d\d)(\d{4,5})(\d{4})$/, "($1) $2-$3");
export const formaDePagar = (p: Pick<Pedido, "pagamento" | "troco">) => PAGAMENTOS[p.pagamento] + (p.troco ? `, troco para ${reais(p.troco)}` : "");

/** O texto que chega no WhatsApp da pizzaria. Asterisco é negrito no WhatsApp. */
export const mensagem = (p: Pedido) => [
  `*Pedido nº ${p.numero}*`, "",
  ...p.itens.flatMap((i) => [`${i.qtd}x ${i.nome}: ${reais(i.preco * i.qtd)}`, ...(i.obs ? [`   Obs.: ${i.obs}`] : [])]), "",
  `*Total: ${reais(p.total)}*${p.tipo === "entrega" ? " + taxa de entrega" : ""}`,
  `Pagamento: ${formaDePagar(p)}`, "",
  p.tipo === "entrega" ? `*Entregar em:* ${p.endereco}` : "*Vou retirar no local*",
  `Nome: ${p.nome}`, `Telefone: ${telefone(p.telefone)}`,
].join("\n");
