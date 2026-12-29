import { useLayoutEffect, useRef } from "react";

let logo: HTMLElement;

/** A logo já está no index.html (ver Abertura.tsx), se movendo desde antes de o programa carregar. Aqui ela só muda de lugar. */
export function LogoAnimada() {
  const lugar = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (logo && lugar.current!.contains(logo)) return;
    const abertura = document.getElementById("abertura");
    logo ??= (abertura ?? document.querySelector("template")!.content).querySelector(".logo")!;
    const andando = () => logo.getAnimations({ subtree: true });
    // Com o programa ainda carregando, o navegador não diz quando a animação começou: vale a hora anotada no index.html.
    const desde = abertura && (andando()[0]?.startTime ?? abertura.dataset.desde);
    lugar.current!.append(logo);
    abertura?.remove();
    // Mudar de lugar recomeça a animação: ela volta para a hora em que começou. Quem retorna ao Início a vê desde o começo.
    if (desde) andando().forEach((a) => (a.startTime = Number(desde)));
  }, []);
  return <h1 ref={lugar} className="relative grid w-full justify-items-center" />;
}
