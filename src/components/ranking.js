// ranking.js (componente) — Fase 6 + ranking en directo (plan.md, apartado 6 "Ranking")
// Capa de RENDER de los dos rankings. Los datos llegan YA ordenados por escoltarRanking()
// (services/realtime.js): un observable que emite cada vez que alguien acaba una apuesta del
// solitario o una partida. Aquí solo se pintan (tablas como STRING).
import { sessioSubject } from "../services/supaservice.js";
import { escoltarRanking } from "../services/realtime.js";

export { rankingPage, resumRanking }

const RESUM = 5;   // filas del resumen en #/inici

// [Fase 6] taulaSolitariHtml(): tabla del ranking del solitario (aciertos, apuestas, %).
//   La fila del usuario con login sale resaltada.
//   → llama a:   nada
//   ← se usa en: rankingEnDirecte() (este fichero)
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
//   ← se usa en: rankingEnDirecte() (este fichero)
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

// [Ranking en directo] rankingEnDirecte(): se suscribe a escoltarRanking() y repinta las dos
//   tablas cada vez que llega un ranking nuevo. Al salir de la página (hashchange) se desuscribe:
//   así se cierran los WebSocket y no se acumulan suscripciones.
//   "limit" = cuántas filas (el resumen de #/inici enseña 5; la página, todas).
//   → llama a:   escoltarRanking() (services/realtime.js), taula...Html() (este fichero)
//   ← se usa en: rankingPage() y resumRanking() (este fichero)
function rankingEnDirecte(divSolitari, div1v1, limit) {
  const userId = sessioSubject.getValue();
  const subscripcio = escoltarRanking().subscribe({
    next: ({ solitari, unContraUn }) => {
      divSolitari.innerHTML = taulaSolitariHtml(solitari.slice(0, limit), userId);
      div1v1.innerHTML = taula1v1Html(unContraUn.slice(0, limit), userId);
    },
    error: (error) => {
      console.error("Error amb el rànquing en directe:", error);
      divSolitari.innerHTML = div1v1.innerHTML = "<p class='fg-danger'>No s'ha pogut carregar el rànquing.</p>";
    },
  });
  window.addEventListener("hashchange", () => subscripcio.unsubscribe(), { once: true });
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
//   → llama a:   plantilla(), rankingEnDirecte() (este fichero)
//   ← se usa en: router() (router.js, case "#/ranking")
function rankingPage() {
  const pagina = plantilla("<h2>Rànquing</h2>");
  pagina.classList.add("container", "py-3");
  rankingEnDirecte(pagina.querySelector(".ranking-solitari"), pagina.querySelector(".ranking-1v1"), Infinity);
  return pagina;
}

// [Fase 6] resumRanking(): los 5 primeros de cada ranking, para la página de inicio.
//   → llama a:   plantilla(), rankingEnDirecte() (este fichero)
//   ← se usa en: iniciPage() (components/inici_page.js)
function resumRanking() {
  const resum = plantilla(`<h3 class="mt-4">Rànquing <a class="fs-6" href="#/ranking">(veure'l sencer)</a></h3>`);
  rankingEnDirecte(resum.querySelector(".ranking-solitari"), resum.querySelector(".ranking-1v1"), RESUM);
  return resum;
}
