export type Item = { id: number; nome: string; descricao: string; preco: number; foto: string; esgotado: boolean };
export type Secao = { id: number; nome: string; itens: Item[] };

/** Fotos do Unsplash (uso comercial livre) da capa e das faixas, até chegarem as da pizzaria: aí é só pôr os arquivos em public/ e trocar o endereço.
    `x` e `y` dizem o ponto da foto que fica no centro, de 0 a 1. */
export const foto = (id: string, largura: number, altura: number, x = 0.5, y = 0.5) =>
  `https://images.unsplash.com/photo-${id}?auto=format&q=70&w=${largura}&h=${altura}&fit=crop&crop=focalpoint&fp-x=${x}&fp-y=${y}`;
export const CAPA = foto("1762922425256-621f056e1ebb", 1920, 1200), CAPA_EM_PE = foto("1762922425256-621f056e1ebb", 900, 1600, 0.75, 0.5);
