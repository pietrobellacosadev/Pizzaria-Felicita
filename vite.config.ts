import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig(({ command }) => {
  // Em modo de desenvolvimento o servidor devolve o código de acesso na tela: o site publicado nunca pode sair assim.
  if (command === "build") process.env.NODE_ENV = "production";
  return { plugins: [react(), tailwindcss(), cloudflare()], server: { port: 5176, strictPort: true } };
});
