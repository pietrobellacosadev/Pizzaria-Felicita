-- Dinheiro em centavos, datas em milissegundos.
CREATE TABLE clientes (
  id INTEGER PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  criado_em INTEGER NOT NULL
);
CREATE TABLE enderecos (
  id INTEGER PRIMARY KEY,
  cliente_id INTEGER NOT NULL REFERENCES clientes (id),
  cep TEXT NOT NULL,
  rua TEXT NOT NULL,
  numero TEXT NOT NULL,
  complemento TEXT NOT NULL,
  bairro TEXT NOT NULL,
  cidade TEXT NOT NULL,
  usado_em INTEGER NOT NULL -- o último usado aparece primeiro
);
CREATE INDEX enderecos_cliente ON enderecos (cliente_id);
-- `itens` copia nome e preço do momento: mudar o cardápio não muda pedido antigo. O mesmo vale para nome, telefone e endereço.
CREATE TABLE pedidos (
  numero INTEGER PRIMARY KEY AUTOINCREMENT,
  cliente_id INTEGER NOT NULL REFERENCES clientes (id),
  criado_em INTEGER NOT NULL,
  nome TEXT NOT NULL,
  telefone TEXT NOT NULL,
  tipo TEXT NOT NULL CHECK (tipo IN ('entrega', 'retirada')),
  endereco TEXT NOT NULL, -- vazio na retirada
  pagamento TEXT NOT NULL CHECK (pagamento IN ('pix', 'cartao', 'dinheiro')),
  troco INTEGER,
  itens TEXT NOT NULL, -- JSON
  total INTEGER NOT NULL
);
CREATE INDEX pedidos_cliente ON pedidos (cliente_id, criado_em);
CREATE TABLE sessoes (
  token TEXT PRIMARY KEY, -- só o hash: quem ler o banco não entra na conta de ninguém
  cliente_id INTEGER NOT NULL REFERENCES clientes (id),
  expira_em INTEGER NOT NULL
);
CREATE TABLE codigos (
  pedido TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  ip TEXT NOT NULL,
  hash TEXT NOT NULL,
  tentativas INTEGER NOT NULL DEFAULT 0,
  criado_em INTEGER NOT NULL,
  validado_em INTEGER -- código certo de quem ainda não tem conta: vale para o cadastro
);
