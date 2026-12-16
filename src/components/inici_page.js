// inici_page.js — Fases 5 y 6 (plan.md, apartado 6: #/inici)
// Componente: crear partida, partidas en espera (unirse / cancelar) y resumen del ranking. La DEVUELVE.
// La lista se pide con fetch cada 4 s (interval + switchMap), NO por WebSocket: si todos
// escucharan todas las partidas se pasaría el límite gratis de Realtime.
import { interval, startWith, switchMap, from, catchError, of } from "rxjs";
import {
  getTable, deleteTable, crearPartida, getPartidesEnEspera, unirsePartida, sessioSubject,
  TAULA_JUGADORS, TAULA_PARTIDES,
} from "../services/supaservice.js";
import { generarLlavors } from "../joc/grafic.js";
import { resumRanking } from "./ranking.js";

export { iniciPage, clauInici }

const REFRESC_ESPERA = 4000;   // ms entre peticiones de la lista de espera

// [Fase 5] clauInici(): clave de localStorage donde se guarda cuándo empezó una partida.
//   → llama a:   nada
//   ← se usa en: unirse (este fichero) y la página de la partida (partida_page.js)
function clauInici(id) {
  return `inici-partida-${id}`;
}

// [Fase 5] partidaEsperaHtml(): una fila de la lista de espera (STRING).
//   Si es mía: Entrar + Cancel·lar. Si es de otro: Unir-se.
//   → llama a:   nada
//   ← se usa en: iniciPage() con map(...).join("")
function partidaEsperaHtml(partida, userId) {
  const meva = partida.jugador1 === userId;
  const botons = meva
    ? `<a class="btn-outline theme-primary btn-sm" href="#/partida/${partida.id}">Entrar</a>
       <button class="btn-outline theme-danger btn-sm" data-accio="cancelar" data-id="${partida.id}">Cancel·lar</button>`
    : `<button class="btn-solid theme-success btn-sm" data-accio="unir" data-id="${partida.id}">Unir-se</button>`;
  return `
  <li class="hstack gap-2 py-1">
    <span class="me-auto">#${partida.id} — ${partida.estat.jugadors[0].nom}${meva ? " (tu)" : ""}</span>
    ${botons}
  </li>`;
}

// [Fase 5] iniciPage(): crea la página de inicio y la DEVUELVE.
//   → llama a:   getTable(), crearPartida(), getPartidesEnEspera(), unirsePartida(), deleteTable()
//                (services/supaservice.js), generarLlavors() (joc/grafic.js), resumRanking() (ranking.js)
//   ← se usa en: router() (router.js, case "#/inici")
function iniciPage() {
  const template = `
  <div class="container py-3" style="max-width: 720px">
    <div class="hstack gap-3 mb-3">
      <h2 class="me-auto mb-0">Inici</h2>
      <button class="btn-solid theme-primary" id="crear">Crear partida 1 vs 1</button>
    </div>
    <p id="missatge" class="fg-danger"></p>
    <h4>Partides en espera</h4>
    <ul id="espera" class="list-unstyled"></ul>
  </div>`;
  const div = document.createElement("div");
  div.innerHTML = template;
  const pagina = div.firstElementChild;

  const userId = sessioSubject.getValue();
  const missatge = pagina.querySelector("#missatge");
  const llistaEspera = pagina.querySelector("#espera");
  let partidesEnEspera = [];

  // 1. Mis datos (nombre) una vez: hacen falta para crear y para unirse
  const jugadorPromesa = getTable(TAULA_JUGADORS, { id: `eq.${userId}` })
    .then((files) => ({ id: userId, nom: files[0]?.nom || "Jugador" }));

  // 2. Crear partida → POST → ir a la partida (a esperar rival)
  pagina.querySelector("#crear").addEventListener("click", async () => {
    try {
      const partida = await crearPartida(await jugadorPromesa, generarLlavors(16, Math.random));
      window.location.hash = `#/partida/${partida.id}`;
    } catch (error) {
      console.error("Error creant la partida:", error);
      missatge.textContent = "No s'ha pogut crear la partida.";
    }
  });

  // 3. Lista de espera: fetch cada 4 s. Si una petición falla, se sigue con la siguiente.
  const subscripcio = interval(REFRESC_ESPERA).pipe(
    startWith(0),
    switchMap(() => from(getPartidesEnEspera(Date.now())).pipe(
      catchError((error) => {
        console.error("Error llegint les partides en espera:", error);
        return of(partidesEnEspera);
      })
    ))
  ).subscribe((partides) => {
    partidesEnEspera = partides;
    llistaEspera.innerHTML = partides.length
      ? partides.map((p) => partidaEsperaHtml(p, userId)).join("")
      : "<li class='fg-3'>No hi ha cap partida en espera. Crea'n una!</li>";
  });

  // 4. Botones de la lista (un solo listener)
  llistaEspera.addEventListener("click", async (event) => {
    const boto = event.target.closest("button[data-accio]");
    if (!boto) return;
    const id = Number(boto.dataset.id);
    boto.disabled = true;
    try {
      if (boto.dataset.accio === "unir") {
        // Unirse: PATCH con jugador2=is.null → el contador empieza AHORA para mí
        const partida = partidesEnEspera.find((p) => p.id === id);
        await unirsePartida(partida, await jugadorPromesa);
        localStorage.setItem(clauInici(id), Date.now());
        window.location.hash = `#/partida/${id}`;
      } else {
        await deleteTable(TAULA_PARTIDES, id);
        boto.closest("li").remove();
      }
    } catch (error) {
      console.error("Error amb la partida:", error);
      missatge.textContent = error.message.includes("abans") ? error.message : "No s'ha pogut fer.";
      boto.disabled = false;
    }
  });

  // 5. Resumen del ranking (fase 6) debajo de la lista
  pagina.append(resumRanking());

  // 6. Al salir de la página, dejar de pedir la lista
  window.addEventListener("hashchange", () => subscripcio.unsubscribe(), { once: true });

  return pagina;
}
