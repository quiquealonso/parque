// proves_realtime.js — Fase 4 (plan.md, apartado 10: "Prueba pequeña del WebSocket")
// Componente TEMPORAL de prueba: abrir #/proves en dos pestañas con login, escuchar la misma
// partida en las dos, pulsar "Canviar fila" en una y ver que el cambio llega a la otra.
// En la fase 5 lo sustituye la página de la partida de verdad.
import { escoltarPartida } from "../services/realtime.js";
import {
  insertTable, patchTable, deleteTable, sessioSubject, TAULA_PARTIDES,
} from "../services/supaservice.js";
import { crearEstat } from "../joc/regles.js";
import { generarLlavors } from "../joc/grafic.js";

export { provesRealtime }

// [Fase 4] provesRealtime(): crea la página de prueba y la DEVUELVE.
//   → llama a:   escoltarPartida() (services/realtime.js),
//                insertTable(), patchTable(), deleteTable() (services/supaservice.js),
//                crearEstat() (joc/regles.js), generarLlavors() (joc/grafic.js)
//   ← se usa en: router() (router.js, case "#/proves")
function provesRealtime() {
  const template = `
  <div class="container py-3" style="max-width: 640px">
    <h2>Prova del WebSocket</h2>
    <p class="fg-3">Obre aquesta pàgina en dues pestanyes, escolta la mateixa partida i canvia la fila en una.</p>
    <div class="hstack flex-wrap gap-2 mb-3">
      <button class="btn-outline theme-primary" id="crear">Crear partida de prova</button>
      <input class="form-control" style="width: 8rem" type="number" id="partidaId" placeholder="id">
      <button class="btn-solid theme-primary" id="escoltar">Escoltar</button>
      <button class="btn-solid theme-success" id="canviar" disabled>Canviar fila</button>
      <button class="btn-outline theme-danger" id="esborrar">Esborrar</button>
    </div>
    <p id="estat" class="mb-2"></p>
    <ul id="log" class="vstack gap-1 small"></ul>
  </div>`;
  const div = document.createElement("div");
  div.innerHTML = template;
  const pagina = div.firstElementChild;

  // 1. Elementos
  const inputId = pagina.querySelector("#partidaId");
  const botoCanviar = pagina.querySelector("#canviar");
  const estat = pagina.querySelector("#estat");
  const log = pagina.querySelector("#log");

  let subscripcio = null;   // la escucha actual (para cerrarla)
  let ultimaFila = null;    // lo último que ha llegado

  const apuntar = (text) => {
    const li = document.createElement("li");
    li.textContent = `${new Date().toLocaleTimeString()} — ${text}`;
    log.prepend(li);
  };

  // Sin login no se puede (las políticas RLS son para "authenticated")
  if (!sessioSubject.getValue()) {
    estat.textContent = "Cal fer login per provar el WebSocket.";
    pagina.querySelectorAll("button, input").forEach((el) => (el.disabled = true));
    return pagina;
  }

  // 2. Crear una partida con el estado inicial (crearEstat) → POST partides
  pagina.querySelector("#crear").addEventListener("click", async () => {
    try {
      const userId = sessioSubject.getValue();
      const estatJoc = crearEstat({ id: userId, nom: "prova" }, generarLlavors(16, Math.random));
      const noves = await insertTable(TAULA_PARTIDES, JSON.stringify({ jugador1: userId, estat: estatJoc }));
      inputId.value = noves[0].id;
      apuntar(`Partida ${noves[0].id} creada`);
    } catch (error) {
      apuntar(`Error creant: ${error.message}`);
    }
  });

  // 3. Escuchar la partida por el WebSocket
  pagina.querySelector("#escoltar").addEventListener("click", () => {
    subscripcio?.unsubscribe();   // si ya escuchaba otra, cerrarla
    const id = inputId.value;
    estat.textContent = `Escoltant la partida ${id}...`;
    subscripcio = escoltarPartida(id).subscribe({
      next: (fila) => {
        ultimaFila = fila;
        botoCanviar.disabled = false;
        apuntar(`Rebut: partida ${fila.id}, versio ${fila.versio}`);
      },
      error: (error) => {
        estat.textContent = `Error: ${error.message}`;
        console.error("Error en el WebSocket:", error);
      },
    });
  });

  // 4. Cambiar la fila: versio + 1 → PATCH → Supabase → WebSocket → las dos pestañas
  botoCanviar.addEventListener("click", async () => {
    try {
      await patchTable(TAULA_PARTIDES, ultimaFila.id, JSON.stringify({ versio: ultimaFila.versio + 1 }));
      apuntar(`Enviat: versio ${ultimaFila.versio + 1}`);
    } catch (error) {
      apuntar(`Error canviant: ${error.message}`);
    }
  });

  // 5. Borrar la partida de prueba
  pagina.querySelector("#esborrar").addEventListener("click", async () => {
    try {
      subscripcio?.unsubscribe();
      await deleteTable(TAULA_PARTIDES, inputId.value);
      apuntar(`Partida ${inputId.value} esborrada`);
      botoCanviar.disabled = true;
      estat.textContent = "";
    } catch (error) {
      apuntar(`Error esborrant: ${error.message}`);
    }
  });

  // 6. Al salir de la página, cerrar el WebSocket
  window.addEventListener("hashchange", () => subscripcio?.unsubscribe(), { once: true });

  return pagina;
}
