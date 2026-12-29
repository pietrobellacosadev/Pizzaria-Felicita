import { Link } from "react-router";
import { ENDERECO } from "../compartilhado/loja.ts";
import { linkZap, Topo } from "./ui.tsx";

// Mudou o que o servidor guarda, por quanto tempo ou com quem fala? Mude aqui também: o Google exige esta página, e ela precisa dizer a verdade.
const PARTES: [string, string[]][] = [
  ["O que guardamos", [
    "Nome, telefone, e-mail, endereços de entrega e os pedidos que você faz pelo site.",
    "Se você entra com o Google, recebemos dele só seu nome e seu e-mail. A senha nunca passa por nós.",
    "Se você cria uma senha, ela é embaralhada antes de sair do seu aparelho, e ninguém da pizzaria consegue ler.",
    "Quando você pede um código por e-mail ou erra a senha, guardamos também o endereço de internet da sua conexão, para barrar abusos.",
    "O horário de cada etapa do pedido, e se você disse que recebeu e que avaliou.",
    "Se você liga as notificações, um endereço que o navegador cria para este aparelho. Ele não diz quem você é nem onde está.",
    "O site não recebe pagamento e não guarda dados de cartão.",
  ]],
  ["Para que usamos", [
    "Para abrir sua conta, preparar e entregar seus pedidos, avisar em que etapa eles estão e mostrar seu histórico.",
    "Não vendemos seus dados e não usamos para propaganda. Isso vale também para o que vem do Google.",
  ]],
  ["Quem participa", [
    "Cloudflare hospeda o site e o banco de dados.",
    "Google faz a entrada com a conta Google e mostra o mapa.",
    "Resend envia o código por e-mail.",
    "ViaCEP e BrasilAPI recebem o CEP para achar a rua.",
    "Unsplash fornece algumas fotos.",
    "As notificações passam pelo serviço do seu navegador (Google, Apple, Mozilla ou Microsoft), com o texto cifrado: só o seu aparelho consegue ler.",
    "O pedido é enviado por você no WhatsApp, e a conversa segue as regras dele.",
  ]],
  ["Por quanto tempo", [
    "Conta, endereços e pedidos ficam até você apagar.",
    "Os registros dos códigos e das tentativas de entrar são apagados depois de um dia. Um cadastro que não foi terminado vale por uma hora e depois é apagado.",
    "O endereço das notificações é apagado quando você sai da conta.",
    "Sua entrada fica aberta por 90 dias neste aparelho, com um cookie que serve só para isso. O carrinho e a escolha do tema ficam guardados no próprio aparelho.",
  ]],
];

export const Privacidade = () => (
  <>
    <Topo titulo="Privacidade" />
    <div className="mx-auto max-w-6xl px-4 pt-6 pb-36 md:px-8">
      <div className="grid max-w-2xl gap-10">
        <p>Como a Pizzaria Felicità cuida dos dados de quem pede pelo site.</p>
        {PARTES.map(([titulo, linhas]) => (
          <section key={titulo}>
            <h2 className="text-3xl!">{titulo}</h2>
            <ul className="mt-4 grid list-disc gap-2 pl-5 marker:text-acento">{linhas.map((l) => <li key={l}>{l}</li>)}</ul>
          </section>
        ))}
        <section>
          <h2 className="text-3xl!">Seus direitos</h2>
          <p className="mt-4">Você vê e corrige seus dados no <Link to="/perfil" className="font-semibold text-acento underline underline-offset-4">seu perfil</Link>. Lá também dá para apagar a conta, com endereços e pedidos. Se houver um pedido em preparo, espere ele chegar. As mensagens já enviadas no WhatsApp continuam na conversa.</p>
          <p className="mt-3">Para tirar dúvidas ou fazer um pedido sobre seus dados, fale com a gente no <a href={linkZap} target="_blank" rel="noreferrer" className="font-semibold text-acento underline underline-offset-4">WhatsApp</a> ou na {ENDERECO}.</p>
        </section>
        <p className="text-base text-cinza">Atualizado em 29 de dezembro de 2026.</p>
      </div>
    </div>
  </>
);
