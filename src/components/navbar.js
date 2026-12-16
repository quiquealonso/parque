// navbar.js — Fase 2 (plan.md, apartado 6 "Páginas")
// Componente: crea el menú y lo DEVUELVE. Lo pone main.js en #navbar.
// En la fase 3 se añaden Login / Register; en la 6, Inici y Ranking.
export { navbar }

// [Fase 2] navbar(): menú con los enlaces (href="#/..." → hashchange → router).
//   → llama a:   nada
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
            <li class="nav-item"><a class="nav-link" href="#/solitari">Solitari</a></li>
          </ul>
        </div>
      </dialog>
    </div>
  </nav>`;

  const divNav = document.createElement("div");
  divNav.innerHTML = template;
  return divNav.firstElementChild;
}
