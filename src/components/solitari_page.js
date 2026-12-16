// solitari_page.js — Fases 2 y 3 (plan.md, apartado 2 "Solitario")
// Componente: la página del solitario. Crea su div, engancha sus listeners y lo DEVUELVE.
// Sin login: el estado vive en memoria (jugadorSubject); al recargar la página se pierde.
// Con login (fase 3): se carga de la tabla "jugadors" y se guarda después de cada apuesta y recarga.
import { BehaviorSubject, interval, startWith } from "rxjs";
import { generarLlavors, seguentLlavor, PASSOS_FUTURS } from "../joc/grafic.js";
import {
  validarApostaSolitari, apostarSolitari, aplicarRecarrega, tempsFinsRecarrega, formatarTemps,
  nouJugadorSolitari, filaAJugador, jugadorAFila,
} from "../joc/solitari.js";
import { getTable, patchTable, sessioSubject, TAULA_JUGADORS } from "../services/supaservice.js";
import { graficSvg, graficCard } from "./grafic.js";

export { solitariPage, jugadorSubject }

const NUM_GRAFICS = 4;
const VELOCITAT = 220;   // ms por paso futuro: 9 pasos ≈ 2 s

// Estado del jugador: quien esté suscrito (la cabecera de la página) se repinta solo.
const jugadorSubject = new BehaviorSubject(nouJugadorSolitari(Date.now()));

// [Fase 2] esperar(): promesa que se resuelve pasados "ms" milisegundos (para la animación).
//   → llama a:   setTimeout
//   ← se usa en: apostar() (este fichero)
function esperar(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// [Fase 3] guardar(): con login, PATCH de la fila del jugador. Sin login no hace nada.
//   No se espera (no bloquea el juego); si falla, solo se avisa en la consola.
//   → llama a:   patchTable() (services/supaservice.js), jugadorAFila() (src/joc/solitari.js)
//   ← se usa en: apostar() y la cuenta atrás (solitariPage, este fichero)
function guardar(jugador) {
  const userId = sessioSubject.getValue();
  if (!userId) return;
  patchTable(TAULA_JUGADORS, userId, JSON.stringify(jugadorAFila(jugador)))
    .catch((error) => console.error("Error guardant el solitari:", error));
}

// [Fase 3] carregarJugador(): al cambiar la sesión, pone en jugadorSubject el jugador que toca.
//   Con login → su fila de "jugadors" (con la recarga del tiempo que ha estado fuera).
//   Sin login (o logout) → jugador nuevo con 100.
//   → llama a:   getTable() (services/supaservice.js), filaAJugador(), aplicarRecarrega(),
//                nouJugadorSolitari() (src/joc/solitari.js)
//   ← se usa en: sessioSubject.subscribe (solitariPage, este fichero)
async function carregarJugador(userId) {
  if (!userId) {
    jugadorSubject.next(nouJugadorSolitari(Date.now()));
    return;
  }
  try {
    const files = await getTable(TAULA_JUGADORS, { id: `eq.${userId}` });
    if (files.length) jugadorSubject.next(aplicarRecarrega(filaAJugador(files[0]), Date.now()));
  } catch (error) {
    console.error("Error carregant el solitari:", error);
  }
}

// [Fases 2-3] solitariPage(): crea la página entera y la DEVUELVE (no la pinta).
//   → llama a:   graficCard() (components/grafic.js), apostar(), guardar(), carregarJugador() (este fichero),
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
    <p id="avisLogin" class="fg-3 mb-2">Sense login no es guarda res. <a href="#/login">Entra</a> o <a href="#/register">registra't</a> per guardar el saldo.</p>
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
  const avisLogin = pagina.querySelector("#avisLogin");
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

  // 4. Sesión (fase 3): al hacer login / logout se carga el jugador que toca
  sessioSubject.subscribe((userId) => {
    avisLogin.hidden = Boolean(userId);
    carregarJugador(userId);
  });

  // 5. Cuenta atrás del +10: cada segundo se aplica la recarga y se pinta lo que falta
  interval(1000).pipe(startWith(0)).subscribe(() => {
    const ara = Date.now();
    const jugador = jugadorSubject.getValue();
    const nou = aplicarRecarrega(jugador, ara);
    if (nou.saldo !== jugador.saldo) {
      jugadorSubject.next(nou);
      guardar(nou);
    }
    recarregaDiv.textContent = `Pròxim +10 en ${formatarTemps(tempsFinsRecarrega(nou.ultima, ara))}`;
  });

  // 6. Clic en Long / Short (un solo listener para todas las tarjetas)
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

  // [Fases 2-3] apostar(): una apuesta completa: valida, guarda, descuenta, anima 2 s y suma el resultado.
  //   Devuelve el resultado o null si no vale (y lo explica en #missatge).
  //   → llama a:   validarApostaSolitari(), apostarSolitari(), aplicarRecarrega() (src/joc/solitari.js),
  //                guardar(), esperar() (este fichero), graficSvg() (components/grafic.js)
  //   ← se usa en: el clic en Long / Short (punto 6)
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

    // 2. El resultado sale de la semilla (ya se sabe) y se GUARDA YA:
    //    así recargar la página a media animación no sirve para hacer trampa.
    const resultat = apostarSolitari(jugador, llavors[index], tipus, quantitat);
    guardar(aplicarRecarrega(resultat.jugador, Date.now()));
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
