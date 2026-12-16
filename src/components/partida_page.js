// partida_page.js — Fase 5 (plan.md, apartados 2 "1 vs 1" y 5 "Cómo funciona una jugada online")
// Componente: la página de una partida 1 vs 1. La DEVUELVE; se repinta sola.
//   - El estado llega por el WebSocket (escoltarPartida) cada vez que alguien guarda.
//   - El reloj (ara) es local: ms desde que ESTE navegador vio entrar al segundo jugador.
//   - Los resultados no se guardan: cada navegador los calcula con resoldrePosicions(estat, ara).
//   - Una jugada = una sola escritura (guardarAmbVersio, que no pisa la del rival).
import { interval } from "rxjs";
import { escoltarPartida } from "../services/realtime.js";
import { guardarAmbVersio, deleteTable, sessioSubject, TAULA_PARTIDES } from "../services/supaservice.js";
import {
  validarJugada, aplicarJugada, resoldrePosicions, partidaAcabada, resultatFinal,
  passosMostrats, DURADA_PARTIDA,
} from "../joc/regles.js";
import { formatarTemps } from "../joc/solitari.js";
import { graficSvg } from "./grafic.js";
import { taulerHtml, marcadorHtml } from "./tauler.js";
import { clauInici } from "./inici_page.js";

export { partidaPage }

const REPINTAT = 200;   // ms entre repintados (reloj y animación de las posiciones)

// [Fase 5] partidaPage(): crea la página de la partida "id" y la DEVUELVE.
//   → llama a:   escoltarPartida() (services/realtime.js), guardarAmbVersio(), deleteTable()
//                (services/supaservice.js), reglas de joc/regles.js, taulerHtml(), marcadorHtml()
//   ← se usa en: router() (router.js, rutas "#/partida/:id")
function partidaPage(id) {
  const template = `
  <div class="container py-3">
    <div class="hstack gap-3 mb-2">
      <h2 class="me-auto mb-0">Partida #${id}</h2>
      <div id="temps" class="fs-3 fw-bold"></div>
    </div>
    <div id="marcador" class="vstack gap-1 mb-2"></div>
    <p id="missatge" class="mb-2">Carregant...</p>

    <div id="espera" hidden>
      <p>Esperant un rival... Quan entri, comença el compte enrere de 60 s.</p>
      <button class="btn-outline theme-danger" id="cancelar">Cancel·lar la partida</button>
    </div>

    <div id="joc" class="row g-3" hidden>
      <div class="md:col-7"><div id="tauler" class="tauler"></div></div>
      <div class="md:col-5">
        <div class="card"><div class="card-body vstack gap-2">
          <h5 id="titolCasella" class="mb-0">Tria una casella</h5>
          <div id="graficGran" class="grafic"></div>
          <p id="infoCasella" class="fg-3 mb-0"></p>
          <div class="btn-group" role="group" aria-label="Quantitat">
            <label class="btn-outline btn-check"><input type="radio" name="quantitat1v1" value="10" checked> 10</label>
            <label class="btn-outline btn-check"><input type="radio" name="quantitat1v1" value="25"> 25</label>
            <label class="btn-outline btn-check"><input type="radio" name="quantitat1v1" value="50"> 50</label>
          </div>
          <div class="hstack gap-2">
            <button class="btn-solid theme-success" data-tipus="long">Long ▲</button>
            <button class="btn-solid theme-danger" data-tipus="short">Short ▼</button>
          </div>
        </div></div>
      </div>
    </div>

    <div id="final" hidden></div>
  </div>`;
  const div = document.createElement("div");
  div.innerHTML = template;
  const pagina = div.firstElementChild;

  // 1. Elementos
  const $ = (selector) => pagina.querySelector(selector);
  const tempsDiv = $("#temps"), marcadorDiv = $("#marcador"), missatge = $("#missatge");
  const esperaDiv = $("#espera"), jocDiv = $("#joc"), finalDiv = $("#final"), taulerDiv = $("#tauler");
  const titolCasella = $("#titolCasella"), graficGran = $("#graficGran"), infoCasella = $("#infoCasella");

  // 2. Estado de la página
  const userId = sessioSubject.getValue();
  let partida = null;        // la última fila de "partides" que ha llegado
  let inici = null;          // Date.now() del momento en que empezó (para mí)
  let seleccionada = null;   // índice de la casilla elegida
  let jugant = false;        // hay una jugada guardándose
  let acabant = false;       // ya se ha intentado guardar el final
  let clauTauler = "";       // para no repintar el tablero si no ha cambiado nada

  const araPartida = () => Date.now() - inici;

  // [Fase 5] rebre(): llega una fila (WebSocket o respuesta de un PATCH propio) → estado de la página.
  //   Si llega una versión más vieja que la que ya tengo, se ignora (pueden llegar desordenadas).
  //   Cuando ya hay 2 jugadores, el reloj empieza (y se guarda en localStorage por si se recarga).
  //   → llama a:   pintar() (este fichero)
  //   ← se usa en: escoltarPartida().subscribe, jugar() y acabar() (este fichero)
  function rebre(fila) {
    if (partida && fila.versio < partida.versio) return;
    partida = fila;
    if (partida.estat.jugadors.length === 2 && inici === null) {
      inici = Number(localStorage.getItem(clauInici(id))) || Date.now();
      localStorage.setItem(clauInici(id), inici);
    }
    pintar();
  }

  // [Fase 5] pintar(): enseña la parte que toca (espera / juego / final) con el estado de AHORA.
  //   → llama a:   resoldrePosicions(), partidaAcabada(), passosMostrats() (joc/regles.js),
  //                taulerHtml(), marcadorHtml() (tauler.js), graficSvg() (grafic.js), acabar() (este fichero)
  //   ← se usa en: rebre() y el interval de repintado (este fichero)
  function pintar() {
    if (!partida) return;
    const meu = partida.estat.jugadors.findIndex((j) => j.id === userId);
    if (meu === -1) {
      missatge.textContent = "No ets jugador d'aquesta partida.";
      return;
    }

    // a) Esperando rival
    const esperant = partida.estat.jugadors.length < 2;
    esperaDiv.hidden = !esperant || partida.acabada;
    if (esperant) {
      missatge.textContent = "";
      marcadorDiv.innerHTML = marcadorHtml(partida.estat, meu);
      return;
    }

    // b) Partida acabada (guardada en Supabase): resultado final
    if (partida.acabada) {
      jocDiv.hidden = true;
      finalDiv.hidden = false;
      tempsDiv.textContent = "0:00";
      marcadorDiv.innerHTML = marcadorHtml(partida.estat, meu);
      missatge.textContent = "";
      const resultat = partida.guanyador === null ? "Empat!"
        : partida.guanyador === userId ? "Has guanyat! 🏆" : "Has perdut.";
      finalDiv.innerHTML = `<h3>${resultat}</h3><a class="btn-solid theme-primary" href="#/inici">Tornar a l'inici</a>`;
      return;
    }

    // c) Jugando: todo se calcula con el estado resuelto a "ara"
    const ara = araPartida();
    const estat = resoldrePosicions(partida.estat, ara);
    jocDiv.hidden = false;
    tempsDiv.textContent = formatarTemps(Math.max(0, DURADA_PARTIDA - ara));
    marcadorDiv.innerHTML = marcadorHtml(estat, meu);

    // El tablero solo se repinta si algo ha cambiado (si no, se perderían clics)
    const passos = estat.tauler.map((c) => (c.posicio ? passosMostrats(c.posicio, ara) : 0));
    const clau = JSON.stringify([estat.tauler, passos, seleccionada]);
    if (clau !== clauTauler) {
      clauTauler = clau;
      taulerDiv.innerHTML = taulerHtml(estat, meu, ara, seleccionada);
    }

    // Panel de la casilla elegida
    if (seleccionada !== null) {
      const casella = estat.tauler[seleccionada];
      titolCasella.textContent = `Casella ${seleccionada + 1}`;
      graficGran.innerHTML = graficSvg(casella.llavor, passos[seleccionada]);
      if (casella.posicio) infoCasella.textContent = "Bloquejada: hi ha una posició oberta.";
      else if (casella.amo === meu) infoCasella.textContent = `És teua (${casella.aposta}).`;
      else if (casella.amo !== null) infoCasella.textContent = `És del rival: per robar-la aposta ${casella.aposta} o més (+10 si encertes, -5 si falles).`;
      else infoCasella.textContent = "Lliure: si encertes, és teua.";
    }

    // ¿Se ha acabado? (60 s y nada abierto) → guardar el final
    if (partidaAcabada(estat, ara)) {
      missatge.textContent = "Temps! Calculant el resultat...";
      acabar();
    } else if (ara >= DURADA_PARTIDA) {
      missatge.textContent = "Temps! Es resolen les posicions obertes...";
    }
  }

  // [Fase 5] jugar(): abre un long/short en la casilla elegida → UNA escritura con versión.
  //   1. Validar con el estado de ahora (avisa sin hacer petición).
  //   2. guardarAmbVersio: aplica la jugada sobre la fila; si el rival se adelanta, recalcula.
  //   → llama a:   validarJugada(), aplicarJugada() (joc/regles.js), guardarAmbVersio() (supaservice.js)
  //   ← se usa en: clic en Long / Short (punto 4)
  async function jugar(tipus) {
    if (jugant || !partida || inici === null) return;
    if (seleccionada === null) {
      missatge.textContent = "Primer tria una casella.";
      return;
    }
    const meu = partida.estat.jugadors.findIndex((j) => j.id === userId);
    const quantitat = Number(pagina.querySelector("input[name=quantitat1v1]:checked").value);
    const jugada = { jugador: meu, casella: seleccionada, tipus, quantitat };

    const error = validarJugada(partida.estat, jugada, araPartida());
    if (error) {
      missatge.textContent = error;
      return;
    }
    jugant = true;
    try {
      const fila = await guardarAmbVersio(partida, (actual) => ({
        estat: aplicarJugada(actual.estat, jugada, araPartida()),
      }));
      missatge.textContent = `${tipus.toUpperCase()} de ${quantitat} a la casella ${seleccionada + 1}`;
      rebre(fila);
    } catch (e) {
      missatge.textContent = e.message;   // p.ej. "Casella bloquejada": el rival ha llegado antes
    } finally {
      jugant = false;
    }
  }

  // [Fase 5] acabar(): guarda el final (acabada + guanyador). Lo intentan los dos navegadores:
  //   el segundo recibe [] y, al releer la fila, ya está acabada → no hace nada.
  //   → llama a:   guardarAmbVersio() (supaservice.js), resultatFinal() (joc/regles.js)
  //   ← se usa en: pintar() (este fichero)
  function acabar() {
    if (acabant) return;
    acabant = true;
    guardarAmbVersio(partida, (actual) => (actual.acabada ? null : resultatFinal(actual.estat, araPartida())))
      .then(rebre)
      .catch((error) => {
        console.error("Error guardant el final:", error);
        acabant = false;   // se volverá a intentar en el siguiente repintado
      });
  }

  // 3. Escuchar la partida (WebSocket) y repintar a menudo (reloj y animaciones)
  const subscripcions = [
    escoltarPartida(id).subscribe({
      next: rebre,
      error: (error) => {
        console.error("Error en el WebSocket:", error);
        missatge.textContent = "S'ha perdut la connexió amb la partida.";
      },
    }),
    interval(REPINTAT).subscribe(() => pintar()),
  ];

  // Si en 5 s no ha llegado nada, la partida no existe (o se ha cancelado)
  setTimeout(() => {
    if (!partida) missatge.textContent = "Aquesta partida no existeix o s'ha cancel·lat.";
  }, 5000);

  // 4. Clics: elegir casilla y Long / Short
  taulerDiv.addEventListener("click", (event) => {
    const casella = event.target.closest("[data-casella]");
    if (!casella) return;
    seleccionada = Number(casella.dataset.casella);
    pintar();
  });
  pagina.querySelectorAll("button[data-tipus]").forEach((boto) =>
    boto.addEventListener("click", () => jugar(boto.dataset.tipus)));

  // 5. Cancelar mientras se espera rival
  $("#cancelar").addEventListener("click", async () => {
    try {
      await deleteTable(TAULA_PARTIDES, id);
      window.location.hash = "#/inici";
    } catch (error) {
      console.error("Error cancel·lant:", error);
      missatge.textContent = "No s'ha pogut cancel·lar.";
    }
  });

  // 6. Al salir: cerrar el WebSocket y el repintado
  window.addEventListener("hashchange", () => subscripcions.forEach((s) => s.unsubscribe()), { once: true });

  return pagina;
}
