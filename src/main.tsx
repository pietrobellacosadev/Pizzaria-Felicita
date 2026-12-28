import { domAnimation, LazyMotion, MotionConfig } from "motion/react";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import "./aplicativo.ts";
import { Cardapio } from "./TelaCardapio.tsx";
import "./estilo.css";
import { Inicio } from "./Inicio.tsx";
import { Pedido } from "./Pedido.tsx";
import { Perfil } from "./Perfil.tsx";
import { Site } from "./Site.tsx";

const Painel = lazy(() => import("./Painel.tsx")); // só a pizzaria baixa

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
              <Route path="perfil" element={<Perfil />} />
              <Route path="painel" element={<Suspense fallback={null}><Painel /></Suspense>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </LazyMotion>
    </MotionConfig>
  </StrictMode>,
);
