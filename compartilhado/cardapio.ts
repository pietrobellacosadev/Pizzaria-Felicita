export type Item = { id: string; nome: string; descricao: string; preco: number; foto: string };

/** Fotos do Unsplash (uso comercial livre) até chegarem as da pizzaria: aí é só pôr os arquivos em public/ e trocar o endereço.
    `x` e `y` dizem o ponto da foto que fica no centro, de 0 a 1, e `z` o quanto aproximar. */
export const foto = (id: string, largura = 800, altura = 600, x = 0.5, y = 0.5, z = 1) =>
  `https://images.unsplash.com/photo-${id}?auto=format&q=70&w=${largura}&h=${altura}&fit=crop&crop=focalpoint&fp-x=${x}&fp-y=${y}&fp-z=${z}`;

// EXEMPLO: sabores, descrições e preços (em centavos) ainda não são os da pizzaria. Trocar antes de publicar.
// O `id` não pode repetir nem mudar depois: é ele que fica no carrinho dos clientes.
export const SECOES: { nome: string; itens: Item[] }[] = [
  {
    nome: "Pizzas",
    itens: [
      { id: "margherita", nome: "Margherita", descricao: "Molho de tomate, mussarela e manjericão fresco.", preco: 5200, foto: foto("1574071318508-1cdbab80d002") },
      { id: "calabresa", nome: "Calabresa", descricao: "Calabresa fatiada, mussarela e orégano.", preco: 4900, foto: foto("1628840042765-356cda07504e") },
      { id: "espinafre", nome: "Espinafre com ricota", descricao: "Espinafre, ricota em pedaços, mussarela e molho de tomate.", preco: 5400, foto: foto("1593560708920-61dd98c46a4e") },
      { id: "frango", nome: "Frango", descricao: "Frango desfiado, mussarela, cebola roxa e cheiro-verde.", preco: 5400, foto: foto("1565299624946-b28f40a0ae38") },
      { id: "quatro-queijos", nome: "Quatro queijos", descricao: "Mussarela, provolone, parmesão e gorgonzola.", preco: 5800, foto: foto("1513104890138-7c749659a591") },
      { id: "pepperoni", nome: "Pepperoni", descricao: "Pepperoni, mussarela e molho de tomate.", preco: 5700, foto: foto("1564128442383-9201fcc740eb") },
      { id: "vegetariana", nome: "Vegetariana", descricao: "Mussarela, azeitona, pimentão, cebola e orégano.", preco: 5600, foto: foto("1788090486394-e6a08a9ee1d1") },
      { id: "bacon", nome: "Bacon", descricao: "Bacon, mussarela, tomate picado e molho da casa.", preco: 5400, foto: foto("1594007654729-407eedc4be65", 800, 600, 0.5, 0.65) },
    ],
  },
  {
    nome: "Bebidas",
    itens: [
      { id: "coca-lata", nome: "Coca-Cola lata", descricao: "350 ml, gelada.", preco: 700, foto: foto("1554866585-cd94860890b7", 800, 600, 0.5, 0.6) },
      { id: "suco-laranja", nome: "Suco de laranja", descricao: "Natural, 500 ml.", preco: 1200, foto: foto("1613478223719-2ab802602423", 800, 600, 0.6, 0.55) },
      { id: "agua", nome: "Água", descricao: "500 ml, com ou sem gás. Diga qual na observação.", preco: 500, foto: foto("1548839140-29a749e1cf4d") },
    ],
  },
];
export const ITENS = SECOES.flatMap((s) => s.itens);
