// register.js — Fase 3 (plan.md, apartado 6 "Páginas": #/login y #/register)
// Componentes: crean el formulario, le enganchan el submit y lo DEVUELVEN (no lo pintan).
// El JSON del body se hace AQUÍ; el fetch está en services/supaservice.js.
import { register, login, getOrCreateJugador, insertTable, sessioSubject, TAULA_JUGADORS } from "../services/supaservice.js";

export { loginCard, registerCard }

// [Fase 3] formulari(): el molde común de los dos formularios (título, campos y botón).
//   → llama a:   nada
//   ← se usa en: loginCard() y registerCard() (este fichero)
function formulari(titol, camps, boto) {
  const template = `
  <div class="container py-4" style="max-width: 420px">
    <h2>${titol}</h2>
    <form class="vstack gap-3">
      ${camps}
      <p class="missatge fg-danger mb-0"></p>
      <button type="submit" class="btn-solid theme-primary">${boto}</button>
    </form>
  </div>`;
  const div = document.createElement("div");
  div.innerHTML = template;
  return div.firstElementChild;
}

const CAMP_EMAIL = `<label class="form-label">Email <input class="form-control" type="email" name="email" required></label>`;
const CAMP_PASSWORD = `<label class="form-label">Contrasenya <input class="form-control" type="password" name="password" minlength="6" required></label>`;

// [Fase 3] loginCard(): formulario de login.
//   submit → login() → getOrCreateJugador() → sessioSubject.next(id) → #/solitari
//   → llama a:   login(), getOrCreateJugador(), sessioSubject (services/supaservice.js)
//   ← se usa en: router() (router.js, case "#/login")
function loginCard() {
  const card = formulari("Login", CAMP_EMAIL + CAMP_PASSWORD, "Entrar");
  const form = card.querySelector("form");
  const missatge = card.querySelector(".missatge");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      // 1. Los name de los inputs ya son lo que espera Supabase: { email, password }
      const body = JSON.stringify(Object.fromEntries(new FormData(form)));
      const loginResponse = await login(body);              // token a localStorage
      // 2. Asegurar que tiene fila en "jugadors" (saldo del solitario)
      await getOrCreateJugador(loginResponse.user);
      // 3. Avisar a todos (navbar, solitario) y volver al juego
      sessioSubject.next(loginResponse.user.id);
      window.location.hash = "#/solitari";
    } catch (error) {
      console.error("Error en el login:", error);
      missatge.textContent = "Email o contrasenya incorrectes.";
    }
  });
  return card;
}

// [Fase 3] registerCard(): formulario de registro (nombre + email + contraseña).
//   submit → register() → POST jugadors { id, nom } → sessioSubject.next(id) → #/solitari
//   "Confirm email" está desactivado: el registro ya devuelve el token y se entra directamente.
//   → llama a:   register(), insertTable(), sessioSubject (services/supaservice.js)
//   ← se usa en: router() (router.js, case "#/register")
function registerCard() {
  const campNom = `<label class="form-label">Nom (per al rànquing) <input class="form-control" type="text" name="nom" maxlength="20" required></label>`;
  const card = formulari("Registre", campNom + CAMP_EMAIL + CAMP_PASSWORD, "Crear compte");
  const form = card.querySelector("form");
  const missatge = card.querySelector(".missatge");

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      // 1. El nombre va en "data" (user_metadata de Supabase Auth)
      const { nom, email, password } = Object.fromEntries(new FormData(form));
      const registerResponse = await register(JSON.stringify({ email, password, data: { nom } }));
      if (!registerResponse.access_token) {
        missatge.textContent = "Revisa el correu per confirmar el compte.";
        return;
      }
      // 2. Su fila en "jugadors" (saldo 100 por defecto)
      await insertTable(TAULA_JUGADORS, JSON.stringify({ id: registerResponse.user.id, nom }));
      // 3. Avisar a todos y al juego
      sessioSubject.next(registerResponse.user.id);
      window.location.hash = "#/solitari";
    } catch (error) {
      console.error("Error en el registre:", error);
      missatge.textContent = error.message.includes("already registered")
        ? "Aquest email ja està registrat."
        : "No s'ha pogut crear el compte.";
    }
  });
  return card;
}
