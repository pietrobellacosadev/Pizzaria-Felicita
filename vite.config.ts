import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/** O glisse não deixa escolher a velocidade da barra de navegação, que ia seca de uma aba à outra. Aqui a mola dela fica mais lenta; com o dedo arrastando, continua colada nele. */
export const barraFluida: Plugin = {
  name: "barra-fluida",
  enforce: "pre",
  config: () => ({ optimizeDeps: { exclude: ["glisse"] } }), // pré-compilado, ele não passaria pelo transform
  transform(codigo, id) {
    if (!/glisse\/dist\/index\.js/.test(id)) return;
    const novo = codigo.replace("= gesture ? DRAG : REST;", "= bendsBackdrop ? (gesture?.moved ? DRAG : [85, 17, 130, 20]) : gesture ? DRAG : REST;");
    if (novo === codigo) this.error("O glisse mudou por dentro: reveja a mola da barra de navegação.");
    return { code: novo, map: null };
  },
};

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
  return { plugins: [barraFluida, react(), tailwindcss(), local], server: { port: 5176, strictPort: true } };
});
