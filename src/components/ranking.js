// ranking.js (componente) — Fase 6 (plan.md, apartado 6 "Ranking")
// Capa de RENDER de los dos rankings. Los datos salen de supaservice.js y se ordenan con las
// funciones puras de joc/ranking.js; aquí solo se pintan (tablas como STRING).
import { getJugadorsRanking, getPartidesAcabades, sessioSubject } from "../services/supaservice.js";
import { getRankingSolitari, getRanking1v1 } from "../joc/ranking.js";

export { rankingPage, resumRanking }

const RESUM = 5;   // filas del resumen en #/inici

// [Fase 6] taulaSolitariHtml(): tabla del ranking del solitario (aciertos, apuestas, %).
//   La fila del usuario con login sale resaltada.
//   → llama a:   nada
//   ← se usa en: carregarRankings() (este fichero)
function taulaSolitariHtml(files, userId) {
  if (!files.length) return "<p class='fg-3'>Encara no hi ha ningú.</p>";
  return `
  <table class="table">
    <thead><tr><th>#</th><th>Nom</th><th>Encerts</th><th>Apostes</th><th>% encerts</th></tr></thead>
    <tbody>
      ${files.map((j, i) => `
      <tr class="${j.id === userId ? "fila-meva" : ""}">
        <td>${i + 1}</td><td>${j.nom}</td><td>${j.encerts}</td><td>${j.jugades}</td><td>${j.percentatge} %</td>
      </tr>`).join("")}
    </tbody>
  </table>`;
}

// [Fase 6] taula1v1Html(): tabla del ranking 1 vs 1 (ganadas, perdidas, empates).
//   → llama a:   nada
//   ← se usa en: carregarRankings() (este fichero)
function taula1v1Html(files, userId) {
  if (!files.length) return "<p class='fg-3'>Encara no s'ha acabat cap partida.</p>";
  return `
  <table class="table">
    <thead><tr><th>#</th><th>Nom</th><th>Guanyades</th><th>Perdudes</th><th>Empats</th></tr></thead>
    <tbody>
      ${files.map((j, i) => `
      <tr class="${j.id === userId ? "fila-meva" : ""}">
        <td>${i + 1}</td><td>${j.nom}</td><td>${j.guanyades}</td><td>${j.perdudes}</td><td>${j.empats}</td>
      </tr>`).join("")}
    </tbody>
  </table>`;
}

// [Fase 6] carregarRankings(): pide los datos de los dos rankings A LA VEZ (Promise.all),
//   los ordena con las funciones puras y pinta las tablas en los dos divs.
//   "limit" = cuántas filas (el resumen de #/inici enseña 5; la página, todas).
//   → llama a:   getJugadorsRanking(), getPartidesAcabades() (services/supaservice.js),
//                getRankingSolitari(), getRanking1v1() (joc/ranking.js), taula...Html() (este fichero)
//   ← se usa en: rankingPage() y resumRanking() (este fichero)
async function carregarRankings(divSolitari, div1v1, limit) {
  const userId = sessioSubject.getValue();
  try {
    const [jugadors, partides] = await Promise.all([getJugadorsRanking(), getPartidesAcabades()]);
    divSolitari.innerHTML = taulaSolitariHtml(getRankingSolitari(jugadors).slice(0, limit), userId);
    div1v1.innerHTML = taula1v1Html(getRanking1v1(partides).slice(0, limit), userId);
  } catch (error) {
    console.error("Error carregant els rànquings:", error);
    divSolitari.innerHTML = div1v1.innerHTML = "<p class='fg-danger'>No s'han pogut carregar.</p>";
  }
}

// [Fase 6] plantilla(): los dos bloques (1 vs 1 y solitario), uno al lado del otro.
//   → llama a:   nada
//   ← se usa en: rankingPage() y resumRanking() (este fichero)
function plantilla(titol) {
  const div = document.createElement("div");
  div.innerHTML = `
  <div>
    ${titol}
    <div class="row g-4">
      <div class="md:col-6"><h4>1 vs 1</h4><div class="ranking-1v1">Carregant...</div></div>
      <div class="md:col-6"><h4>Solitari</h4><div class="ranking-solitari">Carregant...</div></div>
    </div>
  </div>`;
  return div.firstElementChild;
}

// [Fase 6] rankingPage(): la página #/ranking con los dos rankings enteros.
//   → llama a:   plantilla(), carregarRankings() (este fichero)
//   ← se usa en: router() (router.js, case "#/ranking")
function rankingPage() {
  const pagina = plantilla("<h2>Rànquing</h2>");
  pagina.classList.add("container", "py-3");
  carregarRankings(pagina.querySelector(".ranking-solitari"), pagina.querySelector(".ranking-1v1"), Infinity);
  return pagina;
}

// [Fase 6] resumRanking(): los 5 primeros de cada ranking, para la página de inicio.
//   → llama a:   plantilla(), carregarRankings() (este fichero)
//   ← se usa en: iniciPage() (components/inici_page.js)
function resumRanking() {
  const resum = plantilla(`<h3 class="mt-4">Rànquing <a class="fs-6" href="#/ranking">(veure'l sencer)</a></h3>`);
  carregarRankings(resum.querySelector(".ranking-solitari"), resum.querySelector(".ranking-1v1"), RESUM);
  return resum;
}
