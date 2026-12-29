import type { CSSProperties, ReactNode } from "react";
import type { Etapa } from "../compartilhado/pedido.ts";

/**
 * Uma cena por etapa, para entender de longe onde o pedido está, em um quadro de 400 por 240.
 * O que se move é uma `Peca`, um svg só dela: a placa de vídeo a leva sozinha. Dentro de um svg só, o celular redesenhava a cena inteira a cada quadro.
 */
const Fundo = ({ children }: { children: ReactNode }) => <svg viewBox="0 0 400 240" className="absolute inset-0 size-full">{children}</svg>;
/** `em` é a caixa dela no quadro: [x, y, largura, altura]. */
const lugar = ([x, y, l, a]: number[]): CSSProperties => ({ left: `${x / 4}%`, top: `${y / 2.4}%`, width: `${l / 4}%`, height: `${a / 2.4}%` });
const Peca = ({ em, className, d = 0, origem, children }: { em: number[]; className: string; d?: number; origem?: string; children: ReactNode }) => (
  <svg viewBox={em.join(" ")} className={`absolute overflow-visible ${className}`} style={{ ...lugar(em), animationDelay: `${d}s`, transformOrigin: origem }}>{children}</svg>
);

const VINHO = "#850e1c", OURO = "#e8c87d", CREME = "#faf0d2", VERDE = "#1b442a", MASSA = "#d9974a", QUEIJO = "#f3cb6b", TOMATE = "#c93a28", TIJOLO = "#a4492f", ESCURO = "#1c120d";
const ESTRELA = "M0-10 2.600-2.600 10 0 2.600 2.600 0 10-2.600 2.600-10 0-2.600-2.600z";
const Estrela = ({ x, y, r = 1, d }: { x: number; y: number; r?: number; d?: number }) => <Peca em={[x - 10 * r, y - 10 * r, 20 * r, 20 * r]} className="pisca" d={d}><path d={ESTRELA} fill={OURO} transform={`translate(${x} ${y}) scale(${r})`} /></Peca>;
const Vapor = ({ x, y }: { x: number; y: number }) => [-26, 0, 26].map((dx, i) => (
  <Peca key={dx} em={[x + dx - 9, y - 48, 18, 50]} className="vapor" d={i * 0.7}><path d={`M${x + dx} ${y}c-8-9 8-15 0-25s6-13 1-20`} fill="none" stroke={CREME} strokeWidth={4} strokeLinecap="round" /></Peca>
));
/** De cima, com 8 pedaços. Quem usa achata para dar a perspectiva. */
const Pizza = ({ falta }: { falta?: boolean }) => (
  <g>
    <path d={falta ? "M0 0 0-70A70 70 0 1 0 49.500-49.500z" : "M-70 0a70 70 0 1 0 140 0 70 70 0 1 0-140 0"} fill={MASSA} />
    <path d={falta ? "M0 0 0-59A59 59 0 1 0 41.700-41.700z" : "M-59 0a59 59 0 1 0 118 0 59 59 0 1 0-118 0"} fill={QUEIJO} />
    {[[-32, -24], [-8, 34], [34, 14], [-38, 18], [12, -8], [-10, -42], [28, 40]].map(([x, y]) => <circle key={x} cx={x} cy={y} r={9.5} fill={TOMATE} />)}
    {[[-14, -14, 30], [38, -8, 80], [-24, 40, -20], [8, 16, 140]].map(([x, y, g]) => <path key={x} d="M-8 0C-4-6 4-6 8 0 4 6-4 6-8 0z" fill={VERDE} transform={`translate(${x} ${y}) rotate(${g})`} />)}
    <path d={falta ? "M-59 0h118M-41.700 41.700 0 0M0 59V0M-41.700-41.700 41.700 41.700" : "M-59 0h118M0-59V59M-41.700-41.700 41.700 41.700M41.700-41.700-41.700 41.700"} stroke={MASSA} strokeWidth={1.8} opacity={0.75} />
  </g>
);

const Comanda = ({ numero, parada }: { numero: number; parada?: boolean }) => (
  <>
    <Fundo>
    <path d="M60 34H340" stroke={OURO} strokeWidth={7} strokeLinecap="round" />
    <path d="M70 34v-14M330 34v-14" stroke={OURO} strokeWidth={5} strokeLinecap="round" />
    <g opacity={0.4} fill={CREME}><path d="M88 38h50v66l-8-6-8 6-9-6-8 6-9-6-8 6z" /><path d="M262 38h50v52l-8-6-8 6-9-6-8 6-9-6-8 6z" /></g>
    </Fundo>
    <Peca em={[140, 20, 120, 185]} className={parada ? "" : "balanca"} origem="50% 7.6%">
      <path d="M144 38H256V200l-14-11-14 11-14-11-14 11-14-11-14 11-14-11-14 11z" fill={parada ? "#cfc4ab" : CREME} />
      <rect x={184} y={26} width={32} height={20} rx={5} fill={VINHO} />
      <text x={200} y={82} textAnchor="middle" fill={VINHO} fontSize={26} fontWeight={600} fontFamily="var(--font-titulo)" style={{ fontVariantNumeric: "lining-nums" }}>nº {numero}</text>
      {parada ? <path d="M172 108l56 50M228 108l-56 50" stroke={VINHO} strokeWidth={9} strokeLinecap="round" />
        : [104, 122, 140, 158].map((y, i) => <path key={y} d={`M162 ${y}h${[76, 58, 70, 40][i]}`} stroke="#6b5a53" strokeWidth={6} strokeLinecap="round" pathLength={1} className="risca" style={{ animationDelay: `${0.4 + i * 0.35}s` }} />)}
    </Peca>
    {!parada && <><Estrela x={42} y={112} r={1.2} /><Estrela x={360} y={132} r={0.9} d={0.8} /></>}
  </>
);

const Forno = () => (
  <>
    <Fundo>
    <path d="M62 214V136a138 122 0 0 1 276 0v78z" fill={TIJOLO} />
    <g stroke="#7f3522" strokeWidth={3} fill="none"><path d="M84 214v-76a116 101 0 0 1 232 0v76" /><path d="M200 14v24M146 22l9 23M254 22l-9 23M101 54l17 17M299 54l-17 17M70 98l21 8M330 98l-21 8M62 142h22M62 178h22M316 142h22M316 178h22" /></g>
    <path d="M106 214v-72a94 82 0 0 1 188 0v72z" fill={ESCURO} />
    </Fundo>
    <Peca em={[106, 60, 188, 154]} className="brasa"><path d="M106 214v-72a94 82 0 0 1 188 0v72z" fill="#ff7a2d" /></Peca>
    {[[142, 0.95, 0], [176, 1.3, 0.35], [214, 1.45, 0.15], [252, 1.05, 0.5]].map(([x, s, d]) => (
      <Peca key={x} em={[x - 19 * s, 176 - 56 * s, 38 * s, 56 * s]} className="chama" d={-d}><g transform={`translate(${x} 176) scale(${s})`}><path d="M0 0c-14 0-19-10-17-21C-15-33-4-38-5-54 9-46 19-31 17-17 16-5 9 0 0 0z" fill="#ef6a2a" /><path d="M0 0c-8 0-11-6-10-12C-8-20-2-23-2-33 7-27 11-18 10-10 9-3 5 0 0 0z" fill={OURO} /></g></Peca>
    ))}
    <Fundo><rect x={88} y={208} width={224} height={14} rx={4} fill="#c98e5c" /><ellipse cx={200} cy={195.600} rx={80} ry={27.400} fill="#6e4a2c" /></Fundo>
    <div className="absolute" style={{ ...lugar([130, 122, 140, 140]), transform: "scaleY(.36)" }}><svg viewBox="-70 -70 140 140" className="roda-devagar size-full"><Pizza /></svg></div>
    {[[120, 0], [168, 1.1], [236, 0.6], [282, 1.7]].map(([x, d]) => <Peca key={x} em={[x - 3, 147, 6, 6]} className="fagulha" d={d}><circle cx={x} cy={150} r={2.6} fill={OURO} /></Peca>)}
  </>
);

const Casa = ({ x, a, l = 46 }: { x: number; a: number; l?: number }) => <><path d={`M${x} 188v-${a}l${l / 2}-20 ${l / 2} 20v${a}z`} fill="#4a231b" /><path d={`M${x + l / 2 - 6} ${188 - a + 12}h12v14h-12z`} fill={OURO} opacity={0.8} /></>;
/** Metade da rua, com 400 de largura: duas delas em fila dão a volta sem emenda. */
const Rua = ({ x }: { x: number }) => (
  <g transform={`translate(${x})`}>
    <Casa x={6} a={52} /><Casa x={58} a={76} l={52} /><Casa x={176} a={60} /><Casa x={228} a={88} l={56} /><Casa x={332} a={56} l={50} />
    {[132, 150, 304].map((c) => <path key={c} d={`M${c} 188c-9-22-7-58 0-80 7 22 9 58 0 80z`} fill="#23452d" />)}
  </g>
);
const Moto = () => (
  <>
    <Fundo><circle cx={330} cy={52} r={22} fill={OURO} opacity={0.9} /></Fundo>
    <Peca em={[0, 80, 800, 108]} className="passa-rua"><Rua x={0} /><Rua x={400} /></Peca>
    <Fundo><path d="M0 188h400v52H0z" fill="#120b08" /></Fundo>
    <Peca em={[0, 216, 600, 12]} className="passa-faixa">{Array.from({ length: 12 }, (_, i) => <path key={i} d={`M${i * 50} 222h26`} stroke={OURO} strokeWidth={5} strokeLinecap="round" opacity={0.75} />)}</Peca>
    {[[60, 112], [38, 142], [66, 168]].map(([x, y], i) => <Peca key={y} em={[x - 2, y - 2, 38, 4]} className="vento" d={i * 0.25}><path d={`M${x} ${y}h34`} stroke={CREME} strokeWidth={4} strokeLinecap="round" opacity={0.7} /></Peca>)}
    <Peca em={[94, 46, 306, 144]} className="pula-moto">
      <path d="M256 112 400 88v72z" fill={OURO} opacity={0.16} />
      <path d="M112 128h46v10h-46z" fill="#6b5a53" />
      <rect x={96} y={72} width={62} height={56} rx={7} fill={VINHO} stroke={OURO} strokeWidth={3} />
      <g transform="translate(127 100) scale(1.5)"><path d={ESTRELA} fill={OURO} /></g>
      <path d="M184 128 216 134 220 172 207 174 200 148 178 146z" fill="#3b2a22" /><path d="M205 170h21c3 0 4 8 0 8h-21z" fill={ESCURO} />
      <path d="M170 136c-3-30 4-50 22-52 13 0 18 12 14 52z" fill={VERDE} />
      <path d="M194 98 234 112" stroke="#23593a" strokeWidth={12} strokeLinecap="round" />
      <circle cx={203} cy={66} r={14} fill="#e2ac83" />
      <path d="M185 66a18 18 0 0 1 36-3l-17 2v9h-15c-3 0-4-4-4-8z" fill={CREME} /><path d="M186 58c10-4 24-5 34-1" stroke={VINHO} strokeWidth={4} fill="none" />
      <path d="M132 180c-6-28 10-44 38-44h30c8 10 12 26 8 44z" fill={TOMATE} /><path d="M150 134h50c4 0 4 9 0 9h-50c-5 0-5-9 0-9z" fill={ESCURO} />
      <path d="M204 168h50v12h-50z" fill="#a52d1f" /><path d="M234 104h13c4 28 11 48 22 62l-14 14c-13-18-20-42-21-76z" fill={TOMATE} />
      <path d="M228 106 246 102" stroke={ESCURO} strokeWidth={6} strokeLinecap="round" /><circle cx={252} cy={113} r={6.500} fill={OURO} />
      <path d="M244 184a27 27 0 0 1 54 0h-9a18 18 0 0 0-36 0z" fill="#a52d1f" />
    </Peca>
    <Fundo>{[158, 271].map((x) => <g key={x}><circle cx={x} cy={188} r={21} fill={ESCURO} /><circle cx={x} cy={188} r={12} fill={CREME} /></g>)}</Fundo>
    {[158, 271].map((x) => <Peca key={x} em={[x - 12, 176, 24, 24]} className="gira-roda"><path d={`M${x - 11} 188h22M${x} 177v22`} stroke="#6b5a53" strokeWidth={3} /></Peca>)}
  </>
);

const Pronto = () => (
  <>
    <Fundo><path d="M0 196h400v44H0z" fill="#5a2f1f" /><path d="M0 196h400v7H0z" fill={OURO} opacity={0.65} /></Fundo>
    <Vapor x={158} y={98} />
    <Fundo>
    <path d="M64 146 88 114H228L252 146z" fill={CREME} /><path d="M64 146h188v50H64z" fill={VINHO} />
    <g transform="translate(158 171) scale(1.700)"><path d={ESTRELA} fill={OURO} /></g><path d="M84 171h44M188 171h44" stroke={OURO} strokeWidth={3} strokeLinecap="round" />
    <path d="M270 188h84v8h-84z" fill="#b8924a" />
    </Fundo>
    <Peca em={[276, 144, 72, 46]} className="toca" origem="50% 100%"><path d="M278 188a34 32 0 0 1 68 0z" fill={OURO} /><path d="M290 178a24 22 0 0 1 12-14" stroke={CREME} strokeWidth={4} fill="none" strokeLinecap="round" /><circle cx={312} cy={152} r={6} fill={OURO} /></Peca>
    <Peca em={[264, 118, 96, 24]} className="pisca"><path d="M276 140l-9-9M312 134v-13M348 140l9-9" stroke={OURO} strokeWidth={4} strokeLinecap="round" /></Peca>
  </>
);

const Mesa = () => (
  <>
    <Fundo>
    <path d="M0 176h400v64H0z" fill="#5a2f1f" /><path d="M0 176h400v6H0z" fill="#74402b" />
    <path d="M96 22H304L312 146H88z" fill={VERDE} stroke={OURO} strokeWidth={3} strokeLinejoin="round" /><image href="/marca/logo-foto.svg" x={112} y={36} width={124} height={54.800} />
    <path d="M88 146H312L340 214H60z" fill={CREME} /><path d="M60 214h280v12H60z" fill="#dccda5" />
    <g transform="translate(200 178) scale(1.350 .44)"><Pizza falta /></g>
    </Fundo>
    <Vapor x={176} y={150} />
    <Peca em={[200, 84, 72, 76]} className="fatia"><g transform="translate(222 156) rotate(16) scale(.95)"><path d="M0 0-15-56a58 58 0 0 1 42 0z" fill={QUEIJO} /><path d="M-15-56a58 58 0 0 1 42 0l3-10a70 70 0 0 0-48 0z" fill={MASSA} /><circle cx={4} cy={-38} r={8} fill={TOMATE} /></g></Peca>
    {[[36, 60, 1.6, 0], [66, 118, 1, 0.5], [364, 52, 1.300, 0.3], [340, 112, 1.700, 0.9], [28, 150, 1, 1.2], [378, 154, 1, 0.7]].map(([x, y, r, d]) => <Estrela key={x} x={x} y={y} r={r} d={d} />)}
  </>
);

export const Cena = ({ etapa, entrega, numero }: { etapa: Etapa; entrega: boolean; numero: number }) => (
  <div aria-hidden className="cena relative aspect-5/3 w-full overflow-hidden">
    {etapa === "preparo" ? <Forno /> : etapa === "saiu" ? entrega ? <Moto /> : <Pronto /> : etapa === "entregue" ? <Mesa /> : <Comanda numero={numero} parada={etapa === "cancelado"} />}
  </div>
);
