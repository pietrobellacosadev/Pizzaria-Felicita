import { RUA } from "./loja.ts";

export type Pagamento = "pix" | "cartao" | "dinheiro";
export type Pedido = {
  numero: number; criado_em: number; nome: string; telefone: string; tipo: "entrega" | "retirada"; endereco: string;
  pagamento: Pagamento; troco: number | null; itens: { nome: string; qtd: number; preco: number; obs: string }[]; total: number;
  aceito_em: number | null; preparo_min: number | null; entrega_min: number | null; saiu_em: number | null; entregue_em: number | null; avaliado_em: number | null; cancelado_em: number | null;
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

// ---------- O caminho do pedido ----------
export type Etapa = "enviado" | "preparo" | "saiu" | "entregue" | "cancelado";
export const etapa = (p: Pedido): Etapa => (p.cancelado_em ? "cancelado" : p.entregue_em ? "entregue" : p.saiu_em ? "saiu" : p.aceito_em ? "preparo" : "enviado");
/** Quando chega na casa ou, na retirada, quando fica pronto. */
export const previsao = (p: Pedido) => (p.saiu_em ?? p.aceito_em! + p.preparo_min! * 60_000) + (p.entrega_min ?? 0) * 60_000;
export const hora = (ms: number) => new Date(ms).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" }).replace(":", "h");

/** O que o cliente lê em cada etapa: na notificação, na tela de acompanhar e na mensagem do WhatsApp. */
export function recado(p: Pedido): { titulo: string; texto: string } {
  const entrega = p.tipo === "entrega";
  switch (etapa(p)) {
    case "enviado": return { titulo: "Pedido enviado", texto: "A pizzaria já vai confirmar." };
    case "preparo": return { titulo: "Pedido aceito", texto: `Já está em preparo. ${entrega ? "Chega" : "Fica pronto"} por volta das ${hora(previsao(p))}.` };
    case "saiu": return entrega ? { titulo: "Saiu para entrega", texto: `Chega por volta das ${hora(previsao(p))}.` } : { titulo: "Pronto para retirar", texto: `Esperamos você na ${RUA}.` };
    case "entregue": return { titulo: "Buon appetito!", texto: "Obrigado por pedir na Felicità." };
    case "cancelado": return { titulo: "Pedido cancelado", texto: "A pizzaria não pôde seguir com este pedido. Se quiser saber mais, fale com a gente pelo WhatsApp." };
  }
}
/** "Pedido nº 12: saiu para entrega". */
export const manchete = (p: Pedido) => `Pedido nº ${p.numero}: ${recado(p).titulo.replace(/^Pedido /, "").toLowerCase()}`;
/** O aviso que a pizzaria manda para o cliente pelo WhatsApp dela. */
export const mensagemAoCliente = (p: Pedido, site: string) => {
  return [`Olá, ${p.nome.split(" ")[0]}! Aqui é da Pizzaria Felicità.`, "", `*${manchete(p)}*`, recado(p).texto, ...(etapa(p) === "cancelado" ? [] : ["", `Acompanhe: ${site}/pedido/${p.numero}`])].join("\n");
};
