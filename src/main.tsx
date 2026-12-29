import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./aplicativo.ts";
import { Acompanhar } from "./Acompanhar.tsx";
import { Cardapio } from "./TelaCardapio.tsx";
import { Inicio } from "./Inicio.tsx";
import { Painel } from "./Painel.tsx";
import { Pedido } from "./Pedido.tsx";
import { Perfil } from "./Perfil.tsx";
import { Privacidade } from "./Privacidade.tsx";
import { Site } from "./Site.tsx";

// Voltou do Google ou do WhatsApp para a página que o navegador tinha guardado: a conta e o carrinho dela podem ser antigos.
addEventListener("pageshow", (e) => e.persisted && location.reload());

createRoot(document.getElementById("app")!).render(
  <StrictMode>
    <MotionConfig reducedMotion="user" transition={{ duration: 0.5, ease: [0.2, 0.8, 0.2, 1] }}>
      <LazyMotion features={domAnimation} strict>
        <BrowserRouter>
          <Routes>
            <Route element={<Site />}>
              <Route index element={<Inicio />} />
              <Route path="cardapio" element={<Cardapio />} />
              <Route path="pedido" element={<Pedido />} />
              <Route path="pedido/:numero" element={<Acompanhar />} />
              <Route path="perfil" element={<Perfil />} />
              <Route path="painel" element={<Painel />} />
              <Route path="privacidade" element={<Privacidade />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
