# Pizzaria Felicità

Site e aplicativo de pedidos: cardápio, conta com endereços e histórico, e o pedido pronto no WhatsApp da pizzaria. Delivery e retirada. Nenhum pagamento passa pelo site.

React, TypeScript, Tailwind, Motion e Glisse. O servidor é um Cloudflare Worker (Hono) com banco D1.

## Rodar

```
npm install
npm run db
npm run dev
```

Abre em http://localhost:5176. No computador o código de entrada aparece na tela, sem e-mail, e dá para pedir com a pizzaria fechada.

O painel do cardápio fica em `/painel`. No computador, entra com `pizzaria@exemplo.com`.

`npm test` testa o servidor e `npm run build` gera a versão de publicação.

## Onde muda cada coisa

| O quê | Onde |
| --- | --- |
| Seções, itens, preços e fotos | no próprio site, em `/painel` |
| WhatsApp, endereço e horário | `compartilhado/loja.ts` |
| Texto que chega no WhatsApp | `compartilhado/pedido.ts` |
| Cores e letras | `src/estilo.css` |
| Quem entra no painel | segredo `EQUIPE`, com os e-mails separados por vírgula |

## Antes de publicar

1. Completar o número no endereço, em `compartilhado/loja.ts`.
2. Criar o banco com `npx wrangler d1 create pizzaria-felicita` e pôr o id em `wrangler.jsonc`.
3. Ter um domínio verificado no Resend, pôr o remetente em `wrangler.jsonc` e a chave com `npx wrangler secret put RESEND_SEGREDO`. O plano grátis manda 100 e-mails por dia, e o site para em 90: antes de divulgar, subir o plano e o limite em `worker/index.ts`.
4. Pôr o endereço completo do site na imagem de compartilhamento (`og:image`), em `index.html`: `https://DOMINIO/marca/compartilhar.jpg`.
5. Dizer quem é da pizzaria: `npx wrangler secret put EQUIPE`, com os e-mails separados por vírgula.
6. `npm run deploy`.
7. Entrar em `/painel` e trocar o cardápio de exemplo (sabores, preços e fotos) pelo da pizzaria, antes de divulgar.
