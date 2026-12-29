-- Quem já confirmou o e-mail, pelo código ou pelo Google, e ainda não tem conta. Vale uma hora.
CREATE TABLE cadastros (
  token TEXT PRIMARY KEY, -- só o hash, como em `sessoes`
  email TEXT NOT NULL,
  nome TEXT NOT NULL,
  criado_em INTEGER NOT NULL
);
-- `codigos.validado_em` marcava isso e ficou sem uso. Continua lá porque a versão publicada antes desta ainda grava nela.
