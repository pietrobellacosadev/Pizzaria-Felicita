-- O cardápio que a pizzaria edita no painel. AUTOINCREMENT: um id apagado nunca volta, porque ele pode estar no carrinho de alguém.
CREATE TABLE secoes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nome TEXT NOT NULL,
  ordem INTEGER NOT NULL
);
CREATE TABLE itens (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  secao_id INTEGER NOT NULL REFERENCES secoes (id) ON DELETE CASCADE,
  nome TEXT NOT NULL,
  descricao TEXT NOT NULL,
  preco INTEGER NOT NULL, -- centavos
  foto TEXT NOT NULL, -- endereço; vazio sem foto
  esgotado INTEGER NOT NULL DEFAULT 0,
  ordem INTEGER NOT NULL
);
CREATE INDEX itens_secao ON itens (secao_id);
CREATE TABLE fotos (
  id TEXT PRIMARY KEY,
  dados TEXT NOT NULL, -- JPEG já reduzido pelo navegador, em base64: o D1 passa BLOB como lista de números, bem mais lento
  criado_em INTEGER NOT NULL
);
-- EXEMPLO: sabores, preços e fotos (Unsplash, uso comercial livre) para o site não nascer vazio. A pizzaria troca pelo painel.
INSERT INTO secoes (id, nome, ordem) VALUES (1, 'Pizzas', 0), (2, 'Bebidas', 1);
INSERT INTO itens (secao_id, nome, descricao, preco, foto, ordem) VALUES
  (1, 'Margherita', 'Molho de tomate, mussarela e manjericão fresco.', 5200, 'https://images.unsplash.com/photo-1574071318508-1cdbab80d002?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 0),
  (1, 'Calabresa', 'Calabresa fatiada, mussarela e orégano.', 4900, 'https://images.unsplash.com/photo-1628840042765-356cda07504e?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 1),
  (1, 'Espinafre com ricota', 'Espinafre, ricota em pedaços, mussarela e molho de tomate.', 5400, 'https://images.unsplash.com/photo-1593560708920-61dd98c46a4e?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 2),
  (1, 'Frango', 'Frango desfiado, mussarela, cebola roxa e cheiro-verde.', 5400, 'https://images.unsplash.com/photo-1565299624946-b28f40a0ae38?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 3),
  (1, 'Quatro queijos', 'Mussarela, provolone, parmesão e gorgonzola.', 5800, 'https://images.unsplash.com/photo-1513104890138-7c749659a591?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 4),
  (1, 'Pepperoni', 'Pepperoni, mussarela e molho de tomate.', 5700, 'https://images.unsplash.com/photo-1564128442383-9201fcc740eb?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 5),
  (1, 'Vegetariana', 'Mussarela, azeitona, pimentão, cebola e orégano.', 5600, 'https://images.unsplash.com/photo-1788090486394-e6a08a9ee1d1?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 6),
  (1, 'Bacon', 'Bacon, mussarela, tomate picado e molho da casa.', 5400, 'https://images.unsplash.com/photo-1594007654729-407eedc4be65?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.65&fp-z=1', 7),
  (2, 'Coca-Cola lata', '350 ml, gelada.', 700, 'https://images.unsplash.com/photo-1554866585-cd94860890b7?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.6&fp-z=1', 0),
  (2, 'Suco de laranja', 'Natural, 500 ml.', 1200, 'https://images.unsplash.com/photo-1613478223719-2ab802602423?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.6&fp-y=0.55&fp-z=1', 1),
  (2, 'Água', '500 ml, com ou sem gás. Diga qual na observação.', 500, 'https://images.unsplash.com/photo-1548839140-29a749e1cf4d?auto=format&q=70&w=800&h=600&fit=crop&crop=focalpoint&fp-x=0.5&fp-y=0.5&fp-z=1', 2);
