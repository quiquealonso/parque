// Tests de src/joc/grafic.js — semillas y gráficos (plan.md, apartado 3)
import { describe, it, expect } from "vitest";
import {
  mulberry32, generarGrafic, seguentLlavor, haEncertat, generarLlavors,
  PASSOS_VISIBLES, PASSOS_FUTURS, PREU_INICIAL,
} from "../src/joc/grafic.js";

// Semillas buscadas a mano: con la 3 el precio acaba subiendo, con la 1 bajando.
const LLAVOR_PUJA = 3;
const LLAVOR_BAIXA = 1;

describe("mulberry32", () => {
  it("la misma semilla da la misma secuencia", () => {
    const a = mulberry32(42);
    const b = mulberry32(42);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it("da números entre 0 y 1", () => {
    const aleatori = mulberry32(7);
    const numeros = Array(1000).fill(0).map(() => aleatori());
    expect(numeros.every((n) => n >= 0 && n < 1)).toBe(true);
  });

  it("semillas distintas dan secuencias distintas", () => {
    expect(mulberry32(1)()).not.toBe(mulberry32(2)());
  });
});

describe("generarGrafic", () => {
  it("tiene 20 precios visibles y 9 futuros", () => {
    const { visibles, futurs } = generarGrafic(123);
    expect(visibles).toHaveLength(PASSOS_VISIBLES);
    expect(futurs).toHaveLength(PASSOS_FUTURS);
  });

  it("es determinista: misma semilla, mismo gráfico", () => {
    expect(generarGrafic(555)).toEqual(generarGrafic(555));
  });

  it("cada paso es +1 o -1 y empieza al lado del precio inicial", () => {
    const { visibles, futurs } = generarGrafic(999);
    const preus = [PREU_INICIAL, ...visibles, ...futurs];
    const passos = preus.slice(1).map((p, i) => p - preus[i]);
    expect(passos.every((pas) => pas === 1 || pas === -1)).toBe(true);
  });

  it("el último precio futuro nunca es igual al último visible (9 pasos = impar)", () => {
    const iguals = Array(500).fill(0).map((_, i) => generarGrafic(i))
      .filter(({ visibles, futurs }) => futurs.at(-1) === visibles.at(-1));
    expect(iguals).toHaveLength(0);
  });

  it("seguir la tendencia visible acierta alrededor de un 70 %", () => {
    const N = 5000;
    const encerts = Array(N).fill(0).map((_, i) => i * 7919 + 3).filter((llavor) => {
      const { visibles } = generarGrafic(llavor);
      const tipus = visibles.at(-1) >= visibles[0] ? "long" : "short";
      return haEncertat(llavor, tipus);
    }).length;
    expect(encerts / N).toBeGreaterThan(0.65);
    expect(encerts / N).toBeLessThan(0.75);
  });
});

describe("seguentLlavor", () => {
  it("es determinista y cambia la semilla", () => {
    expect(seguentLlavor(10)).toBe(seguentLlavor(10));
    expect(seguentLlavor(10)).not.toBe(10);
  });

  it("devuelve un entero positivo de 32 bits", () => {
    const llavor = seguentLlavor(4294967295);
    expect(Number.isInteger(llavor)).toBe(true);
    expect(llavor).toBeGreaterThanOrEqual(0);
    expect(llavor).toBeLessThan(4294967296);
  });
});

describe("haEncertat", () => {
  it("si el precio sube, acierta el long y falla el short", () => {
    const { visibles, futurs } = generarGrafic(LLAVOR_PUJA);
    expect(futurs.at(-1)).toBeGreaterThan(visibles.at(-1));
    expect(haEncertat(LLAVOR_PUJA, "long")).toBe(true);
    expect(haEncertat(LLAVOR_PUJA, "short")).toBe(false);
  });

  it("si el precio baja, acierta el short y falla el long", () => {
    expect(haEncertat(LLAVOR_BAIXA, "long")).toBe(false);
    expect(haEncertat(LLAVOR_BAIXA, "short")).toBe(true);
  });
});

describe("generarLlavors", () => {
  it("crea N semillas con el azar que le pasan", () => {
    const valors = [0, 0.5, 0.999];
    const aleatori = () => valors.shift();
    expect(generarLlavors(3, aleatori)).toEqual([0, 2147483648, Math.floor(0.999 * 4294967296)]);
  });

  it("con Math.random da 16 enteros", () => {
    const llavors = generarLlavors(16, Math.random);
    expect(llavors).toHaveLength(16);
    expect(llavors.every(Number.isInteger)).toBe(true);
  });
});
