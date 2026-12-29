import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { defineConfig, type Plugin } from "vite";
import { Abertura } from "./src/Abertura.tsx";

const TOQUE = 'matchMedia("(pointer: coarse)").matches';
/** O que o glisse não deixa escolher: [como está, como fica]. */
const TROCAS = [
  // A barra de navegação ia seca de uma aba à outra. A mola dela fica mais lenta; com o dedo arrastando, continua colada nele.
  ["= gesture ? DRAG : REST;", "= bendsBackdrop ? (gesture?.moved ? DRAG : [85, 17, 130, 20]) : gesture ? DRAG : REST;"],
  // No celular ele travava a abertura: ensaiava escondido o menu e a barra, e desenhava o brilho das bordas ponto a ponto no triplo do tamanho.
  ["const quiet = () => document.hidden ||", `const quiet = () => document.hidden || ${TOQUE} ||`],
  ["edge, Math.min(devicePixelRatio || 1, 3));", `edge, Math.min(devicePixelRatio || 1, ${TOQUE} ? 1.5 : 3));`],
];
export const ajustaGlisse: Plugin = {
  name: "ajusta-glisse",
  enforce: "pre",
  config: () => ({ optimizeDeps: { exclude: ["glisse"] } }), // pré-compilado, ele não passaria pelo transform
  transform(codigo, id) {
    if (!/glisse\/dist\/index\.js/.test(id)) return;
    for (const [de, para] of TROCAS) {
      if (codigo.split(de).length !== 2) this.error(`O glisse mudou por dentro: reveja "${de}" no vite.config.ts.`);
      codigo = codigo.replace(de, para);
    }
    return { code: codigo, map: null };
  },
};

/** Põe a capa com a logo dentro do index.html: ela aparece e se move enquanto o programa ainda está baixando. */
export const abertura: Plugin = { name: "abertura", transformIndexHtml: (html) => html.replace("<!--abertura-->", () => renderToStaticMarkup(createElement(Abertura))) };

export default defineConfig(({ command }) => {
  // Em modo de desenvolvimento o servidor devolve o código de acesso na tela: o site publicado nunca pode sair assim.
  if (command === "build") process.env.NODE_ENV = "production";
  // No Pages, a pasta functions liga o servidor ao site. Aqui quem faz isso é esta configuração.
  const local = cloudflare({
    config: (c) => {
      delete c.pages_build_output_dir;
      Object.assign(c, { main: "worker/index.ts", assets: { not_found_handling: "single-page-application", run_worker_first: ["/api/*"] } });
    },
  });
  return { plugins: [ajustaGlisse, abertura, react(), tailwindcss(), local], server: { port: 5176, strictPort: true } };
});
