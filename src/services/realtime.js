// realtime.js — Fases 4, 5 y ranking en directo (plan.md, apartado 5 "WebSocket sin SDK")
// Capa de DATOS: escucha cambios de tablas con el WebSocket de Supabase Realtime.
// Protocolo Phoenix a pelo: phx_join (suscribirse), heartbeat (seguir vivo), system (suscrito),
// postgres_changes (cambio).
//   - escoltarCanvis():  lo genérico (una tabla, un evento, un filtro).
//   - escoltarPartida(): los UPDATE de UNA partida (solo dentro de la partida).
//   - escoltarRanking(): los dos rankings en directo (jugadors + partides acabadas).
// No se escuchan todas las jugadas de todas las partidas (límite gratis: 100 mensajes/s):
// el ranking solo recibe las apuestas del solitario y las partidas que ACABAN.
import { Observable, from, of, EMPTY, combineLatest, concatMap, map, scan } from "rxjs";
import { getTable, getJugadorsRanking, getPartidesAcabades, TAULA_PARTIDES, TAULA_JUGADORS } from "./supaservice.js";
import { getRankingSolitari, getRanking1v1, actualitzarJugador, actualitzarPartida } from "../joc/ranking.js";

export {
  escoltarCanvis, escoltarPartida, escoltarRanking, urlRealtime, missatgeJoin, HEARTBEAT_MS, RECONNEXIO_MS,
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const HEARTBEAT_MS = 25000;   // Supabase cierra la conexión si no recibe nada en ~30 s
const RECONNEXIO_MS = 2000;   // espera antes de reconectar si se corta

// [Fase 4] urlRealtime(): https://xxx.supabase.co → wss://xxx.supabase.co/realtime/v1/websocket?...
//   → llama a:   nada
//   ← se usa en: escoltarCanvis() (este fichero)
function urlRealtime() {
  return `${SUPABASE_URL.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${SUPABASE_KEY}&vsn=1.0.0`;
}

// [Fase 4] missatgeJoin(): el mensaje para suscribirse a los cambios de una tabla.
//   event = "UPDATE", "INSERT" o "*"; filtre (opcional) = "id=eq.7", "acabada=eq.true"...
//   El access_token hace que Supabase aplique la RLS como el usuario con login.
//   → llama a:   nada
//   ← se usa en: escoltarCanvis() (este fichero)
function missatgeJoin(topic, taula, event, filtre, token) {
  const canvis = { event, schema: "public", table: taula };
  if (filtre) canvis.filter = filtre;
  return {
    topic,
    event: "phx_join",
    payload: { config: { postgres_changes: [canvis] }, access_token: token },
  };
}

// [Fase 4] escoltarCanvis(): Observable con cada cambio de una tabla.
//   Emite { tipus: "SUBSCRIT" } cada vez que la suscripción está lista (al conectar y al reconectar:
//   quien escucha aprovecha para leer el estado actual), y { tipus: "UPDATE"|"INSERT"|..., fila }
//   por cada cambio. Si se corta, reconecta solo. Al hacer unsubscribe() se cierra todo.
//   → llama a:   WebSocket, urlRealtime(), missatgeJoin() (este fichero)
//   ← se usa en: escoltarPartida() y escoltarRanking() (este fichero)
function escoltarCanvis(taula, event, filtre) {
  return new Observable((subscriber) => {
    const topic = `realtime:${taula}:${filtre || "tot"}`;
    let socket = null;
    let heartbeat = null;
    let reconnexio = null;
    let tancat = false;   // true cuando quien escucha hace unsubscribe()
    let ref = 0;          // número de mensaje (Phoenix lo pide)

    const enviar = (missatge) => socket.send(JSON.stringify({ ...missatge, ref: String(++ref) }));

    function connectar() {
      socket = new WebSocket(urlRealtime());

      // 1. Conectado: suscribirse a la tabla y empezar el heartbeat
      socket.addEventListener("open", () => {
        enviar(missatgeJoin(topic, taula, event, filtre, localStorage.getItem("token") || SUPABASE_KEY));
        heartbeat = setInterval(() => enviar({ topic: "phoenix", event: "heartbeat", payload: {} }), HEARTBEAT_MS);
      });

      // 2. Mensajes que llegan
      socket.addEventListener("message", (missatgeWs) => {
        const missatge = JSON.parse(missatgeWs.data);
        if (missatge.topic !== topic) return;   // p.ej. las respuestas al heartbeat
        // Respuesta al join: si va mal, error. Si va bien, todavía hay que esperar al "system".
        if (missatge.event === "phx_reply" && missatge.payload.status !== "ok") {
          subscriber.error(new Error(`Error Realtime: ${JSON.stringify(missatge.payload.response)}`));
        }
        // "Subscribed to PostgreSQL": a partir de AHORA llegan los cambios → avisar para leer el estado.
        // (Si se leyera antes, un cambio entre la lectura y la suscripción se perdería.)
        if (missatge.event === "system") {
          if (missatge.payload.status === "ok") subscriber.next({ tipus: "SUBSCRIT" });
          else subscriber.error(new Error(`Error Realtime: ${missatge.payload.message}`));
        }
        if (missatge.event === "postgres_changes") {
          subscriber.next({ tipus: missatge.payload.data.type, fila: missatge.payload.data.record });
        }
      });

      // 3. Se ha cortado: parar el heartbeat y, si nadie ha cerrado a propósito, reconectar
      socket.addEventListener("close", () => {
        clearInterval(heartbeat);
        if (!tancat) reconnexio = setTimeout(connectar, RECONNEXIO_MS);
      });
    }

    connectar();

    // Al hacer unsubscribe(): cerrar todo y no reconectar
    return () => {
      tancat = true;
      clearInterval(heartbeat);
      clearTimeout(reconnexio);
      socket.close();
    };
  });
}

// [Fase 5] escoltarPartida(): Observable con la fila de la partida cada vez que cambia.
//   1. Cuando ya está suscrito (y tras reconectar) se lee la partida con fetch → estado actual.
//   2. Después, cada UPDATE → la fila nueva.
//   concatMap mantiene el orden: un cambio no adelanta a la lectura que está en marcha.
//   → llama a:   escoltarCanvis() (este fichero), getTable() (supaservice.js)
//   ← se usa en: partidaPage() (components/partida_page.js)
function escoltarPartida(id) {
  return escoltarCanvis(TAULA_PARTIDES, "UPDATE", `id=eq.${id}`).pipe(
    concatMap((canvi) => {
      if (canvi.tipus !== "SUBSCRIT") return of(canvi.fila);
      return from(getTable(TAULA_PARTIDES, { id: `eq.${id}` })).pipe(
        concatMap((files) => (files.length ? of(files[0]) : EMPTY))
      );
    })
  );
}

// [Ranking en directo] llistaEnDirecte(): una lista que se mantiene al día sola.
//   Al suscribirse (y al reconectar) se pide entera con "llegir"; después cada cambio se aplica
//   con "actualitzar" (función pura) sin volver a pedir nada al servidor.
//   → llama a:   nada (recibe los cambios ya como observable)
//   ← se usa en: escoltarRanking() (este fichero)
function llistaEnDirecte(canvis$, llegir, actualitzar) {
  return canvis$.pipe(
    concatMap((canvi) => (canvi.tipus === "SUBSCRIT" ? from(llegir()).pipe(map((llista) => ({ llista }))) : of(canvi))),
    scan((llista, accio) => (accio.llista ? accio.llista : actualitzar(llista, accio.fila)), [])
  );
}

// [Ranking en directo] escoltarRanking(): los dos rankings, recalculados al momento cada vez que
//   alguien acaba una apuesta del solitario (UPDATE/INSERT en jugadors) o una partida (UPDATE en
//   partides con acabada = true). Emite { solitari, unContraUn } ya ordenados.
//   → llama a:   escoltarCanvis(), llistaEnDirecte() (este fichero), getJugadorsRanking(),
//                getPartidesAcabades() (supaservice.js), funciones de joc/ranking.js
//   ← se usa en: rankingPage() y resumRanking() (components/ranking.js)
function escoltarRanking() {
  const jugadors$ = llistaEnDirecte(escoltarCanvis(TAULA_JUGADORS, "*"), getJugadorsRanking, actualitzarJugador);
  const partides$ = llistaEnDirecte(
    escoltarCanvis(TAULA_PARTIDES, "UPDATE", "acabada=eq.true"), getPartidesAcabades, actualitzarPartida
  );
  return combineLatest([jugadors$, partides$]).pipe(
    map(([jugadors, partides]) => ({
      solitari: getRankingSolitari(jugadors),
      unContraUn: getRanking1v1(partides),
    }))
  );
}
