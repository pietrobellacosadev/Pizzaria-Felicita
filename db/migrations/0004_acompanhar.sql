-- O caminho do pedido: cada etapa é a hora em que ela aconteceu, e vazia enquanto não acontece. A regra está em `etapa`, em compartilhado/pedido.ts.
ALTER TABLE pedidos ADD COLUMN aceito_em INTEGER;
ALTER TABLE pedidos ADD COLUMN preparo_min INTEGER;
ALTER TABLE pedidos ADD COLUMN entrega_min INTEGER; -- vazio na retirada
ALTER TABLE pedidos ADD COLUMN saiu_em INTEGER; -- na retirada, a hora em que ficou pronto
ALTER TABLE pedidos ADD COLUMN entregue_em INTEGER;
ALTER TABLE pedidos ADD COLUMN avaliado_em INTEGER;
ALTER TABLE pedidos ADD COLUMN cancelado_em INTEGER;
UPDATE pedidos SET aceito_em = criado_em, saiu_em = criado_em, entregue_em = criado_em; -- os de antes do acompanhamento já foram entregues
CREATE INDEX pedidos_criado ON pedidos (criado_em);
-- Os aparelhos que ligaram as notificações. Presos à sessão: sair da conta desliga.
CREATE TABLE avisos (
  endpoint TEXT PRIMARY KEY,
  sessao TEXT NOT NULL REFERENCES sessoes (token) ON DELETE CASCADE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL
);
CREATE INDEX avisos_sessao ON avisos (sessao);
-- A chave que assina as notificações. O servidor cria a dele no primeiro uso.
CREATE TABLE chaves (
  nome TEXT PRIMARY KEY,
  valor TEXT NOT NULL
);
