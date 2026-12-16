// router.js — Fases 2 a 6 (plan.md, apartado 6 "Páginas")
// Decide QUÉ se enseña según el hash. Solo pinta en #app a través de appDivSubject.
// Rutas: #/solitari, #/login, #/register (públicas) y #/inici, #/partida/:id, #/ranking (con login).
// Sin login, las rutas privadas llevan a #/login.
export { router }

import { Subject } from "rxjs";
import { solitariPage } from "./components/solitari_page";
import { loginCard, registerCard } from "./components/register";
import { iniciPage } from "./components/inici_page";
import { partidaPage } from "./components/partida_page";
import { rankingPage } from "./components/ranking";
import { sessioSubject } from "./services/supaservice";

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
// [Fases 2-6] router(): según el hash, manda un elemento a appDivSubject.
//   → llama a:   appDivSubject.next(), las páginas de components/
//   ← se usa en: main.js (hashchange y al arrancar)
function router(hash) {
  // 1. Rutas privadas: sin login → #/login (el hashchange vuelve a llamar al router)
  const privada = hash === "#/inici" || hash === "#/ranking" || hash.startsWith("#/partida/");
  if (privada && !sessioSubject.getValue()) {
    window.location.hash = "#/login";
    return;
  }

  // 2. Rutas con parámetro: #/partida/7
  if (hash.startsWith("#/partida/")) {
    appDivSubject.next(partidaPage(Number(hash.split("/")[2])));
    return;
  }

  // 3. El resto
  switch (hash) {
    case "#/solitari":
      appDivSubject.next(solitari);
      break;

    case "#/login":
      appDivSubject.next(loginCard());
      break;

    case "#/register":
      appDivSubject.next(registerCard());
      break;

    case "#/inici":
      appDivSubject.next(iniciPage());
      break;

    case "#/ranking":
      appDivSubject.next(rankingPage());
      break;

    default:
      const error404 = document.createElement("h1");
      error404.className = "container py-3";
      error404.textContent = "404 - Pàgina no trobada";
      appDivSubject.next(error404);
      break;
  }
}
