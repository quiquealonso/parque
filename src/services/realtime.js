// realtime.js — Fase 4 (plan.md, apartado 5 "WebSocket sin SDK")
// Capa de DATOS: escucha los cambios de UNA partida con el WebSocket de Supabase Realtime.
// Protocolo Phoenix a pelo: phx_join (suscribirse), heartbeat (seguir vivo), system (suscrito),
// postgres_changes (cambio).
// Se usa SOLO dentro de una partida (límite gratis: 100 mensajes/s). La lista de espera va con fetch.
import { Observable } from "rxjs";
import { getTable, TAULA_PARTIDES } from "./supaservice.js";

export { escoltarPartida, urlRealtime, missatgeJoin, HEARTBEAT_MS, RECONNEXIO_MS }

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const HEARTBEAT_MS = 25000;   // Supabase cierra la conexión si no recibe nada en ~30 s
const RECONNEXIO_MS = 2000;   // espera antes de reconectar si se corta

// [Fase 4] urlRealtime(): https://xxx.supabase.co → wss://xxx.supabase.co/realtime/v1/websocket?...
//   → llama a:   nada
//   ← se usa en: escoltarPartida() (este fichero)
function urlRealtime() {
  return `${SUPABASE_URL.replace(/^http/, "ws")}/realtime/v1/websocket?apikey=${SUPABASE_KEY}&vsn=1.0.0`;
}

// [Fase 4] missatgeJoin(): el mensaje para suscribirse a los UPDATE de la fila "id" de partides.
//   El access_token hace que Supabase aplique la RLS como el usuario con login.
//   → llama a:   nada
//   ← se usa en: escoltarPartida() (este fichero)
function missatgeJoin(id, token) {
  return {
    topic: `realtime:partida-${id}`,
    event: "phx_join",
    payload: {
      config: {
        postgres_changes: [{ event: "UPDATE", schema: "public", table: TAULA_PARTIDES, filter: `id=eq.${id}` }],
      },
      access_token: token,
    },
  };
}

// [Fase 4] escoltarPartida(): Observable con la fila de la partida cada vez que cambia.
//   1. Cuando ya está suscrito (y tras reconectar) se lee la partida con fetch → primer valor = estado actual.
//   2. Después, cada UPDATE que llega por el WebSocket → next(fila nueva).
//   3. Si se corta, reconecta solo. Al hacer unsubscribe() se cierra todo.
//   → llama a:   WebSocket, urlRealtime(), missatgeJoin(), getTable() (supaservice.js)
//   ← se usa en: la página de prueba #/proves (fase 4) y la de la partida (fase 5)
function escoltarPartida(id) {
  return new Observable((subscriber) => {
    const topic = `realtime:partida-${id}`;
    let socket = null;
    let heartbeat = null;
    let reconnexio = null;
    let tancat = false;   // true cuando quien escucha hace unsubscribe()
    let ref = 0;          // número de mensaje (Phoenix lo pide)

    const enviar = (missatge) => socket.send(JSON.stringify({ ...missatge, ref: String(++ref) }));

    // Leer la partida con fetch (al conectar y después de una reconexión)
    const llegirPartida = () =>
      getTable(TAULA_PARTIDES, { id: `eq.${id}` })
        .then((files) => {
          if (files.length) subscriber.next(files[0]);
        })
        .catch((error) => subscriber.error(error));

    function connectar() {
      socket = new WebSocket(urlRealtime());

      // 1. Conectado: suscribirse a la partida y empezar el heartbeat
      socket.addEventListener("open", () => {
        enviar(missatgeJoin(id, localStorage.getItem("token") || SUPABASE_KEY));
        heartbeat = setInterval(() => enviar({ topic: "phoenix", event: "heartbeat", payload: {} }), HEARTBEAT_MS);
      });

      // 2. Mensajes que llegan
      socket.addEventListener("message", (event) => {
        const missatge = JSON.parse(event.data);
        if (missatge.topic !== topic) return;   // p.ej. las respuestas al heartbeat
        // Respuesta al join: si va mal, error. Si va bien, todavía hay que esperar al "system".
        if (missatge.event === "phx_reply" && missatge.payload.status !== "ok") {
          subscriber.error(new Error(`Error Realtime: ${JSON.stringify(missatge.payload.response)}`));
        }
        // "Subscribed to PostgreSQL": a partir de AHORA llegan los cambios → leer el estado actual.
        // (Si se leyera antes, un cambio entre la lectura y la suscripción se perdería.)
        if (missatge.event === "system") {
          if (missatge.payload.status === "ok") llegirPartida();
          else subscriber.error(new Error(`Error Realtime: ${missatge.payload.message}`));
        }
        if (missatge.event === "postgres_changes") {
          subscriber.next(missatge.payload.data.record);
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
