import type { ReactNode } from "react";
import { CAPA, CAPA_EM_PE } from "../compartilhado/cardapio.ts";
import { PECAS } from "./marca.ts";

// Só o vite.config.ts usa este arquivo: a abertura vai pronta dentro do index.html e se move antes de o programa carregar.
const VINHO = "#850e1c", VERDE = "#1b442a", OURO = "#e8c87d", CREME = "#faf0d2";
const [estrelaE, estrelaD] = PECAS.estrelas.split(/(?<=Z)/).reverse();

type Caixa = [x: number, y: number, largura: number, altura: number];
const lugar = ([x, y, l, a]: Caixa) => ({ left: `${(x - 78) / 15.16}%`, top: `${(y - 144) / 6.7}%`, width: `${l / 15.16}%`, height: `${a / 6.7}%` });
/** Cada peça é uma camada do tamanho dela: a placa de vídeo só a desloca, sem redesenhar, e por isso não engasga em celular fraco. */
const Peca = ({ caixa, anima, espera, children }: { caixa: Caixa; anima: string; espera: number; children: ReactNode }) => (
  <svg viewBox={caixa.join(" ")} fillRule="evenodd" strokeLinejoin="round" className={anima} style={{ ...lugar(caixa), "--d": `${espera}s` } as object}>{children}</svg>
);
/** Uma janela que corre da esquerda para a direita, com o desenho parado dentro dela. */
const Escrita = ({ caixa, espera, dura, children }: { caixa: Caixa; espera: number; dura: number; children: ReactNode }) => (
  <div className="escrita" style={{ ...lugar(caixa), "--d": `${espera}s`, "--t": `${dura}s` } as object}><svg viewBox={caixa.join(" ")} fillRule="evenodd" strokeLinejoin="round">{children}</svg></div>
);
// O contorno creme por fora existe só aqui, para o vinho não sumir sobre a foto escura.
const Letra = ({ d }: { d: string }) => <><path d={d} fill={CREME} stroke={CREME} strokeWidth="30" /><path d={d} fill={VINHO} stroke={OURO} strokeWidth="13" paintOrder="stroke" /></>;

export const Abertura = () => (
  <div id="abertura" className="capa">
    <picture><source media="(orientation: portrait)" srcSet={CAPA_EM_PE} /><img src={CAPA} alt="" crossOrigin="anonymous" fetchPriority="high" /></picture>
    <div className="logo" role="img" aria-label="Felicità, il gusto dell'Italia a casa tua">
      <Peca caixa={[111, 618, 188, 167]} anima="ponta-e" espera={0.2}><g fill={VERDE} stroke={OURO} strokeWidth="13" paintOrder="stroke"><path d={PECAS.pontaE} /><path d={PECAS.dobraE} fill="#12301d" /></g></Peca>
      <Peca caixa={[1374, 618, 188, 168]} anima="ponta-d" espera={0.2}><g fill={VERDE} stroke={OURO} strokeWidth="13" paintOrder="stroke"><path d={PECAS.pontaD} /><path d={PECAS.dobraD} fill="#12301d" /></g></Peca>
      <Peca caixa={[204, 574, 1265, 227]} anima="faixa" espera={0}>
        <path d={PECAS.frente} fill={VERDE} stroke={OURO} strokeWidth="13" paintOrder="stroke" />
        <path d="M213 597Q835.5 713 1458 597M213 713Q835.5 839 1458 713" fill="none" stroke={CREME} strokeWidth="4" />
      </Peca>
      <Escrita caixa={[340, 640, 1003, 102]} espera={0.6} dura={0.6}><path d={PECAS.frase} fill={CREME} /></Escrita>
      <Escrita caixa={[156, 157, 1360, 473]} espera={0.15} dura={0.8}>
        <path d={PECAS.traco + PECAS.F + PECAS.elicita} fill={CREME} stroke={CREME} strokeWidth="30" />
        {[PECAS.traco, PECAS.F, PECAS.elicita].map((d) => <path key={d.slice(0, 20)} d={d} fill={VINHO} stroke={OURO} strokeWidth="13" paintOrder="stroke" />)}
      </Escrita>
      <Peca caixa={[829, 227, 96, 99]} anima="pulo" espera={0.6}><Letra d={PECAS.pingo1} /></Peca>
      <Peca caixa={[1080, 220, 97, 100]} anima="pulo" espera={0.7}><Letra d={PECAS.pingo2} /></Peca>
      <Peca caixa={[1292, 199, 124, 118]} anima="pulo" espera={0.8}><Letra d={PECAS.acento} /></Peca>
      <Peca caixa={[252, 639, 49, 52]} anima="estrela" espera={0.9}><path d={estrelaE} fill={OURO} /></Peca>
      <Peca caixa={[1373, 639, 49, 52]} anima="estrela" espera={1}><path d={estrelaD} fill={OURO} /></Peca>
    </div>
  </div>
);
