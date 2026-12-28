import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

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
  return { plugins: [react(), tailwindcss(), local], server: { port: 5176, strictPort: true } };
});
