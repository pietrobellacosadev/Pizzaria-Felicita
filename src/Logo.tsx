import { useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { CANETA, PECAS } from "./marca.ts";

const VINHO = "#850e1c", VERDE = "#1b442a", OURO = "#e8c87d", CREME = "#faf0d2";
const SAI = [0.2, 0.8, 0.2, 1] as const;
const COMECO = 0.55; // a faixa abre antes de a caneta começar
const momentos = CANETA.map((_, i) => COMECO + CANETA.slice(0, i).reduce((s, [, t]) => s + t, 0));
const FIM = momentos.at(-1)! + CANETA.at(-1)![1];

/** A logo que se escreve: a faixa desenrola do meio, a caneta escreve Felicità e a frase aparece.
    O contorno creme por fora existe só aqui, para o vinho não sumir sobre a foto escura. */
export function LogoAnimada({ className }: { className?: string }) {
  const parado = useReducedMotion();
  const inicio = <T,>(v: T) => (parado ? (false as const) : v);
  const pula = (delay: number) => ({ initial: inicio({ scale: 0, opacity: 0 }), animate: { scale: 1, opacity: 1 }, transition: { type: "spring", duration: 0.55, bounce: 0.5, delay } as const });
  const letras = [PECAS.traco, PECAS.F, PECAS.elicita];
  const soltas: [string, number][] = [[PECAS.pingo1, FIM - 0.5], [PECAS.pingo2, FIM - 0.38], [PECAS.acento, FIM - 0.24]];
  return (
    <svg viewBox="78 144 1516 670" fillRule="evenodd" strokeLinejoin="round" role="img" aria-label="Felicità, il gusto dell'Italia a casa tua" className={className}>
      <defs>
        <mask id="caneta" maskUnits="userSpaceOnUse" x="60" y="130" width="1560" height="700">
          <g fill="none" stroke="#fff" strokeWidth="96" strokeLinecap="round" strokeLinejoin="round">
            {CANETA.map(([d, t], i) => (
              // A ponta redonda apareceria antes da hora mesmo com o traço vazio: por isso a opacidade.
              <m.path key={i} d={d} initial={inicio({ pathLength: 0, opacity: 0 })} animate={{ pathLength: 1, opacity: 1 }} transition={{ pathLength: { delay: momentos[i], duration: t, ease: [0.45, 0.1, 0.5, 0.95] }, opacity: { delay: momentos[i], duration: 0.01 } }} />
            ))}
          </g>
          {/* No fim a máscara abre inteira: nenhuma beirada de letra fica de fora. */}
          <m.rect x="60" y="130" width="1560" height="700" fill="#fff" initial={inicio({ opacity: 0 })} animate={{ opacity: 1 }} transition={{ delay: FIM, duration: 0.25 }} />
        </mask>
      </defs>
      <g fill={VERDE} stroke={OURO} strokeWidth="13" paintOrder="stroke">
        {([[PECAS.pontaE, PECAS.dobraE, 180], [PECAS.pontaD, PECAS.dobraD, -180]] as const).map(([ponta, dobra, x]) => (
          <m.g key={x} initial={inicio({ x, opacity: 0 })} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.45, duration: 0.7, ease: SAI }}><path d={ponta} /><path d={dobra} fill="#12301d" /></m.g>
        ))}
      </g>
      <m.g initial={inicio({ clipPath: "inset(-5% 50%)" })} animate={{ clipPath: "inset(-5% -2%)" }} transition={{ delay: 0.1, duration: 0.8, ease: SAI }}>
        <path d={PECAS.frente} fill={VERDE} stroke={OURO} strokeWidth="13" paintOrder="stroke" />
        <path d="M213 597Q835.5 713 1458 597M213 713Q835.5 839 1458 713" fill="none" stroke={CREME} strokeWidth="4" />
      </m.g>
      <m.path d={PECAS.frase} fill={CREME} initial={inicio({ clipPath: "inset(-10% 100% -10% 0%)" })} animate={{ clipPath: "inset(-10% -1% -10% 0%)" }} transition={{ delay: FIM - 0.5, duration: 1.1, ease: [0.4, 0, 0.3, 1] }} />
      {PECAS.estrelas.split(/(?<=Z)/).map((d, i) => <m.path key={i} d={d} fill={OURO} initial={inicio({ scale: 0, rotate: -180 })} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", duration: 0.9, bounce: 0.45, delay: FIM + 0.2 + i * 0.15 }} />)}
      <g mask="url(#caneta)">
        <path d={letras.join("")} fill={CREME} stroke={CREME} strokeWidth="30" />
        {letras.map((d) => <path key={d.slice(0, 20)} d={d} fill={VINHO} stroke={OURO} strokeWidth="13" paintOrder="stroke" />)}
      </g>
      {soltas.map(([d, delay]) => <m.g key={delay} {...pula(delay)}><path d={d} fill={CREME} stroke={CREME} strokeWidth="30" /><path d={d} fill={VINHO} stroke={OURO} strokeWidth="13" paintOrder="stroke" /></m.g>)}
    </svg>
  );
}
