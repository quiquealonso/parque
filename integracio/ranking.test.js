// integracio/ranking.test.js — Los dos rankings contra el Supabase REAL (fase 6)
// Crea una partida acabada (el usuario de prueba hace de los dos jugadores), comprueba que
// cuenta en el ranking 1 vs 1 y que el usuario sale en el del solitario. Al final la borra.
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import {
  login, logout, deleteTable, crearPartida, unirsePartida, guardarAmbVersio,
  getJugadorsRanking, getPartidesAcabades, getOrCreateJugador, TAULA_PARTIDES,
} from "../src/services/supaservice.js";
import { resultatFinal } from "../src/joc/regles.js";
import { getRankingSolitari, getRanking1v1 } from "../src/joc/ranking.js";

let usuari;
let partida;

beforeAll(async () => {
  usuari = (await login(JSON.stringify({ email: process.env.TEST_EMAIL, password: process.env.TEST_PASSWORD }))).user;
  await getOrCreateJugador(usuari);
});

afterAll(async () => {
  if (partida) await deleteTable(TAULA_PARTIDES, partida.id);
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
