// regles.js — Fase 1 (plan.md, apartados 2 "1 vs 1" y 4 "El JSON de estat")
// Capa de LÓGICA pura del 1 vs 1. Todas las funciones reciben el estado (el json que va
// en partides.estat) y devuelven un estado NUEVO: nunca modifican el que reciben.
// El tiempo (ara) son milisegundos desde el inicio de la partida y llega por parámetro.
import { haEncertat, seguentLlavor, PASSOS_FUTURS } from "./grafic.js";

export {
  crearEstat, afegirJugador, validarJugada, aplicarJugada, resoldrePosicions,
  comptarCaselles, partidaAcabada, getGuanyador, resultatFinal, passosMostrats,
  QUANTITATS, SALDO_INICIAL, DURADA_PARTIDA, DURADA_POSICIO, BONUS_ROBATORI, PENALITZACIO_ROBATORI
}

const QUANTITATS = [10, 25, 50];   // únicas apuestas permitidas
const SALDO_INICIAL = 100;
const DURADA_PARTIDA = 60000;      // 60 s
const DURADA_POSICIO = 2000;       // el mercado avanza unos 2 s
const BONUS_ROBATORI = 10;         // robo acertado: +10
const PENALITZACIO_ROBATORI = 5;   // robo fallado: -5

// [Apartado 2] nouJugador(): datos de un jugador al empezar la partida.
//   → llama a:   nada
//   ← se usa en: crearEstat() y afegirJugador() (este fichero)
function nouJugador(jugador) {
  return { id: jugador.id, nom: jugador.nom, saldo: SALDO_INICIAL, encerts: 0, jugades: 0 };
}

// [Apartado 2] crearEstat(): el json inicial de una partida, con el jugador que la crea.
//   Una casilla por semilla (16 en el tablero 4x4), todas libres.
//   → llama a:   nouJugador() (este fichero)
//   ← se usa en: crear partida (fase 5, POST a partides)
function crearEstat(jugador, llavors) {
  return {
    jugadors: [nouJugador(jugador)],
    tauler: llavors.map((llavor) => ({ amo: null, aposta: 0, llavor, posicio: null })),
  };
}

// [Apartado 2] afegirJugador(): mete al segundo jugador. Si ya hay dos, no cambia nada.
//   → llama a:   nouJugador() (este fichero)
//   ← se usa en: unirse a una partida (fase 5, PATCH con jugador2=is.null)
function afegirJugador(estat, jugador) {
  if (estat.jugadors.length >= 2) return estat;
  return { ...estat, jugadors: [...estat.jugadors, nouJugador(jugador)] };
}

// [Apartado 2] validarJugada(): comprueba las reglas. Devuelve null si vale o el motivo (texto).
//   Primero resuelve lo que ya ha vencido, para validar sobre el estado de AHORA.
//   jugada = { jugador: 0|1, casella: 0..15, tipus: "long"|"short", quantitat: 10|25|50 }
//   → llama a:   resoldrePosicions() (este fichero)
//   ← se usa en: aplicarJugada() (este fichero) y en la página de la partida para avisar (fase 5)
function validarJugada(estat, jugada, ara) {
  const actual = resoldrePosicions(estat, ara);
  const { jugador, casella, tipus, quantitat } = jugada;
  const rival = 1 - jugador;

  // 1. Partida en marcha y con los dos jugadores
  if (ara >= DURADA_PARTIDA) return "La partida ja ha acabat";
  if (actual.jugadors.length < 2) return "Falta el rival";
  // 2. Datos de la jugada correctos
  if (!QUANTITATS.includes(quantitat)) return "Quantitat no vàlida";
  if (tipus !== "long" && tipus !== "short") return "Tipus no vàlid";
  if (!actual.tauler[casella]) return "Casella no vàlida";
  // 3. Una sola posición abierta por jugador
  if (actual.tauler.some((c) => c.posicio && c.posicio.jugador === jugador)) return "Ja tens una posició oberta";
  // 4. La casilla
  const lacasella = actual.tauler[casella];
  if (lacasella.posicio) return "Casella bloquejada";
  if (lacasella.amo === jugador) return "La casella ja és teua";
  // 5. El saldo (robar exige apostar >= su número y tener 5 más de reserva)
  const saldo = actual.jugadors[jugador].saldo;
  if (lacasella.amo === rival) {
    if (quantitat < lacasella.aposta) return `Has d'apostar com a mínim ${lacasella.aposta}`;
    if (saldo < quantitat + PENALITZACIO_ROBATORI) return "Saldo insuficient";
    return null;
  }
  if (saldo < quantitat) return "Saldo insuficient";
  return null;
}

// [Apartado 2] aplicarJugada(): abre la posición y devuelve el estado NUEVO.
//   Si la jugada no vale, lanza un Error con el motivo (quien llama hace try/catch y avisa).
//   → llama a:   validarJugada(), resoldrePosicions() (este fichero)
//   ← se usa en: clic en una casilla del tablero (fase 5) → luego PATCH del json
function aplicarJugada(estat, jugada, ara) {
  const error = validarJugada(estat, jugada, ara);
  if (error) throw new Error(error);

  const actual = resoldrePosicions(estat, ara);
  const { jugador, casella, tipus, quantitat } = jugada;
  // 1. Se descuenta la apuesta y se cuenta la jugada
  const jugadors = actual.jugadors.map((j, i) =>
    i === jugador ? { ...j, saldo: j.saldo - quantitat, jugades: j.jugades + 1 } : j);
  // 2. La casilla queda bloqueada con la posición abierta hasta "resol"
  const posicio = { jugador, tipus, quantitat, resol: ara + DURADA_POSICIO };
  const tauler = actual.tauler.map((c, i) => (i === casella ? { ...c, posicio } : c));
  return { ...actual, jugadors, tauler };
}

// [Apartado 2] resoldreCasella(): resuelve la posición de UNA casilla → estado nuevo.
//   Acierto: recupera la apuesta y gana lo mismo (+10 si era un robo); la casilla es suya.
//   Fallo: la apuesta ya estaba descontada (-5 más si era un robo); la casilla no cambia.
//   Siempre: semilla nueva (gráfico nuevo) y casilla desbloqueada.
//   → llama a:   haEncertat(), seguentLlavor() (grafic.js)
//   ← se usa en: resoldrePosicions() (este fichero)
function resoldreCasella(estat, index) {
  const casella = estat.tauler[index];
  const { jugador, tipus, quantitat } = casella.posicio;
  const robatori = casella.amo === 1 - jugador;
  const encert = haEncertat(casella.llavor, tipus);

  // 1. Cuánto cambia el saldo
  let canvi = 0;
  if (encert) canvi = quantitat * 2 + (robatori ? BONUS_ROBATORI : 0);
  else if (robatori) canvi = -PENALITZACIO_ROBATORI;

  // 2. Jugador y casilla nuevos
  const jugadors = estat.jugadors.map((j, i) =>
    i === jugador ? { ...j, saldo: j.saldo + canvi, encerts: j.encerts + (encert ? 1 : 0) } : j);
  const novaCasella = {
    amo: encert ? jugador : casella.amo,
    aposta: encert ? quantitat : casella.aposta,
    llavor: seguentLlavor(casella.llavor),
    posicio: null,
  };
  const tauler = estat.tauler.map((c, i) => (i === index ? novaCasella : c));
  return { ...estat, jugadors, tauler };
}

// [Apartado 2] resoldrePosicions(): resuelve todas las posiciones vencidas (resol <= ara).
//   Cada navegador lo calcula solo, con la semilla: no hace falta otra escritura.
//   → llama a:   resoldreCasella() (este fichero)
//   ← se usa en: validarJugada(), aplicarJugada() y el repintado de la partida (fase 5)
function resoldrePosicions(estat, ara) {
  return estat.tauler.reduce(
    (nouEstat, casella, index) =>
      casella.posicio && casella.posicio.resol <= ara ? resoldreCasella(nouEstat, index) : nouEstat,
    estat
  );
}

// [Apartado 2] comptarCaselles(): cuántas casillas son de un jugador (0 o 1).
//   → llama a:   nada
//   ← se usa en: getGuanyador() (este fichero) y el marcador de la partida (fase 5)
function comptarCaselles(estat, jugador) {
  return estat.tauler.filter((c) => c.amo === jugador).length;
}

// [Apartado 2] partidaAcabada(): han pasado 60 s y no queda ninguna posición abierta.
//   → llama a:   nada
//   ← se usa en: la página de la partida para guardar el final (fase 5)
function partidaAcabada(estat, ara) {
  return ara >= DURADA_PARTIDA && estat.tauler.every((c) => c.posicio === null);
}

// [Apartado 2] getGuanyador(): 0, 1 o null (empate).
//   Gana más saldo; si empatan, más casillas; si también, empate.
//   → llama a:   comptarCaselles() (este fichero)
//   ← se usa en: el final de la partida (fase 5) → columna guanyador
function getGuanyador(estat) {
  const [saldo0, saldo1] = estat.jugadors.map((j) => j.saldo);
  if (saldo0 !== saldo1) return saldo0 > saldo1 ? 0 : 1;
  const caselles0 = comptarCaselles(estat, 0);
  const caselles1 = comptarCaselles(estat, 1);
  if (caselles0 !== caselles1) return caselles0 > caselles1 ? 0 : 1;
  return null;
}

// [Fase 5] resultatFinal(): lo que se guarda al acabar: estado con todo resuelto, acabada y
//   el uuid del ganador (null = empate). Son las columnas de "partides" que cambian al final.
//   → llama a:   resoldrePosicions(), getGuanyador() (este fichero)
//   ← se usa en: el final de la partida (components/partida_page.js) → guardarAmbVersio()
function resultatFinal(estat, ara) {
  const estatFinal = resoldrePosicions(estat, ara);
  const guanyador = getGuanyador(estatFinal);
  return {
    estat: estatFinal,
    acabada: true,
    guanyador: guanyador === null ? null : estatFinal.jugadors[guanyador].id,
  };
}

// [Fase 5] passosMostrats(): cuántos de los 9 pasos futuros se ven de una posición abierta.
//   Va de 0 (recién abierta) a 9 (a punto de resolverse), repartido en los 2 s.
//   Los dos navegadores ven la misma animación porque sale de "resol" y de ara.
//   → llama a:   nada
//   ← se usa en: el tablero (components/tauler.js)
function passosMostrats(posicio, ara) {
  const passat = ara - (posicio.resol - DURADA_POSICIO);
  return Math.max(0, Math.min(PASSOS_FUTURS, Math.floor((passat * PASSOS_FUTURS) / DURADA_POSICIO)));
}
