// solitari.js — Fase 1 (plan.md, apartado 2 "Solitario")
// Capa de LÓGICA pura del solitario: apostar y la recarga de +10 cada 10 minutos.
// La usa la página del solitario (components/solitari_page.js, fase 2).
// El tiempo (ara, ultima) son milisegundos (Date.now() o Date.parse(...)) que llegan por parámetro.
import { haEncertat } from "./grafic.js";
import { QUANTITATS, SALDO_INICIAL } from "./regles.js";

export {
  validarApostaSolitari, apostarSolitari, calcularRecarrega, aplicarRecarrega, tempsFinsRecarrega, formatarTemps,
  nouJugadorSolitari, filaAJugador, jugadorAFila,
  RECARREGA, INTERVAL_RECARREGA
}

const RECARREGA = 10;                    // +10 de saldo...
const INTERVAL_RECARREGA = 10 * 60000;   // ...cada 10 minutos

// [Solitario] validarApostaSolitari(): null si la apuesta vale, o el motivo.
//   → llama a:   nada
//   ← se usa en: apostarSolitari() (este fichero) y los botones del solitario (fase 2)
function validarApostaSolitari(jugador, tipus, quantitat) {
  if (!QUANTITATS.includes(quantitat)) return "Quantitat no vàlida";
  if (tipus !== "long" && tipus !== "short") return "Tipus no vàlid";
  if (jugador.saldo < quantitat) return "Saldo insuficient";
  return null;
}

// [Solitario] apostarSolitari(): resuelve una apuesta → { jugador nuevo, encert }.
//   Acierto: +quantitat (recupera la apuesta y gana lo mismo). Fallo: -quantitat.
//   Lanza un Error si la apuesta no vale.
//   → llama a:   validarApostaSolitari() (este fichero), haEncertat() (grafic.js)
//   ← se usa en: clic en Long/Short del solitario (fase 2)
function apostarSolitari(jugador, llavor, tipus, quantitat) {
  const error = validarApostaSolitari(jugador, tipus, quantitat);
  if (error) throw new Error(error);

  const encert = haEncertat(llavor, tipus);
  return {
    jugador: {
      ...jugador,
      saldo: jugador.saldo + (encert ? quantitat : -quantitat),
      encerts: jugador.encerts + (encert ? 1 : 0),
      jugades: jugador.jugades + 1,
    },
    encert,
  };
}

// [Solitario] calcularRecarrega(): suma +10 por cada 10 minutos desde "ultima"
//   (también el tiempo que has estado fuera) → { saldo, ultima }.
//   "ultima" avanza solo los bloques completos, para no perder los minutos sobrantes.
//   → llama a:   nada
//   ← se usa en: al abrir el solitario y en la cuenta atrás (fase 2)
function calcularRecarrega(saldo, ultima, ara) {
  const recarregues = Math.max(0, Math.floor((ara - ultima) / INTERVAL_RECARREGA));
  return {
    saldo: saldo + recarregues * RECARREGA,
    ultima: ultima + recarregues * INTERVAL_RECARREGA,
  };
}

// [Solitario] aplicarRecarrega(): lo mismo que calcularRecarrega() pero con el jugador entero
//   ({ saldo, encerts, jugades, ultima }) → jugador NUEVO con saldo y ultima al día.
//   → llama a:   calcularRecarrega() (este fichero)
//   ← se usa en: la cuenta atrás y el final de cada apuesta (components/solitari_page.js)
function aplicarRecarrega(jugador, ara) {
  return { ...jugador, ...calcularRecarrega(jugador.saldo, jugador.ultima, ara) };
}

// [Solitario] tempsFinsRecarrega(): milisegundos que faltan para el próximo +10.
//   → llama a:   nada
//   ← se usa en: "Próximo +10 en 7:32" (fase 2), con formatarTemps()
function tempsFinsRecarrega(ultima, ara) {
  const passat = Math.max(0, ara - ultima) % INTERVAL_RECARREGA;
  return INTERVAL_RECARREGA - passat;
}

// [Solitario] formatarTemps(): milisegundos → "m:ss" (452000 → "7:32").
//   → llama a:   nada
//   ← se usa en: la cuenta atrás del solitario (fase 2) y el contador de la partida (fase 5)
function formatarTemps(ms) {
  const segons = Math.ceil(ms / 1000);
  return `${Math.floor(segons / 60)}:${String(segons % 60).padStart(2, "0")}`;
}

// [Fase 3] nouJugadorSolitari(): jugador del solitario recién empezado (sin login, o al hacer logout).
//   → llama a:   nada
//   ← se usa en: components/solitari_page.js (jugadorSubject)
function nouJugadorSolitari(ara) {
  return { saldo: SALDO_INICIAL, encerts: 0, jugades: 0, ultima: ara };
}

// [Fase 3] filaAJugador(): fila de la tabla "jugadors" → jugador del solitario.
//   ultima_recarrega llega como texto (timestamptz) y aquí se pasa a milisegundos.
//   → llama a:   Date.parse
//   ← se usa en: cargar el saldo al hacer login (components/solitari_page.js)
function filaAJugador(fila) {
  return {
    saldo: fila.saldo,
    encerts: fila.encerts,
    jugades: fila.jugades,
    ultima: Date.parse(fila.ultima_recarrega),
  };
}

// [Fase 3] jugadorAFila(): jugador del solitario → lo que se guarda en "jugadors" (PATCH).
//   → llama a:   new Date(...).toISOString()
//   ← se usa en: guardar() (components/solitari_page.js)
function jugadorAFila(jugador) {
  return {
    saldo: jugador.saldo,
    encerts: jugador.encerts,
    jugades: jugador.jugades,
    ultima_recarrega: new Date(jugador.ultima).toISOString(),
  };
}
