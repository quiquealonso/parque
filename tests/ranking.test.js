// Tests de src/joc/ranking.js — los dos rankings (plan.md, apartado 6)
import { describe, it, expect } from "vitest";
import { getRankingSolitari, getRanking1v1 } from "../src/joc/ranking.js";

describe("getRankingSolitari", () => {
  const jugadors = [
    { id: "a", nom: "Anna", encerts: 3, jugades: 4 },
    { id: "b", nom: "Pau", encerts: 7, jugades: 10 },
    { id: "c", nom: "Nou", encerts: 0, jugades: 0 },
  ];

  it("ordena por aciertos y calcula el % de aciertos", () => {
    const ranking = getRankingSolitari(jugadors);
    expect(ranking.map((j) => j.nom)).toEqual(["Pau", "Anna", "Nou"]);
    expect(ranking.map((j) => j.percentatge)).toEqual([70, 75, 0]);
  });

  it("no modifica el array recibido", () => {
    getRankingSolitari(Object.freeze([...jugadors]));
    expect(jugadors[0].nom).toBe("Anna");
    expect(jugadors[0].percentatge).toBeUndefined();
  });
});

describe("getRanking1v1", () => {
  const anna = { id: "a", nom: "Anna" };
  const pau = { id: "b", nom: "Pau" };
  const laia = { id: "c", nom: "Laia" };
  const partida = (jugadors, guanyador, acabada = true) => ({ acabada, guanyador, estat: { jugadors } });

  const partides = [
    partida([anna, pau], "a"),
    partida([anna, laia], "c"),
    partida([pau, laia], null),       // empate
    partida([laia, anna], "c"),
    partida([anna, pau], null, false), // en marcha: no cuenta
  ];

  it("cuenta ganadas, perdidas y empates, y ordena por ganadas", () => {
    expect(getRanking1v1(partides)).toEqual([
      { id: "c", nom: "Laia", guanyades: 2, perdudes: 0, empats: 1 },
      { id: "a", nom: "Anna", guanyades: 1, perdudes: 2, empats: 0 },
      { id: "b", nom: "Pau", guanyades: 0, perdudes: 1, empats: 1 },
    ]);
  });

  it("sin partidas acabadas, ranking vacío", () => {
    expect(getRanking1v1([partida([anna, pau], null, false)])).toEqual([]);
  });
});
