// integracio/partida.test.js — Una partida 1 vs 1 entera contra el Supabase REAL (fase 5)
// Usa el código de verdad de src/services (fetch y WebSocket reales). Como solo hay un usuario
// de prueba, hace de los dos jugadores (jugador1 = jugador2). Al final borra la partida.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  login, logout, getTable, deleteTable, crearPartida, getPartidesEnEspera, unirsePartida,
  guardarAmbVersio, TAULA_PARTIDES,
} from "../src/services/supaservice.js";
import { escoltarPartida } from "../src/services/realtime.js";
import { aplicarJugada, resultatFinal } from "../src/joc/regles.js";

let usuari;
let partida;

beforeAll(async () => {
  const resposta = await login(JSON.stringify({ email: process.env.TEST_EMAIL, password: process.env.TEST_PASSWORD }));
  usuari = resposta.user;
});

afterAll(async () => {
  if (partida) await deleteTable(TAULA_PARTIDES, partida.id);
  logout();
});

describe("partida 1 vs 1 contra Supabase", () => {
  it("crear: la partida sale en la lista de espera", async () => {
    partida = await crearPartida({ id: usuari.id, nom: "Anna" }, Array(16).fill(3));   // 3 = long acierta
    expect(partida).toMatchObject({ jugador1: usuari.id, jugador2: null, versio: 0, acabada: false });
    const espera = await getPartidesEnEspera(Date.now());
    expect(espera.map((p) => p.id)).toContain(partida.id);
  });

  it("unirse: entra el segundo; si otro intenta entrar después, falla", async () => {
    const vella = partida;
    partida = await unirsePartida(partida, { id: usuari.id, nom: "Pau" });
    expect(partida.versio).toBe(1);
    expect(partida.estat.jugadors.map((j) => j.nom)).toEqual(["Anna", "Pau"]);
    await expect(unirsePartida(vella, { id: usuari.id, nom: "Laia" })).rejects.toThrow("abans");
    const espera = await getPartidesEnEspera(Date.now());
    expect(espera.map((p) => p.id)).not.toContain(partida.id);
  });

  it("el WebSocket recibe el estado actual y la jugada del rival", async () => {
    const rebuts = [];
    const subscripcio = escoltarPartida(partida.id).subscribe((fila) => rebuts.push(fila));
    await expect.poll(() => rebuts.length, { timeout: 10000 }).toBe(1);   // lectura inicial
    expect(rebuts[0].versio).toBe(1);

    // Jugada de "Anna" (jugador 0): long de 10 en la casilla 0 a los 1000 ms
    partida = await guardarAmbVersio(partida, (actual) => ({
      estat: aplicarJugada(actual.estat, { jugador: 0, casella: 0, tipus: "long", quantitat: 10 }, 1000),
    }));
    expect(partida.versio).toBe(2);
    await expect.poll(() => rebuts.length, { timeout: 10000 }).toBe(2);   // llega por el WebSocket
    expect(rebuts[1].versio).toBe(2);
    expect(rebuts[1].estat.tauler[0].posicio).toMatchObject({ jugador: 0, quantitat: 10 });
    subscripcio.unsubscribe();
  });

  it("dos jugadas a la vez: la segunda recibe [], relee y la regla decide (casilla bloqueada)", async () => {
    const vista = partida;   // "Pau" tiene la versión 2, igual que Anna
    // Anna guarda primero en la casilla 1
    partida = await guardarAmbVersio(vista, (actual) => ({
      estat: aplicarJugada(actual.estat, { jugador: 0, casella: 1, tipus: "long", quantitat: 10 }, 3500),   // su posición anterior ya se ha resuelto (3000)
    }));
    expect(partida.versio).toBe(3);
    // Pau, con la versión vieja, quiere la misma casilla: PATCH → [] → relee → "Casella bloquejada"
    await expect(guardarAmbVersio(vista, (actual) => ({
      estat: aplicarJugada(actual.estat, { jugador: 1, casella: 1, tipus: "short", quantitat: 10 }, 3600),
    }))).rejects.toThrow("Casella bloquejada");
    // Y con la versión vieja en OTRA casilla: relee y se guarda bien encima (versión 4)
    partida = await guardarAmbVersio(vista, (actual) => ({
      estat: aplicarJugada(actual.estat, { jugador: 1, casella: 2, tipus: "long", quantitat: 25 }, 3700),
    }));
    expect(partida.versio).toBe(4);
    expect(partida.estat.tauler[1].posicio.jugador).toBe(0);   // lo de Anna sigue ahí
    expect(partida.estat.tauler[2].posicio.jugador).toBe(1);
  });

  it("final: lo guarda el primero; el segundo ve que ya está acabada y no hace nada", async () => {
    const vista = partida;
    const final = (actual) => (actual.acabada ? null : resultatFinal(actual.estat, 62000));
    partida = await guardarAmbVersio(vista, final);
    expect(partida.acabada).toBe(true);
    expect(partida.versio).toBe(5);
    // Saldos: Anna 100 -10 +20 -10 +20 = 120 ; Pau 100 -25 +50 = 125 → gana Pau... (mismo uuid en la prueba)
    expect(partida.estat.jugadors.map((j) => j.saldo)).toEqual([120, 125]);
    expect(partida.guanyador).toBe(usuari.id);
    // El otro navegador intenta guardar el final con su versión vieja → [] → relee → acabada → null
    const segon = await guardarAmbVersio(vista, final);
    expect(segon.versio).toBe(5);
    const [fila] = await getTable(TAULA_PARTIDES, { id: `eq.${partida.id}` });
    expect(fila).toMatchObject({ acabada: true, versio: 5 });
  });
});
