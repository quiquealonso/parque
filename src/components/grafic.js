// grafic.js (componente) — Fase 2 (plan.md, apartado 3 "Gráficos")
// Capa de RENDER: dibuja el gráfico de una semilla como SVG. Devuelve STRINGS (como partitCard).
// Los precios salen de generarGrafic() (src/joc/grafic.js); aquí solo se pintan.
import { generarGrafic, PASSOS_VISIBLES, PASSOS_FUTURS } from "../joc/grafic.js";

export { graficSvg, graficCard }

const AMPLE = 300;   // tamaño del dibujo (viewBox); el CSS lo estira al ancho de la tarjeta
const ALT = 150;

// [Fase 2] graficSvg(): el SVG de un gráfico enseñando los visibles y "passosMostrats" futuros.
//   La escala vertical se calcula SOLO con los visibles (±9), para no chivar el futuro.
//   → llama a:   generarGrafic() (src/joc/grafic.js)
//   ← se usa en: graficCard() (este fichero) y la animación de apostar() (solitari_page.js)
function graficSvg(llavor, passosMostrats = 0) {
  const { visibles, futurs } = generarGrafic(llavor);
  // 1. Escala: de índice/precio a coordenadas x/y del SVG
  const min = Math.min(...visibles) - PASSOS_FUTURS;
  const max = Math.max(...visibles) + PASSOS_FUTURS;
  const total = PASSOS_VISIBLES + PASSOS_FUTURS;
  const x = (index) => (index * AMPLE) / (total - 1);
  const y = (preu) => ALT - ((preu - min) * ALT) / (max - min);
  const punts = (preus, inici) => preus.map((preu, i) => `${x(inici + i)},${y(preu)}`).join(" ");

  // 2. La parte futura empieza en el último visible
  const ultim = visibles.at(-1);
  const mostrats = futurs.slice(0, passosMostrats);
  const colorFutur = mostrats.length && mostrats.at(-1) > ultim ? "#198754" : "#dc3545";

  // 3. El dibujo: línea "ahora" (vertical), nivel del último precio (horizontal), visibles y futuros
  return `
  <svg viewBox="0 0 ${AMPLE} ${ALT}" preserveAspectRatio="none">
    <line x1="${x(PASSOS_VISIBLES - 1)}" y1="0" x2="${x(PASSOS_VISIBLES - 1)}" y2="${ALT}" stroke="#adb5bd" stroke-dasharray="4 4"/>
    <line x1="0" y1="${y(ultim)}" x2="${AMPLE}" y2="${y(ultim)}" stroke="#adb5bd" stroke-dasharray="2 4"/>
    <polyline points="${punts(visibles, 0)}" fill="none" stroke="#0d6efd" stroke-width="2"/>
    ${mostrats.length ? `<polyline points="${punts([ultim, ...mostrats], PASSOS_VISIBLES - 1)}" fill="none" stroke="${colorFutur}" stroke-width="2"/>` : ""}
  </svg>`;
}

// [Fase 2] graficCard(): la tarjeta de un gráfico con sus botones Long y Short.
//   data-index guarda qué gráfico es, para saberlo en el clic.
//   → llama a:   graficSvg() (este fichero)
//   ← se usa en: pintarGrafics() (solitari_page.js) con map(...).join("")
function graficCard(llavor, index) {
  return `
  <div class="col-12 md:col-6" data-index="${index}">
    <div class="card h-100">
      <div class="card-body">
        <h5 class="card-title">Gràfic ${index + 1}</h5>
        <div class="grafic">${graficSvg(llavor)}</div>
        <div class="hstack gap-2 mt-2">
          <button class="btn-solid theme-success" data-tipus="long">Long ▲</button>
          <button class="btn-solid theme-danger" data-tipus="short">Short ▼</button>
        </div>
      </div>
    </div>
  </div>`;
}
