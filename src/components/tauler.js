// tauler.js — Fase 5 (plan.md, apartado 2 "1 vs 1")
// Capa de RENDER del 1 vs 1: el tablero 4x4 y el marcador. Devuelven STRINGS (como partitCard).
// No deciden nada: reciben el estado (ya resuelto con resoldrePosicions) y lo pintan.
import { graficSvg } from "./grafic.js";
import { comptarCaselles, passosMostrats } from "../joc/regles.js";

export { taulerHtml, marcadorHtml }

// [Fase 5] casellaHtml(): una casilla: su gráfico, de quién es (color) y su número (la apuesta).
//   Si tiene una posición abierta, el gráfico avanza solo (passosMostrats) y sale el candado.
//   → llama a:   graficSvg() (grafic.js), passosMostrats() (joc/regles.js)
//   ← se usa en: taulerHtml() (este fichero)
function casellaHtml(casella, index, meu, ara, seleccionada) {
  const classes = ["casella"];
  if (casella.amo === meu) classes.push("meva");
  else if (casella.amo !== null) classes.push("rival");
  if (casella.posicio) classes.push("bloquejada");
  if (index === seleccionada) classes.push("seleccionada");

  const passos = casella.posicio ? passosMostrats(casella.posicio, ara) : 0;
  const etiqueta = [
    casella.amo !== null ? casella.aposta : "",
    casella.posicio ? `🔒 ${casella.posicio.tipus}` : "",
  ].join(" ");

  return `
  <div class="${classes.join(" ")}" data-casella="${index}">
    <span class="etiqueta">${etiqueta}</span>
    ${graficSvg(casella.llavor, passos)}
  </div>`;
}

// [Fase 5] taulerHtml(): las 16 casillas con map(...).join("").
//   → llama a:   casellaHtml() (este fichero)
//   ← se usa en: pintar() (components/partida_page.js)
function taulerHtml(estat, meu, ara, seleccionada) {
  return estat.tauler.map((casella, i) => casellaHtml(casella, i, meu, ara, seleccionada)).join("");
}

// [Fase 5] marcadorHtml(): saldo y casillas de cada jugador. "meu" (0 o 1) sale marcado como "tu".
//   → llama a:   comptarCaselles() (joc/regles.js)
//   ← se usa en: pintar() (components/partida_page.js)
function marcadorHtml(estat, meu) {
  return estat.jugadors.map((jugador, i) => `
  <div class="marcador ${i === meu ? "meva" : "rival"}">
    <strong>${jugador.nom}${i === meu ? " (tu)" : ""}</strong>
    — saldo <strong>${jugador.saldo}</strong>, caselles ${comptarCaselles(estat, i)}
  </div>`).join("");
}
