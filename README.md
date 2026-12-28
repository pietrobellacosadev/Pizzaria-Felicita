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

`npm test` testa o servidor e `npm run build` gera a versão de publicação.

## Onde muda cada coisa

| O quê | Onde |
| --- | --- |
| Seções, itens, preços e fotos | `compartilhado/cardapio.ts` |
| WhatsApp, endereço e horário | `compartilhado/loja.ts` |
| Texto que chega no WhatsApp | `compartilhado/pedido.ts` |
| Cores e letras | `src/estilo.css` |

## Antes de publicar

1. Trocar o cardápio de exemplo (sabores, preços e fotos) pelo da pizzaria.
2. Completar o número no endereço, em `compartilhado/loja.ts`.
3. Criar o banco com `npx wrangler d1 create pizzaria-felicita` e pôr o id em `wrangler.jsonc`.
4. Ter um domínio verificado no Resend, pôr o remetente em `wrangler.jsonc` e a chave com `npx wrangler secret put RESEND_SEGREDO`.
5. `npm run deploy`.
