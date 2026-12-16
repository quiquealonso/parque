// Tests de src/joc/solitari.js — apuesta y recarga del solitario (plan.md, apartado 2)
import { describe, it, expect } from "vitest";
import {
  validarApostaSolitari, apostarSolitari, calcularRecarrega, aplicarRecarrega, tempsFinsRecarrega, formatarTemps,
  nouJugadorSolitari, filaAJugador, jugadorAFila,
  INTERVAL_RECARREGA,
} from "../src/joc/solitari.js";

const LLAVOR_PUJA = 3;   // long acierta, short falla
const MINUT = 60000;
const jugador = { saldo: 100, encerts: 2, jugades: 5 };

describe("validarApostaSolitari", () => {
  it("una apuesta correcta vale (null)", () => {
    expect(validarApostaSolitari(jugador, "long", 50)).toBeNull();
  });

  it("cantidad, tipo y saldo incorrectos", () => {
    expect(validarApostaSolitari(jugador, "long", 15)).toBe("Quantitat no vàlida");
    expect(validarApostaSolitari(jugador, "up", 10)).toBe("Tipus no vàlid");
    expect(validarApostaSolitari({ ...jugador, saldo: 20 }, "short", 25)).toBe("Saldo insuficient");
  });
});

describe("apostarSolitari", () => {
  it("acierto: gana la cantidad apostada", () => {
    const { jugador: nou, encert } = apostarSolitari(jugador, LLAVOR_PUJA, "long", 25);
    expect(encert).toBe(true);
    expect(nou).toEqual({ saldo: 125, encerts: 3, jugades: 6 });
  });

  it("fallo: pierde la cantidad apostada", () => {
    const { jugador: nou, encert } = apostarSolitari(jugador, LLAVOR_PUJA, "short", 10);
    expect(encert).toBe(false);
    expect(nou).toEqual({ saldo: 90, encerts: 2, jugades: 6 });
  });

  it("no modifica el jugador recibido", () => {
    const congelat = Object.freeze({ ...jugador });
    apostarSolitari(congelat, LLAVOR_PUJA, "long", 10);
    expect(congelat.saldo).toBe(100);
  });

  it("si la apuesta no vale, lanza un error", () => {
    expect(() => apostarSolitari({ ...jugador, saldo: 5 }, LLAVOR_PUJA, "long", 10)).toThrow("Saldo insuficient");
  });
});

describe("calcularRecarrega", () => {
  it("antes de 10 minutos no suma nada", () => {
    expect(calcularRecarrega(40, 0, 9 * MINUT)).toEqual({ saldo: 40, ultima: 0 });
  });

  it("a los 25 minutos suma +20 y guarda los 5 minutos sobrantes", () => {
    expect(calcularRecarrega(40, 0, 25 * MINUT)).toEqual({ saldo: 60, ultima: 20 * MINUT });
  });

  it("después de varias horas fuera suma todo lo acumulado (3 h = +180)", () => {
    const ultima = Date.parse("2026-12-16T10:00:00Z");
    const ara = Date.parse("2026-12-16T13:04:00Z");
    expect(calcularRecarrega(0, ultima, ara)).toEqual({ saldo: 180, ultima: ultima + 180 * MINUT });
  });

  it("si el reloj va hacia atrás, no resta", () => {
    expect(calcularRecarrega(50, 10 * MINUT, 0)).toEqual({ saldo: 50, ultima: 10 * MINUT });
  });
});

describe("tempsFinsRecarrega y formatarTemps", () => {
  it("justo después de recargar faltan 10 minutos", () => {
    expect(tempsFinsRecarrega(0, 0)).toBe(INTERVAL_RECARREGA);
  });

  it("Próximo +10 en 7:32", () => {
    const falta = tempsFinsRecarrega(0, 2 * MINUT + 28000);
    expect(falta).toBe(452000);
    expect(formatarTemps(falta)).toBe("7:32");
  });

  it("si el reloj va hacia atrás, faltan 10 minutos", () => {
    expect(tempsFinsRecarrega(MINUT, 0)).toBe(INTERVAL_RECARREGA);
  });

  it("formatarTemps redondea hacia arriba y pone dos cifras en los segundos", () => {
    expect(formatarTemps(0)).toBe("0:00");
    expect(formatarTemps(999)).toBe("0:01");
    expect(formatarTemps(61000)).toBe("1:01");
    expect(formatarTemps(INTERVAL_RECARREGA)).toBe("10:00");
  });
});

describe("aplicarRecarrega", () => {
  it("aplica la recarga al jugador entero y conserva aciertos y jugadas", () => {
    const amb = { saldo: 0, encerts: 4, jugades: 9, ultima: 0 };
    expect(aplicarRecarrega(amb, 35 * MINUT)).toEqual({ saldo: 30, encerts: 4, jugades: 9, ultima: 30 * MINUT });
  });

  it("no modifica el jugador recibido", () => {
    const congelat = Object.freeze({ saldo: 0, encerts: 0, jugades: 0, ultima: 0 });
    aplicarRecarrega(congelat, 20 * MINUT);
    expect(congelat.saldo).toBe(0);
  });
});

describe("nouJugadorSolitari, filaAJugador y jugadorAFila", () => {
  it("un jugador nuevo empieza con 100 y la recarga contando desde ara", () => {
    expect(nouJugadorSolitari(5000)).toEqual({ saldo: 100, encerts: 0, jugades: 0, ultima: 5000 });
  });

  it("fila de Supabase → jugador (la fecha pasa a milisegundos)", () => {
    const fila = { id: "a", nom: "Anna", saldo: 70, encerts: 3, jugades: 8, ultima_recarrega: "2026-12-16T10:00:00+00:00" };
    expect(filaAJugador(fila)).toEqual({ saldo: 70, encerts: 3, jugades: 8, ultima: Date.parse("2026-12-16T10:00:00Z") });
  });

  it("jugador → fila para el PATCH (ida y vuelta da lo mismo)", () => {
    const jugador = { saldo: 70, encerts: 3, jugades: 8, ultima: Date.parse("2026-12-16T10:00:00Z") };
    const fila = jugadorAFila(jugador);
    expect(fila).toEqual({ saldo: 70, encerts: 3, jugades: 8, ultima_recarrega: "2026-12-16T10:00:00.000Z" });
    expect(filaAJugador(fila)).toEqual(jugador);
  });
});
