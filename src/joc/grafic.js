// grafic.js — Fase 1 (plan.md, apartado 3: Gráficos)
// Capa de LÓGICA pura: a partir de una semilla (llavor) saca siempre el mismo gráfico.
// Así los dos navegadores del 1 vs 1 ven el mismo gráfico sin enviarse los precios.
// Nada de Math.random() ni Date.now() aquí dentro: el azar llega por parámetro.
export {
  mulberry32, generarGrafic, seguentLlavor, haEncertat, generarLlavors,
  PASSOS_VISIBLES, PASSOS_FUTURS, PREU_INICIAL, PROB_TENDENCIA
}

const PASSOS_VISIBLES = 20;   // lo que ve el jugador antes de apostar
const PASSOS_FUTURS = 9;      // lo que avanza el mercado (impar → el precio nunca acaba igual)
const PREU_INICIAL = 50;
const PROB_TENDENCIA = 0.62;  // cada paso sigue la tendencia oculta con esta probabilidad

// [Apartado 3] mulberry32(): generador de números "aleatorios" con semilla.
//   Devuelve una FUNCIÓN que cada vez que se llama da un número entre 0 y 1.
//   Misma semilla → misma secuencia de números (closure que guarda su estado).
//   → llama a:   nada (solo operaciones de bits)
//   ← se usa en: generarGrafic() (este fichero)
function mulberry32(llavor) {
  let estat = llavor >>> 0;
  return function () {
    estat = (estat + 0x6D2B79F5) >>> 0;
    let t = estat;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [Apartado 3] generarGrafic(): crea el gráfico de una semilla → { visibles, futurs }.
//   visibles = 20 precios que se enseñan; futurs = 9 precios que vienen después.
//   → llama a:   mulberry32() (este fichero)
//   ← se usa en: haEncertat() (este fichero) y, en la fase 2, en el componente del gráfico
function generarGrafic(llavor) {
  const aleatori = mulberry32(llavor);
  // 1. Tendencia oculta: +1 (sube) o -1 (baja)
  const tendencia = aleatori() < 0.5 ? 1 : -1;
  // 2. Los 29 pasos: cada uno sigue la tendencia con probabilidad 0,62
  const passos = Array(PASSOS_VISIBLES + PASSOS_FUTURS).fill(0)
    .map(() => (aleatori() < PROB_TENDENCIA ? tendencia : -tendencia));
  // 3. De pasos a precios: cada precio es el anterior + el paso
  const preus = passos.reduce((acumulat, pas) => [...acumulat, acumulat.at(-1) + pas], [PREU_INICIAL]).slice(1);
  // 4. Partir en lo que se ve y lo que viene
  return {
    visibles: preus.slice(0, PASSOS_VISIBLES),
    futurs: preus.slice(PASSOS_VISIBLES),
  };
}

// [Apartado 3] seguentLlavor(): la semilla del gráfico NUEVO después de una jugada.
//   Es determinista (generador congruencial), así los dos jugadores calculan la misma.
//   → llama a:   nada
//   ← se usa en: resoldrePosicions() (regles.js) y en el solitario (fase 2)
function seguentLlavor(llavor) {
  return (Math.imul(llavor, 1664525) + 1013904223) >>> 0;
}

// [Apartado 3] haEncertat(): ¿ha acertado quien abre un long/short en este gráfico?
//   long acierta si el último precio futuro es MAYOR que el último visible; short, al revés.
//   → llama a:   generarGrafic() (este fichero)
//   ← se usa en: resoldrePosicions() (regles.js) y apostarSolitari() (solitari.js)
function haEncertat(llavor, tipus) {
  const { visibles, futurs } = generarGrafic(llavor);
  const puja = futurs.at(-1) > visibles.at(-1);
  return tipus === "long" ? puja : !puja;
}

// [Apartado 3] generarLlavors(): N semillas nuevas para una partida o para el solitario.
//   El azar (Math.random) se pasa por parámetro → en los tests se puede controlar.
//   → llama a:   aleatori() (la función que le pasen)
//   ← se usa en: crear partida (fase 5) y solitario (fase 2)
function generarLlavors(quantitat, aleatori) {
  return Array(quantitat).fill(0).map(() => Math.floor(aleatori() * 4294967296));
}
