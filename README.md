<div align="center">

<img src="public/marca/logo-foto.svg" alt="Pizzaria Felicità" width="300">

**Site e aplicativo de pedidos**

O cliente escolhe no cardápio, e o pedido chega pronto no WhatsApp da pizzaria.

[**Abrir o site**](https://pizzaria-felicita.pages.dev) · [Como rodar](#como-rodar) · [Como publicar](#como-publicar)

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React_19-20232A?logo=react&logoColor=61DAFB)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS_4-0F172A?logo=tailwindcss&logoColor=38BDF8)
![Hono](https://img.shields.io/badge/Hono-E36002?logo=hono&logoColor=white)
![Cloudflare](https://img.shields.io/badge/Cloudflare_Pages_+_D1-F38020?logo=cloudflare&logoColor=white)

</div>

![Página inicial no computador](docs/inicio.webp)

## Sobre

Site da Pizzaria Felicità, de Santa Bárbara d'Oeste (SP), para delivery e retirada. Funciona no celular e no computador, em modo claro e escuro, e pode ser instalado como aplicativo.

**Nenhum pagamento passa pelo site.** A pessoa diz se vai pagar com Pix, cartão ou dinheiro, e acerta direto com a pizzaria.

## Telas

| Início | Cardápio | Item | Pedido |
| :---: | :---: | :---: | :---: |
| <img src="docs/inicio-celular.webp" alt="Página inicial no celular" width="200"> | <img src="docs/cardapio.webp" alt="Cardápio com as seções no alto" width="200"> | <img src="docs/item.webp" alt="Pizza aberta, com observação e quantidade" width="200"> | <img src="docs/pedido.webp" alt="Itens do pedido e total" width="200"> |

**Acompanhar o pedido**

![As etapas do pedido: enviado, no forno, a caminho e entregue](docs/acompanhar.webp)

**Painel da pizzaria**

![Painel com os itens do cardápio e a chave de esgotado](docs/painel.webp)

<sub>O cardápio, os preços e o cliente das imagens são exemplos.</sub>

## O que dá para fazer

| Quem | O quê |
| --- | --- |
| **Visitante** | Ver o cardápio e montar o carrinho, que fica guardado no aparelho |
| **Cliente** | Escolher entrega ou retirada, enviar o pedido pelo WhatsApp, acompanhar cada etapa, confirmar que recebeu, guardar endereços, ver os pedidos anteriores e apagar a conta |
| **Pizzaria** | Aceitar o pedido com o tempo de preparo e de entrega, avisar que saiu e, se quiser, avisar também pelo WhatsApp. Criar seções e itens, mudar a ordem, preços e fotos, e marcar o que esgotou, em `/painel` |

- O endereço se preenche sozinho pelo CEP.
- A entrada é com o Google ou com e-mail e senha. Um código enviado ao e-mail confirma o endereço ao criar a conta e ao trocar a senha esquecida.
- Quem liga as notificações recebe um aviso a cada etapa. A pizzaria recebe quando chega pedido novo e quando o cliente confirma. No iPhone, só com o aplicativo instalado.
- Fora do horário o cliente monta o pedido, e o envio abre junto com a pizzaria.
- Sem internet, o cardápio que já foi aberto continua aparecendo.

## Como rodar

Precisa do Node 22.22 ou mais novo.

```
npm install
npm run db
npm run dev
```

Abre em http://localhost:5176. No computador o código que iria por e-mail aparece na própria tela, e dá para pedir com a pizzaria fechada. O botão do Google entra como `pizzaria@exemplo.com`, que abre o painel (na primeira vez, complete o cadastro); para usar o Google de verdade, ponha `GOOGLE_ID` e `GOOGLE_SEGREDO` em um arquivo `.dev.vars`.

| Comando | O que faz |
| --- | --- |
| `npm run db` | Cria o banco local, com o cardápio de exemplo |
| `npm run dev` | Abre o site no computador |
| `npm test` | Testa o servidor: acesso, pedidos, painel e limites |
| `npm run build` | Confere os tipos e gera a versão de publicação |
| `npm run deploy` | Testa, gera, atualiza o banco e publica |

## Onde fica cada coisa

| Pasta | O que tem |
| --- | --- |
| `src/` | As telas |
| `worker/` | O servidor: conta, pedidos e painel |
| `functions/` | Liga o servidor ao Cloudflare Pages |
| `compartilhado/` | O que as telas e o servidor usam juntos: dados da loja, cardápio e texto do pedido |
| `db/migrations/` | As tabelas do banco e o cardápio de exemplo |
| `public/` | Ícones, imagem de compartilhamento e o funcionamento sem internet |
| `test/` | Os testes |

| Para mudar | Vá em |
| --- | --- |
| Seções, itens, preços e fotos do cardápio | `/painel`, no próprio site |
| WhatsApp, endereço, dias e horário | `compartilhado/loja.ts` |
| Link de avaliação no Google (vazio, o convite para avaliar não aparece) | `AVALIAR`, em `compartilhado/loja.ts` |
| Texto de cada etapa e dos avisos | `recado`, em `compartilhado/pedido.ts` |
| Desenhos de cada etapa | `src/Cenas.tsx` |
| Texto que chega no WhatsApp | `compartilhado/pedido.ts` |
| Fotos da página inicial e da entrada | `src/Inicio.tsx` e `src/Perfil.tsx` |
| Cores e letras | `src/estilo.css` |

## Como publicar

Uma vez só, para outra conta da Cloudflare:

1. Crie o banco com `npx wrangler d1 create pizzaria-felicita` e ponha o id em `wrangler.jsonc`.
2. Crie o projeto com `npx wrangler pages project create pizzaria-felicita --production-branch main`.
3. No [Google Cloud](https://console.cloud.google.com/auth/clients), crie um cliente do tipo "Aplicativo da Web". Em "URIs de redirecionamento autorizados", ponha `https://SEU-SITE/api/google/volta` e, para testar no computador, `http://localhost:5176/api/google/volta`. Em "Branding", ponha a página inicial e `https://SEU-SITE/privacidade`. Em "Público-alvo", publique o aplicativo.
4. Cadastre os segredos do projeto:
   - `npx wrangler pages secret put RESEND_SEGREDO`: a chave do [Resend](https://resend.com), que envia o código por e-mail.
   - `npx wrangler pages secret put GOOGLE_ID`: o ID do cliente criado no Google.
   - `npx wrangler pages secret put GOOGLE_SEGREDO`: a chave secreta dele, que o Google só mostra uma vez.
   - `npx wrangler pages secret put EQUIPE`: os e-mails de quem abre o painel, separados por vírgula.
5. Rode `npm run deploy`. Segredo novo ou trocado só vale depois de publicar de novo.
6. Se o endereço do site for outro, troque-o no cliente do Google e em `og:image`, no `index.html`, e publique de novo. É a imagem que aparece quando alguém manda o link.

Antes de divulgar para os clientes:

- **Domínio no Resend.** O remetente de teste só entrega para o dono da conta do Resend. Confirme um domínio lá e troque `REMETENTE` em `wrangler.jsonc`.
- **Limite de e-mails.** O plano grátis manda 100 por dia, e o site para em 90. Ao mudar de plano, suba o número em `worker/index.ts`.
- **Notificações.** Em cada aparelho da pizzaria, abra `/painel` e toque em "Ligar notificações". As chaves delas são criadas sozinhas no primeiro uso e ficam no banco.
- **Avaliação no Google.** Quando a pizzaria tiver o perfil no Google, cole o link em `AVALIAR`.
- **Cardápio de verdade.** Entre em `/painel` e troque os itens de exemplo. Na primeira vez, entre com um e-mail que está em `EQUIPE`.

## Segurança e privacidade

- O site guarda nome, telefone, e-mail, endereços e pedidos, só para atender o cliente. Quem quiser sair apaga tudo no perfil. A página `/privacidade` explica isso ao cliente e precisa mudar junto com o que o servidor guarda.
- Do Google o site guarda só nome e e-mail, e só aceita e-mail que o Google confirmou. A mesma pessoa cai na mesma conta pelos dois caminhos.
- O código vale 10 minutos, serve uma vez e aceita 5 tentativas. Há limite de códigos por e-mail, por conexão e por dia.
- A senha é embaralhada no aparelho (600 mil voltas de PBKDF2) e de novo no servidor, com um sal por conta. O limite é de 10 erros por hora em cada conexão, 50 por conta. Trocar a senha fecha os outros aparelhos.
- O preço do pedido é sempre o do banco, nunca o que o navegador mandou.
- O banco guarda só o resumo criptográfico das senhas, dos códigos e dos acessos, e nenhum segredo fica neste repositório.
- As notificações vão cifradas de ponta a ponta para o aparelho, e sair da conta desliga as dele.
- Serviços de fora: o serviço de notificações do navegador de cada um, Google (entrada), Resend (código por e-mail), ViaCEP e BrasilAPI (endereço pelo CEP), Google Maps (mapa) e Unsplash (fotos de exemplo).

## Marca e imagens

O nome e a logo são da Pizzaria Felicità. As fotos de exemplo são do [Unsplash](https://unsplash.com).
