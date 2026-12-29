-- A senha embaralhada, no formato "sal:resumo". Vazia para quem só entra com o Google.
ALTER TABLE clientes ADD COLUMN senha TEXT;
-- Ela é escolhida antes de o e-mail ser confirmado: viaja com o código e com o cadastro aberto, e só vale depois da confirmação.
ALTER TABLE codigos ADD COLUMN senha TEXT;
ALTER TABLE cadastros ADD COLUMN senha TEXT;
-- Tentativas de entrar com senha, para barrar quem fica adivinhando. Apagadas depois de um dia.
CREATE TABLE tentativas (
  email TEXT NOT NULL,
  ip TEXT NOT NULL,
  em INTEGER NOT NULL
);
CREATE INDEX tentativas_email ON tentativas (email, em);
CREATE INDEX tentativas_ip ON tentativas (ip, em);
CREATE INDEX tentativas_em ON tentativas (em); -- para a limpeza não ler a tabela toda
