// router.js — Fase 2 (plan.md, apartado 6 "Páginas")
// Decide QUÉ se enseña según el hash. Solo pinta en #app a través de appDivSubject.
// Fase 2: solo existe #/solitari. Login, register, inici, partida y ranking llegan después.
export { router }

import { Subject } from "rxjs";
import { solitariPage } from "./components/solitari_page";

// ── 1. Lo que se ve en #app ─────────────────────────────
const appDivSubject = new Subject();

appDivSubject.subscribe((content) => {
  const appDiv = document.querySelector("#app");
  appDiv.innerHTML = "";
  appDiv.append(content);
});

// ── 2. La página del solitario (se crea UNA vez y se reutiliza) ──
// Así el saldo y la cuenta atrás no se pierden al ir a otra ruta y volver.
const solitari = solitariPage();

// ── 3. El router: solo decide QUÉ se enseña ─────────────
// [Fase 2] router(): según el hash, manda un elemento a appDivSubject.
//   → llama a:   appDivSubject.next()
//   ← se usa en: main.js (hashchange y al arrancar)
function router(hash) {
  switch (hash) {
    case "#/solitari":
      appDivSubject.next(solitari);
      break;

    default:
      const error404 = document.createElement("h1");
      error404.className = "container py-3";
      error404.textContent = "404 - Pàgina no trobada";
      appDivSubject.next(error404);
      break;
  }
}
