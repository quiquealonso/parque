// navbar.js — Fases 2, 3, 5 y 6 (plan.md, apartado 6 "Páginas")
// Componente: crea el menú y lo DEVUELVE. Lo pone main.js en #navbar.
// Es reactivo a la sesión: sin login enseña Login/Registre; con login, Inici, Rànquing y Sortir.
import { sessioSubject, logout } from "../services/supaservice.js";

export { navbar }

// [Fases 2-3] navbar(): menú con los enlaces (href="#/..." → hashchange → router).
//   → llama a:   sessioSubject.subscribe(), logout() (services/supaservice.js)
//   ← se usa en: main.js (DOMContentLoaded)
function navbar() {
  const template = `
  <nav class="navbar md:navbar-expand bg-1">
    <div class="container-fluid">
      <a class="navbar-brand" href="#/solitari">Parqué</a>
      <button class="btn-icon navbar-toggler" type="button" data-bs-toggle="drawer" data-bs-target="#navbarDrawer" aria-controls="navbarDrawer" aria-label="Toggle navigation">
        <span class="navbar-toggler-icon" aria-hidden="true"></span>
      </button>
      <dialog class="drawer drawer-end" id="navbarDrawer">
        <div class="drawer-header">
          <h5 class="drawer-title">Menú</h5>
          <button type="button" class="btn-close" data-bs-dismiss="drawer" aria-label="Close"></button>
        </div>
        <div class="drawer-body mb-2 md:mb-0">
          <ul class="nav navbar-nav me-auto">
            <li class="nav-item amb-login"><a class="nav-link" href="#/inici">Inici (1 vs 1)</a></li>
            <li class="nav-item"><a class="nav-link" href="#/solitari">Solitari</a></li>
            <li class="nav-item amb-login"><a class="nav-link" href="#/ranking">Rànquing</a></li>
          </ul>
          <ul class="nav navbar-nav">
            <li class="nav-item sense-login"><a class="nav-link" href="#/login">Login</a></li>
            <li class="nav-item sense-login"><a class="nav-link" href="#/register">Registre</a></li>
            <li class="nav-item amb-login"><a class="nav-link" href="#/solitari" id="logout">Sortir</a></li>
          </ul>
        </div>
      </dialog>
    </div>
  </nav>`;

  const divNav = document.createElement("div");
  divNav.innerHTML = template;
  const navElement = divNav.firstElementChild;

  // 1. Enseñar unos enlaces u otros según haya sesión
  sessioSubject.subscribe((userId) => {
    navElement.querySelectorAll(".sense-login").forEach((li) => (li.hidden = Boolean(userId)));
    navElement.querySelectorAll(".amb-login").forEach((li) => (li.hidden = !userId));
  });

  // 2. Sortir: borra la sesión (el href ya lleva a #/solitari)
  navElement.querySelector("#logout").addEventListener("click", () => logout());

  return navElement;
}
