// integracio/assaig.test.js — Fase 8: ensayo con varios jugadores a la vez (plan.md, apartado 10)
// 5 partidas en paralelo = 10 "jugadores", cada uno con su WebSocket, jugando A LA VEZ para
// provocar conflictos de versión de verdad contra el Supabase real. Se comprueba que:
//   - no se pierde ninguna jugada (versio y "jugades" cuadran con las jugadas guardadas),
//   - las jugadas rechazadas lo son por una regla (casilla bloqueada, saldo...), nunca por un error,
//   - el final se guarda UNA sola vez aunque lo intenten los dos,
//   - los dos WebSocket de cada partida acaban viendo la última versión,
//   - a ritmo humano, los MAX_INTENTS (5) reintentos casi siempre bastan (menos de un 3 % de "massa vegades"),
//   - ningún saldo queda negativo.
// El usuario de prueba hace de todos los jugadores. Al final se borran las partidas.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  login, logout, deleteTable, getTable, crearPartida, unirsePartida, guardarAmbVersio, TAULA_PARTIDES,
} from "../src/services/supaservice.js";
import { escoltarPartida } from "../src/services/realtime.js";
import { aplicarJugada, resultatFinal, QUANTITATS } from "../src/joc/regles.js";
import { generarLlavors } from "../src/joc/grafic.js";

const PARTIDES = 5;
const JUGADES_PER_JUGADOR = 8;
const PAS = 2100;   // ms de partida entre jugadas del mismo jugador (la anterior ya está resuelta)
// Pausa REAL entre jugadas: 0,3-0,8 s. Las reglas solo dejan 1 posición cada 2 s por jugador,
// así que esto ya es unas 3 veces más rápido de lo que puede jugar una persona.
const pausa = () => new Promise((r) => setTimeout(r, 300 + Math.random() * 500));
const MASSA = "El rival s'ha avançat massa vegades. Torna-ho a provar.";

let usuari;
const creades = [];

beforeAll(async () => {
  usuari = (await login(JSON.stringify({ email: process.env.TEST_EMAIL, password: process.env.TEST_PASSWORD }))).user;
});

afterAll(async () => {
  await Promise.all(creades.map((id) => deleteTable(TAULA_PARTIDES, id)));
  logout();
});

// Un jugador: hace sus jugadas una detrás de otra sobre casillas al azar (puede coincidir con el rival).
// Como la página de verdad (rebre() en partida_page.js), juega con la ÚLTIMA fila que le ha llegado
// por su WebSocket: vista() la da y rebre() la actualiza también con la respuesta de su PATCH.
async function jugador(vista, rebre, index, desfase) {
  const resultat = { guardades: 0, rebutjades: {} };
  for (let k = 0; k < JUGADES_PER_JUGADOR; k++) {
    await pausa();
    const jugada = {
      jugador: index,
      casella: Math.floor(Math.random() * 6),   // solo 6 casillas: así chocan a menudo
      tipus: Math.random() < 0.5 ? "long" : "short",
      quantitat: QUANTITATS[Math.floor(Math.random() * 3)],
    };
    try {
      rebre(await guardarAmbVersio(vista(), (actual) => ({
        estat: aplicarJugada(actual.estat, jugada, k * PAS + desfase),
      })));
      resultat.guardades++;
    } catch (error) {
      resultat.rebutjades[error.message] = (resultat.rebutjades[error.message] || 0) + 1;
    }
  }
  return resultat;
}

// Una partida entera: crear, unirse, dos WebSocket, los dos jugando a la vez y el final doble
async function unaPartida() {
  let partida = await crearPartida({ id: usuari.id, nom: "A" }, generarLlavors(16, Math.random));
  creades.push(partida.id);
  partida = await unirsePartida(partida, { id: usuari.id, nom: "B" });

  // Cada jugador: su WebSocket y la última fila que ha visto (si llega una más vieja, se ignora)
  const ultimes = [partida, partida];
  const rebre = (i) => (fila) => {
    if (fila.versio >= ultimes[i].versio) ultimes[i] = fila;
  };
  const subs = [0, 1].map((i) => escoltarPartida(partida.id).subscribe(rebre(i)));
  await expect.poll(() => subs.length === 2 && ultimes.every((f) => f.versio >= 1), { timeout: 15000 }).toBe(true);

  const [a, b] = await Promise.all([
    jugador(() => ultimes[0], rebre(0), 0, 0),
    jugador(() => ultimes[1], rebre(1), 1, 50),
  ]);

  // Final: los dos a la vez
  const [abans] = await getTable(TAULA_PARTIDES, { id: `eq.${partida.id}` });
  const final = (actual) => (actual.acabada ? null : resultatFinal(actual.estat, 70000));
  await Promise.all([guardarAmbVersio(abans, final), guardarAmbVersio(abans, final)]);
  const [fila] = await getTable(TAULA_PARTIDES, { id: `eq.${partida.id}` });

  await expect.poll(() => ultimes.every((f) => f.versio === fila.versio), { timeout: 15000 }).toBe(true);
  subs.forEach((s) => s.unsubscribe());
  return { fila, a, b };
}

describe("ensayo: 5 partidas a la vez", () => {
  it("nada se pierde, nada se pisa y el final se guarda una sola vez", async () => {
    const resultats = await Promise.all(Array(PARTIDES).fill(0).map(() => unaPartida()));

    resultats.forEach(({ fila, a, b }) => {
      const guardades = a.guardades + b.guardades;
      // versio: 1 (unirse) + una por jugada guardada + 1 (final). Si algo se pisara, no cuadraría.
      expect(fila.versio).toBe(1 + guardades + 1);
      expect(fila.estat.jugadors[0].jugades).toBe(a.guardades);
      expect(fila.estat.jugadors[1].jugades).toBe(b.guardades);
      expect(fila.acabada).toBe(true);
      expect(fila.estat.tauler.every((c) => c.posicio === null)).toBe(true);
      fila.estat.jugadors.forEach((j) => expect(j.saldo).toBeGreaterThanOrEqual(0));
      // Las rechazadas son reglas del juego, no errores de red ni de versión
      const motius = Object.keys({ ...a.rebutjades, ...b.rebutjades }).filter((m) => m !== MASSA);
      motius.forEach((m) => expect(["Casella bloquejada", "La casella ja és teua", "Saldo insuficient"])
        .toContain(m.startsWith("Has d'apostar") ? "Saldo insuficient" : m));
    });

    // Resumen para pruebas.md
    const total = resultats.reduce((acc, { a, b }) => ({
      guardades: acc.guardades + a.guardades + b.guardades,
      rebutjades: acc.rebutjades + [a, b].flatMap((j) => Object.values(j.rebutjades)).reduce((x, y) => x + y, 0),
      massa: acc.massa + (a.rebutjades[MASSA] || 0) + (b.rebutjades[MASSA] || 0),
    }), { guardades: 0, rebutjades: 0, massa: 0 });
    console.log(`ASSAIG: ${PARTIDES} partides, ${total.guardades} jugades guardades, ${total.rebutjades} rebutjades (${total.massa} per "massa vegades")`);
    // A ritmo humano, los MAX_INTENTS (5) reintentos casi siempre bastan: menos de un 3 % de "massa vegades"
    expect(total.massa / (total.guardades + total.rebutjades)).toBeLessThan(0.03);
  }, 120000);
});
