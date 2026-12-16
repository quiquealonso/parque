// solitari_page.js — Fase 2 (plan.md, apartado 2 "Solitario")
// Componente: la página del solitario. Crea su div, engancha sus listeners y lo DEVUELVE.
// Sin login: el estado vive en memoria (jugadorSubject); al recargar la página se pierde.
// En la fase 3, con login, se cargará y guardará en la tabla "jugadors".
import { BehaviorSubject, interval, startWith } from "rxjs";
import { generarLlavors, seguentLlavor, PASSOS_FUTURS } from "../joc/grafic.js";
import { SALDO_INICIAL } from "../joc/regles.js";
import {
  validarApostaSolitari, apostarSolitari, aplicarRecarrega, tempsFinsRecarrega, formatarTemps,
} from "../joc/solitari.js";
import { graficSvg, graficCard } from "./grafic.js";

export { solitariPage, jugadorSubject }

const NUM_GRAFICS = 4;
const VELOCITAT = 220;   // ms por paso futuro: 9 pasos ≈ 2 s

// Estado del jugador: quien esté suscrito (la cabecera de la página) se repinta solo.
const jugadorSubject = new BehaviorSubject({
  saldo: SALDO_INICIAL, encerts: 0, jugades: 0, ultima: Date.now(),
});

// [Fase 2] esperar(): promesa que se resuelve pasados "ms" milisegundos (para la animación).
//   → llama a:   setTimeout
//   ← se usa en: apostar() (este fichero)
function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// [Fase 2] solitariPage(): crea la página entera y la DEVUELVE (no la pinta).
//   → llama a:   graficCard() (components/grafic.js), apostar() (este fichero),
//                aplicarRecarrega(), tempsFinsRecarrega(), formatarTemps() (src/joc/solitari.js)
//   ← se usa en: router.js (se crea una vez y se enseña en case "#/solitari")
function solitariPage() {
  const template = `
  <div class="container py-3">
    <div class="hstack flex-wrap gap-3 mb-3">
      <h2 class="me-auto mb-0">Solitari</h2>
      <div>Saldo: <strong id="saldo"></strong></div>
      <div>Encerts: <span id="encerts"></span> / <span id="jugades"></span></div>
      <div id="recarrega" class="fg-3"></div>
    </div>
    <div class="hstack gap-2 mb-3">
      <span>Quantitat:</span>
      <div class="btn-group" role="group" aria-label="Quantitat">
        <label class="btn-outline btn-check"><input type="radio" name="quantitat" value="10" checked> 10</label>
        <label class="btn-outline btn-check"><input type="radio" name="quantitat" value="25"> 25</label>
        <label class="btn-outline btn-check"><input type="radio" name="quantitat" value="50"> 50</label>
      </div>
    </div>
    <p id="missatge" class="mb-3">Tria un gràfic: Long si creus que puja, Short si creus que baixa.</p>
    <div id="grafics" class="row g-3"></div>
  </div>`;

  const divPage = document.createElement("div");
  divPage.innerHTML = template;
  const pagina = divPage.firstElementChild;

  // 1. Elementos de la página
  const saldoSpan = pagina.querySelector("#saldo");
  const encertsSpan = pagina.querySelector("#encerts");
  const jugadesSpan = pagina.querySelector("#jugades");
  const recarregaDiv = pagina.querySelector("#recarrega");
  const missatge = pagina.querySelector("#missatge");
  const graficsDiv = pagina.querySelector("#grafics");

  // 2. Los gráficos: una semilla al azar por gráfico
  let llavors = generarLlavors(NUM_GRAFICS, Math.random);
  let apostant = false;   // solo una apuesta a la vez

  const pintarGrafics = () => {
    graficsDiv.innerHTML = llavors.map(graficCard).join("");
  };
  pintarGrafics();

  // 3. Cabecera reactiva: cada cambio del jugador se pinta aquí
  jugadorSubject.subscribe((jugador) => {
    saldoSpan.textContent = jugador.saldo;
    encertsSpan.textContent = jugador.encerts;
    jugadesSpan.textContent = jugador.jugades;
  });

  // 4. Cuenta atrás del +10: cada segundo se aplica la recarga y se pinta lo que falta
  interval(1000).pipe(startWith(0)).subscribe(() => {
    const ara = Date.now();
    const jugador = jugadorSubject.getValue();
    const nou = aplicarRecarrega(jugador, ara);
    if (nou.saldo !== jugador.saldo) jugadorSubject.next(nou);
    recarregaDiv.textContent = `Pròxim +10 en ${formatarTemps(tempsFinsRecarrega(nou.ultima, ara))}`;
  });

  // 5. Clic en Long / Short (un solo listener para todas las tarjetas)
  graficsDiv.addEventListener("click", async (event) => {
    const boto = event.target.closest("button[data-tipus]");
    if (!boto || apostant) return;
    const index = parseInt(boto.closest("[data-index]").dataset.index);
    const quantitat = parseInt(pagina.querySelector("input[name=quantitat]:checked").value);

    apostant = true;
    try {
      const resultat = await apostar(index, boto.dataset.tipus, quantitat);
      if (resultat) {
        llavors = llavors.map((llavor, i) => (i === index ? seguentLlavor(llavor) : llavor));   // gráfico nuevo
        pintarGrafics();
      }
    } finally {
      apostant = false;
    }
  });

  // [Fase 2] apostar(): una apuesta completa: valida, descuenta, anima 2 s y suma el resultado.
  //   Devuelve el resultado o null si no vale (y lo explica en #missatge).
  //   → llama a:   validarApostaSolitari(), apostarSolitari(), aplicarRecarrega() (src/joc/solitari.js),
  //                graficSvg() (components/grafic.js), esperar() (este fichero)
  //   ← se usa en: el clic en Long / Short (punto 5)
  async function apostar(index, tipus, quantitat) {
    const jugador = jugadorSubject.getValue();
    // 1. ¿Vale la apuesta?
    const error = validarApostaSolitari(jugador, tipus, quantitat);
    if (error) {
      missatge.textContent = error === "Saldo insuficient"
        ? "Saldo insuficient: aposta menys o espera el pròxim +10."
        : error;
      return null;
    }

    // 2. El resultado sale de la semilla (ya se sabe), pero se enseña poco a poco
    const resultat = apostarSolitari(jugador, llavors[index], tipus, quantitat);
    jugadorSubject.next({ ...jugador, saldo: jugador.saldo - quantitat });   // al abrir se descuenta
    graficsDiv.querySelectorAll("button").forEach((b) => (b.disabled = true));
    missatge.textContent = `${tipus.toUpperCase()} de ${quantitat} al gràfic ${index + 1}...`;

    // 3. Animación: el mercado avanza los 9 pasos futuros
    const divGrafic = graficsDiv.querySelector(`[data-index="${index}"] .grafic`);
    for (let pas = 1; pas <= PASSOS_FUTURS; pas++) {
      await esperar(VELOCITAT);
      divGrafic.innerHTML = graficSvg(llavors[index], pas);
    }

    // 4. Resultado final (con la recarga al día, por si ha pasado un +10 durante la animación)
    jugadorSubject.next(aplicarRecarrega(resultat.jugador, Date.now()));
    missatge.textContent = resultat.encert
      ? `Encert! +${quantitat} (gràfic ${index + 1})`
      : `Fallada: -${quantitat} (gràfic ${index + 1})`;
    await esperar(800);   // que se vea el final antes de cambiar el gráfico
    return resultat;
  }

  return pagina;
}
