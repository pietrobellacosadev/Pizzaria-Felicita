-- O painel relê os pedidos em aberto a cada 15 segundos: sem este índice, cada leitura passaria pelo histórico inteiro.
CREATE INDEX pedidos_abertos ON pedidos (criado_em) WHERE entregue_em IS NULL AND cancelado_em IS NULL;
