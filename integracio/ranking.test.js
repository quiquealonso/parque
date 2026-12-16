// integracio/ranking.test.js — Los dos rankings contra el Supabase REAL (fase 6)
// Crea una partida acabada (el usuario de prueba hace de los dos jugadores), comprueba que
// cuenta en el ranking 1 vs 1 y que el usuario sale en el del solitario. Al final la borra.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  login, logout, deleteTable, crearPartida, unirsePartida, guardarAmbVersio, patchTable,
  getJugadorsRanking, getPartidesAcabades, getOrCreateJugador, TAULA_PARTIDES, TAULA_JUGADORS,
} from "../src/services/supaservice.js";
import { escoltarRanking } from "../src/services/realtime.js";
import { resultatFinal } from "../src/joc/regles.js";
import { getRankingSolitari, getRanking1v1 } from "../src/joc/ranking.js";

let usuari;
let partida;
let partidaDirecte;
let filaOriginal;

beforeAll(async () => {
  usuari = (await login(JSON.stringify({ email: process.env.TEST_EMAIL, password: process.env.TEST_PASSWORD }))).user;
  filaOriginal = await getOrCreateJugador(usuari);
});

afterAll(async () => {
  if (partida) await deleteTable(TAULA_PARTIDES, partida.id);
  if (partidaDirecte) await deleteTable(TAULA_PARTIDES, partidaDirecte.id);
  // dejar el solitario del usuario de prueba como estaba
  await patchTable(TAULA_JUGADORS, usuari.id, JSON.stringify({ encerts: filaOriginal.encerts, jugades: filaOriginal.jugades }));
  logout();
});

describe("rankings contra Supabase", () => {
  it("solitario: el usuario de prueba sale con su % de aciertos", async () => {
    const ranking = getRankingSolitari(await getJugadorsRanking());
    const meu = ranking.find((j) => j.id === usuari.id);
    expect(meu).toBeDefined();
    expect(meu).toHaveProperty("percentatge");
    expect(Object.keys(meu).sort()).toEqual(["encerts", "id", "jugades", "nom", "percentatge"]);
  });

  it("1 vs 1: una partida acabada en empate suma un empate a cada jugador", async () => {
    const abans = getRanking1v1(await getPartidesAcabades()).find((j) => j.id === usuari.id);
    const empatsAbans = abans ? abans.empats : 0;

    partida = await crearPartida({ id: usuari.id, nom: "Prova" }, Array(16).fill(3));
    partida = await unirsePartida(partida, { id: usuari.id, nom: "Prova" });
    partida = await guardarAmbVersio(partida, (actual) => resultatFinal(actual.estat, 60000));   // sin jugadas → empate
    expect(partida).toMatchObject({ acabada: true, guanyador: null });

    const despres = getRanking1v1(await getPartidesAcabades()).find((j) => j.id === usuari.id);
    expect(despres.empats).toBe(empatsAbans + 2);   // el mismo uuid es los dos jugadores
  });
});

describe("ranking en directo (WebSocket) contra Supabase", () => {
  it("una apuesta del solitario y una partida que acaba se ven en el ranking sin recargar", async () => {
    const rebuts = [];
    const subscripcio = escoltarRanking().subscribe((r) => rebuts.push(r));
    await expect.poll(() => rebuts.length, { timeout: 15000 }).toBeGreaterThan(0);
    const meu = (r) => r.solitari.find((j) => j.id === usuari.id);
    const meu1v1 = (r) => r.unContraUn.find((j) => j.id === usuari.id) || { empats: 0 };
    const encertsAbans = meu(rebuts.at(-1)).encerts;
    const empatsAbans = meu1v1(rebuts.at(-1)).empats;

    // 1. "Otro navegador" guarda una apuesta acertada del solitario → UPDATE en jugadors
    await patchTable(TAULA_JUGADORS, usuari.id, JSON.stringify({ encerts: encertsAbans + 1, jugades: filaOriginal.jugades + 1 }));
    await expect.poll(() => meu(rebuts.at(-1)).encerts, { timeout: 10000 }).toBe(encertsAbans + 1);

    // 2. Acaba una partida en empate → UPDATE en partides con acabada = true
    partidaDirecte = await crearPartida({ id: usuari.id, nom: "Prova" }, Array(16).fill(3));
    partidaDirecte = await unirsePartida(partidaDirecte, { id: usuari.id, nom: "Prova" });
    await guardarAmbVersio(partidaDirecte, (actual) => resultatFinal(actual.estat, 60000));
    await expect.poll(() => meu1v1(rebuts.at(-1)).empats, { timeout: 10000 }).toBe(empatsAbans + 2);

    subscripcio.unsubscribe();
  });
});
