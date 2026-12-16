// Tests de src/joc/regles.js — reglas del 1 vs 1 (plan.md, apartados 2 y 4)
import { describe, it, expect } from "vitest";
import {
  crearEstat, afegirJugador, validarJugada, aplicarJugada, resoldrePosicions,
  comptarCaselles, partidaAcabada, getGuanyador, resultatFinal, passosMostrats,
  DURADA_PARTIDA, DURADA_POSICIO,
} from "../src/joc/regles.js";
import { seguentLlavor } from "../src/joc/grafic.js";

const LLAVOR_PUJA = 3;    // long acierta, short falla
const ANNA = { id: "uuid-anna", nom: "Anna" };
const PAU = { id: "uuid-pau", nom: "Pau" };

// Partida con los dos jugadores y 16 casillas libres con la semilla que sube
function estatDosJugadors() {
  return afegirJugador(crearEstat(ANNA, Array(16).fill(LLAVOR_PUJA)), PAU);
}

// Copia del estado cambiando una casilla (para preparar robos)
function ambCasella(estat, index, casella) {
  return { ...estat, tauler: estat.tauler.map((c, i) => (i === index ? { ...c, ...casella } : c)) };
}

// Copia del estado cambiando el saldo de un jugador
function ambSaldo(estat, jugador, saldo) {
  return { ...estat, jugadors: estat.jugadors.map((j, i) => (i === jugador ? { ...j, saldo } : j)) };
}

// Congela el objeto entero: si alguna función lo modifica, el test peta
function congelar(obj) {
  Object.values(obj).forEach((v) => typeof v === "object" && v !== null && congelar(v));
  return Object.freeze(obj);
}

const jugada = (jugador, casella, tipus = "long", quantitat = 10) => ({ jugador, casella, tipus, quantitat });

describe("crearEstat y afegirJugador", () => {
  it("crea la partida con un jugador y 16 casillas libres", () => {
    const estat = crearEstat(ANNA, Array(16).fill(5));
    expect(estat.jugadors).toEqual([{ id: "uuid-anna", nom: "Anna", saldo: 100, encerts: 0, jugades: 0 }]);
    expect(estat.tauler).toHaveLength(16);
    expect(estat.tauler[0]).toEqual({ amo: null, aposta: 0, llavor: 5, posicio: null });
  });

  it("añade el segundo jugador sin modificar el estado recibido", () => {
    const estat = congelar(crearEstat(ANNA, [1, 2]));
    const nou = afegirJugador(estat, PAU);
    expect(nou.jugadors).toHaveLength(2);
    expect(nou.jugadors[1].nom).toBe("Pau");
    expect(estat.jugadors).toHaveLength(1);
  });

  it("si ya hay dos jugadores, no cambia nada", () => {
    const estat = estatDosJugadors();
    expect(afegirJugador(estat, { id: "x", nom: "X" })).toBe(estat);
  });
});

describe("validarJugada", () => {
  it("una jugada correcta sobre una casilla libre vale (null)", () => {
    expect(validarJugada(estatDosJugadors(), jugada(0, 0), 1000)).toBeNull();
  });

  it("fuera de tiempo (60 s) no vale", () => {
    expect(validarJugada(estatDosJugadors(), jugada(0, 0), DURADA_PARTIDA)).toBe("La partida ja ha acabat");
  });

  it("sin rival no vale", () => {
    expect(validarJugada(crearEstat(ANNA, [3]), jugada(0, 0), 0)).toBe("Falta el rival");
  });

  it("solo se puede apostar 10, 25 o 50", () => {
    expect(validarJugada(estatDosJugadors(), jugada(0, 0, "long", 30), 0)).toBe("Quantitat no vàlida");
  });

  it("el tipo tiene que ser long o short", () => {
    expect(validarJugada(estatDosJugadors(), jugada(0, 0, "medium"), 0)).toBe("Tipus no vàlid");
  });

  it("la casilla tiene que existir", () => {
    expect(validarJugada(estatDosJugadors(), jugada(0, 16), 0)).toBe("Casella no vàlida");
    expect(validarJugada(estatDosJugadors(), jugada(0, -1), 0)).toBe("Casella no vàlida");
  });

  it("solo una posición abierta por jugador", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0), 0);
    expect(validarJugada(estat, jugada(0, 1), 500)).toBe("Ja tens una posició oberta");
  });

  it("cuando la posición vence, el jugador puede volver a jugar", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0), 0);
    expect(validarJugada(estat, jugada(0, 1), DURADA_POSICIO)).toBeNull();
  });

  it("una casilla con una posición abierta está bloqueada para el rival", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0), 0);
    expect(validarJugada(estat, jugada(1, 0), 500)).toBe("Casella bloquejada");
  });

  it("no puedes jugar en una casilla tuya", () => {
    const estat = ambCasella(estatDosJugadors(), 0, { amo: 0, aposta: 10 });
    expect(validarJugada(estat, jugada(0, 0), 0)).toBe("La casella ja és teua");
  });

  it("robo con apuesta menor que el número de la casilla no vale", () => {
    const estat = ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 25 });
    expect(validarJugada(estat, jugada(0, 0, "long", 10), 0)).toBe("Has d'apostar com a mínim 25");
  });

  it("robo con apuesta igual o mayor vale", () => {
    const estat = ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 25 });
    expect(validarJugada(estat, jugada(0, 0, "long", 25), 0)).toBeNull();
    expect(validarJugada(estat, jugada(0, 0, "long", 50), 0)).toBeNull();
  });

  it("robo sin saldo para la apuesta + 5 no vale", () => {
    const estat = ambSaldo(ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 10 }), 0, 14);
    expect(validarJugada(estat, jugada(0, 0, "long", 10), 0)).toBe("Saldo insuficient");
    expect(validarJugada(ambSaldo(estat, 0, 15), jugada(0, 0, "long", 10), 0)).toBeNull();
  });

  it("casilla libre sin saldo suficiente no vale", () => {
    const estat = ambSaldo(estatDosJugadors(), 0, 20);
    expect(validarJugada(estat, jugada(0, 0, "long", 25), 0)).toBe("Saldo insuficient");
  });
});

describe("aplicarJugada", () => {
  it("descuenta la apuesta, cuenta la jugada y bloquea la casilla", () => {
    const nou = aplicarJugada(estatDosJugadors(), jugada(1, 5, "short", 25), 3000);
    expect(nou.jugadors[1]).toMatchObject({ saldo: 75, jugades: 1 });
    expect(nou.tauler[5].posicio).toEqual({ jugador: 1, tipus: "short", quantitat: 25, resol: 3000 + DURADA_POSICIO });
  });

  it("no modifica el estado recibido", () => {
    const estat = congelar(estatDosJugadors());
    const copia = JSON.parse(JSON.stringify(estat));
    aplicarJugada(estat, jugada(0, 0), 0);
    expect(estat).toEqual(copia);
  });

  it("si la jugada no vale, lanza un error con el motivo", () => {
    expect(() => aplicarJugada(estatDosJugadors(), jugada(0, 0), 60000)).toThrow("La partida ja ha acabat");
  });

  it("dos jugadas sobre la misma casilla: gana quien llega antes", () => {
    const desAnna = aplicarJugada(estatDosJugadors(), jugada(0, 7), 1000);
    expect(() => aplicarJugada(desAnna, jugada(1, 7), 1200)).toThrow("Casella bloquejada");
  });

  it("resuelve lo vencido antes de aplicar la nueva jugada", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0, "long", 10), 0);
    const nou = aplicarJugada(estat, jugada(0, 1, "long", 10), 2500);
    expect(nou.tauler[0]).toMatchObject({ amo: 0, aposta: 10, posicio: null });
    expect(nou.jugadors[0]).toMatchObject({ saldo: 100, encerts: 1, jugades: 2 });   // 100-10+20-10
  });
});

describe("resoldrePosicions", () => {
  it("si no ha vencido nada, devuelve el mismo estado", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0), 0);
    expect(resoldrePosicions(estat, 1999)).toBe(estat);
  });

  it("casilla libre acertada: recupera la apuesta, gana lo mismo y la casilla es suya", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0, "long", 25), 0);
    const nou = resoldrePosicions(estat, DURADA_POSICIO);
    expect(nou.jugadors[0]).toMatchObject({ saldo: 125, encerts: 1, jugades: 1 });
    expect(nou.tauler[0]).toEqual({ amo: 0, aposta: 25, llavor: seguentLlavor(LLAVOR_PUJA), posicio: null });
  });

  it("casilla libre fallada: pierde la apuesta y la casilla sigue libre con gráfico nuevo", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(0, 0, "short", 10), 0);
    const nou = resoldrePosicions(estat, DURADA_POSICIO);
    expect(nou.jugadors[0]).toMatchObject({ saldo: 90, encerts: 0 });
    expect(nou.tauler[0]).toEqual({ amo: null, aposta: 0, llavor: seguentLlavor(LLAVOR_PUJA), posicio: null });
  });

  it("robo acertado: gana la apuesta, la casilla y +10", () => {
    const estat = ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 10 });
    const nou = resoldrePosicions(aplicarJugada(estat, jugada(0, 0, "long", 25), 0), DURADA_POSICIO);
    expect(nou.jugadors[0].saldo).toBe(100 - 25 + 50 + 10);
    expect(nou.tauler[0]).toMatchObject({ amo: 0, aposta: 25 });
  });

  it("robo fallado: pierde la apuesta y -5, y la casilla sigue siendo del rival", () => {
    const estat = ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 10 });
    const nou = resoldrePosicions(aplicarJugada(estat, jugada(0, 0, "short", 10), 0), DURADA_POSICIO);
    expect(nou.jugadors[0].saldo).toBe(100 - 10 - 5);
    expect(nou.tauler[0]).toMatchObject({ amo: 1, aposta: 10, posicio: null });
  });

  it("el saldo nunca queda negativo en un robo fallado", () => {
    const estat = ambSaldo(ambCasella(estatDosJugadors(), 0, { amo: 1, aposta: 10 }), 0, 15);
    const nou = resoldrePosicions(aplicarJugada(estat, jugada(0, 0, "short", 10), 0), DURADA_POSICIO);
    expect(nou.jugadors[0].saldo).toBe(0);
  });

  it("resuelve las posiciones de los dos jugadores a la vez, sin modificar el estado", () => {
    const desAnna = aplicarJugada(estatDosJugadors(), jugada(0, 0, "long", 10), 0);
    const desPau = congelar(aplicarJugada(desAnna, jugada(1, 1, "long", 50), 100));
    const nou = resoldrePosicions(desPau, 5000);
    expect(nou.jugadors.map((j) => j.saldo)).toEqual([110, 150]);
    expect(desPau.tauler[0].posicio).not.toBeNull();
  });
});

describe("final de la partida", () => {
  it("comptarCaselles cuenta las casillas de cada jugador", () => {
    const estat = ambCasella(ambCasella(estatDosJugadors(), 0, { amo: 0 }), 1, { amo: 0 });
    expect(comptarCaselles(estat, 0)).toBe(2);
    expect(comptarCaselles(estat, 1)).toBe(0);
  });

  it("partidaAcabada: solo a partir de 60 s y sin posiciones abiertas", () => {
    const estat = estatDosJugadors();
    expect(partidaAcabada(estat, 59999)).toBe(false);
    expect(partidaAcabada(estat, DURADA_PARTIDA)).toBe(true);
    const ambPosicio = aplicarJugada(estat, jugada(0, 0), 59000);
    expect(partidaAcabada(ambPosicio, DURADA_PARTIDA)).toBe(false);
    expect(partidaAcabada(resoldrePosicions(ambPosicio, 61000), 61000)).toBe(true);
  });

  it("gana quien tiene más saldo", () => {
    expect(getGuanyador(ambSaldo(estatDosJugadors(), 0, 120))).toBe(0);
    expect(getGuanyador(ambSaldo(estatDosJugadors(), 1, 120))).toBe(1);
  });

  it("empate a saldo: gana quien tiene más casillas", () => {
    expect(getGuanyador(ambCasella(estatDosJugadors(), 3, { amo: 0 }))).toBe(0);
    expect(getGuanyador(ambCasella(estatDosJugadors(), 3, { amo: 1 }))).toBe(1);
  });

  it("empate a saldo y a casillas: empate (null)", () => {
    const estat = ambCasella(ambCasella(estatDosJugadors(), 0, { amo: 0 }), 1, { amo: 1 });
    expect(getGuanyador(estat)).toBeNull();
  });
});

describe("resultatFinal", () => {
  it("resuelve lo pendiente, marca acabada y guarda el uuid del ganador", () => {
    const estat = aplicarJugada(estatDosJugadors(), jugada(1, 0, "long", 50), 59000);   // Pau acierta
    const final = resultatFinal(estat, 61000);
    expect(final.acabada).toBe(true);
    expect(final.estat.tauler[0].posicio).toBeNull();
    expect(final.estat.jugadors[1].saldo).toBe(150);
    expect(final.guanyador).toBe("uuid-pau");
  });

  it("si empatan, guanyador es null", () => {
    expect(resultatFinal(estatDosJugadors(), DURADA_PARTIDA).guanyador).toBeNull();
  });

  it("no modifica el estado recibido", () => {
    const estat = congelar(aplicarJugada(estatDosJugadors(), jugada(0, 0), 59000));
    resultatFinal(estat, 61000);
    expect(estat.tauler[0].posicio).not.toBeNull();
  });
});

describe("passosMostrats", () => {
  const posicio = { jugador: 0, tipus: "long", quantitat: 10, resol: 12000 };   // abierta a los 10 s

  it("0 al abrir, 9 al resolver, y repartido entre medias", () => {
    expect(passosMostrats(posicio, 10000)).toBe(0);
    expect(passosMostrats(posicio, 11000)).toBe(4);
    expect(passosMostrats(posicio, 12000)).toBe(9);
  });

  it("no baja de 0 ni pasa de 9 (relojes un poco desfasados)", () => {
    expect(passosMostrats(posicio, 9500)).toBe(0);
    expect(passosMostrats(posicio, 15000)).toBe(9);
  });
});
