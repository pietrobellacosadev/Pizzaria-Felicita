import { useState } from "react";

export type Endereco = { id: number; cep: string; rua: string; numero: string; complemento: string; bairro: string; cidade: string };
export type Eu = { nome: string; telefone: string; email: string; equipe: boolean; enderecos: Endereco[] };

/** O e-mail já foi confirmado, mas o cadastro ainda não terminou. O nome vem do Google. */
export type Novo = { nome: string; email: string };

/** Guarda, só nesta aba, o acesso em andamento. Sai assim que a conta abre. */
export const ACESSO = "felicita:acesso2";

export async function api<T = unknown>(rota: string, corpo?: unknown, metodo = corpo === undefined ? "GET" : "POST"): Promise<T> {
  const r = await fetch(`/api${rota}`, { method: metodo, headers: corpo === undefined ? undefined : { "content-type": corpo instanceof Blob ? corpo.type : "application/json" }, body: corpo === undefined || corpo instanceof Blob ? corpo : JSON.stringify(corpo) }).catch(() => {
    throw new Error("Sem conexão. Confira a internet e tente de novo.");
  });
  const dados = await r.json().catch(() => null);
  if (r.status === 401) dispatchEvent(new Event("sem-sessao"));
  if (!r.ok) throw new Error(dados?.erro ?? "Algo deu errado. Tente de novo.");
  return dados;
}

/** Executa uma ação guardando a espera e o erro. */
export function useAcao() {
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const executar = async (f: () => Promise<unknown>) => {
    setOcupado(true);
    setErro("");
    try {
      await f();
    } catch (e) {
      setErro((e as Error).message);
    } finally {
      setOcupado(false);
    }
  };
  return { ocupado, erro, setErro, executar };
}

/** "1.234,50" vira 123450 e vazio vira null; devolve NaN se não for um valor. */
export const centavos = (s: string) => {
  const limpo = s.replace(/[R$\s]/g, "");
  if (!limpo) return null;
  // Ponto só separa milhar: "45.50" é recusado em vez de virar R$ 4.550,00.
  return /^(\d+|\d{1,3}(\.\d{3})+)(,\d{1,2})?$/.test(limpo) ? Math.round(Number(limpo.replaceAll(".", "").replace(",", ".")) * 100) : NaN;
};
export const zap = (t: string, texto = "") => `https://wa.me/55${t}${texto && `?text=${encodeURIComponent(texto)}`}`;
