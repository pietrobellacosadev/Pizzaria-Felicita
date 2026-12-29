import { html } from "hono/html";
import { BAIRRO, CIDADE, HORARIO, LUGAR, RUA, WHATSAPP } from "../compartilhado/loja.ts";

const LETRA = "font-family: 'Segoe UI', Roboto, Helvetica, Arial, sans-serif;", TITULO = "font-family: Georgia, 'Times New Roman', serif;";

export const textoDoCodigo = (codigo: string) => `Seu código da Pizzaria Felicità é ${codigo}. Digite no site para confirmar seu e-mail. Ele vale por 10 minutos. Não passe este código para ninguém. Se você não pediu, ignore este e-mail: nada muda na sua conta.`;

/** Tabelas e estilo em cada peça porque os programas de e-mail ignoram o resto. A logo é PNG pelo mesmo motivo: o Gmail não mostra SVG. */
export const emailDoCodigo = (site: string, codigo: string) => String(html`<!doctype html>
<html lang="pt-BR">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light" />
    <title>Seu código</title>
  </head>
  <body style="margin: 0; padding: 0; background: #efe6d6;">
    <div style="display: none; max-height: 0; overflow: hidden;">Digite no site para confirmar seu e-mail. Vale por 10 minutos.</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#efe6d6" style="background: #efe6d6;">
      <tr>
        <td align="center" style="padding: 32px 16px;">
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width: 480px;">
            <tr>
              <td align="center" bgcolor="#1c100a" style="background: #1c100a; border-radius: 20px 20px 0 0; padding: 34px 24px 30px;">
                <img src="${site}/marca/email.png" width="220" height="97" alt="Pizzaria Felicità" style="display: block; border: 0; ${TITULO} font-size: 28px; color: #f6e7c8;" />
              </td>
            </tr>
            <tr>
              <td>
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td width="33%" height="5" bgcolor="#1b442a" style="height: 5px; line-height: 5px; font-size: 0;">&nbsp;</td>
                    <td width="34%" height="5" bgcolor="#fffdf8" style="height: 5px; line-height: 5px; font-size: 0;">&nbsp;</td>
                    <td width="33%" height="5" bgcolor="#850e1c" style="height: 5px; line-height: 5px; font-size: 0;">&nbsp;</td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td align="center" bgcolor="#fffdf8" style="background: #fffdf8; border-top: 1px solid #d9b978; padding: 36px 24px 34px; ${LETRA} color: #2a1a12;">
                <h1 style="margin: 0; ${TITULO} font-size: 30px; line-height: 1.15; font-weight: 400; color: #850e1c;">Seu código</h1>
                <p style="margin: 12px 0 26px; font-size: 16px; line-height: 1.5;">Digite no site para confirmar que este e-mail é seu.</p>
                <table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin: 0 auto;">
                  <tr>
                    <td align="center" bgcolor="#f7eedd" style="background: #f7eedd; border: 1px solid #d9b978; border-radius: 14px; padding: 20px 18px 20px 26px; ${LETRA} font-size: 40px; line-height: 1; font-weight: 700; letter-spacing: 8px; white-space: nowrap; color: #2a1a12;">${codigo}</td>
                  </tr>
                </table>
                <p style="margin: 26px 0 0; font-size: 16px; line-height: 1.5;">Ele vale por <strong>10 minutos</strong>.</p>
                <p style="margin: 14px 0 0; font-size: 14px; line-height: 1.55; color: #6b5a4e;">Não passe este código para ninguém: a pizzaria nunca pede.<br />Se você não pediu, ignore este e-mail: nada muda na sua conta.</p>
              </td>
            </tr>
            <tr>
              <td align="center" bgcolor="#f7eedd" style="background: #f7eedd; border-radius: 0 0 20px 20px; padding: 22px 24px 24px; ${LETRA} font-size: 14px; line-height: 1.6; color: #6b5a4e;">
                <strong style="color: #2a1a12;">${HORARIO.dias}, ${HORARIO.horas}</strong><br />
                <a href="https://www.google.com/maps/search/?api=1&query=${LUGAR}" style="color: #6b5a4e; text-decoration: none;">${RUA}, ${BAIRRO}<br />${CIDADE}</a><br />
                <a href="https://wa.me/55${WHATSAPP}" style="color: #1b442a; font-weight: 700;">Falar no WhatsApp</a>
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`);
