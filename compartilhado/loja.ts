export const WHATSAPP = "1936292378";
export const RUA = "Rua Fortunato Lira, 451", BAIRRO = "Jardim Boa Esperança", CIDADE = "Santa Bárbara d'Oeste";
export const ENDERECO = `${RUA}, ${BAIRRO}, ${CIDADE}`;
/** O link de avaliar da ficha da pizzaria no Google (no Perfil da Empresa, em "Pedir avaliações"). Vazio, o site não fala de avaliação. */
export const AVALIAR = "";
/** O que o Google Maps procura, já no formato de link. Sem CEP: rua e número bastam para cair no ponto certo. */
export const LUGAR = encodeURIComponent(`${ENDERECO}, SP`);
/** Dias em que abre (0 é domingo) e o horário, na hora de Brasília. Mudou o dia? Mude também HORARIO.dias e SEMANA, logo abaixo. */
const DIAS = [5, 6, 0], ABRE = 18, FECHA = 22;
export const HORARIO = { dias: "Sexta a domingo", horas: `das ${ABRE}h às ${FECHA}h` };
export const SEMANA = [["Segunda a quinta", "Fechado"], ["Sexta", `${ABRE}h às ${FECHA}h`], ["Sábado", `${ABRE}h às ${FECHA}h`], ["Domingo", `${ABRE}h às ${FECHA}h`]];
const NOMES = ["domingo", "segunda", "terça", "quarta", "quinta", "sexta", "sábado"];

/** Se a pizzaria está recebendo pedidos, e a frase que explica. */
export function situacao(data = new Date()) {
  const [dia, relogio] = data.toLocaleString("sv-SE", { timeZone: "America/Sao_Paulo" }).split(" ");
  const hoje = new Date(`${dia}T12:00:00Z`).getUTCDay(), hora = Number(relogio.slice(0, 2));
  if (DIAS.includes(hoje) && hora >= ABRE && hora < FECHA) return { aberta: true, texto: `Aberto até ${FECHA}h` };
  let falta = hora < ABRE ? 0 : 1;
  while (!DIAS.includes((hoje + falta) % 7)) falta++;
  return { aberta: false, texto: `Abre ${["hoje", "amanhã"][falta] ?? NOMES[(hoje + falta) % 7]} às ${ABRE}h` };
}
