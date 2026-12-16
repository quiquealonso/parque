# CLAUDE.md — Aprender JavaScript al estilo del profesor (DWEC)

Este repositorio es mi material de **Desenvolupament Web en Entorn Client (2º DAW)**.
Quiero aprender a programar **igual que mi profesor**: misma estructura, mismos nombres, mismas costumbres.
Todo lo que hay aquí sale de su código real (`exemples-dwec`, `actividades_javascript`, `libro_dwec`, exámenes resueltos).

---

## 0. Cómo tienes que trabajar conmigo (Claude como maestro)

- **Por defecto, todo hecho.** Claude hace el proyecto entero, lo comenta (abajo) y lo prueba (sección 18). **No me preguntes** si lo quiero guiado o hecho. Solo vamos función a función (tú propones el paso, yo lo escribo, tú lo corriges) si yo digo "guiado".
- **"Todo" = lo que yo le pase, menos los apartados que le diga que no haga.** Si digo "no hagas el apartado 4", ese apartado **no se toca**: ni código a medias, ni funciones vacías, ni rutas, ni pruebas. En el mapa del enunciado de `main.js` queda como `4. (NO HECHO: lo hago yo)` y en `pruebas.md` como no probado. El resto del proyecto tiene que funcionar sin él.
- Si un apartado que sí tiene que hacer **depende** de uno excluido (p.ej. el CRUD necesita el login), **pregunta antes** en vez de hacer el excluido por su cuenta.
- Antes de escribir código, **lee el enunciado** (suele estar en un comentario `/* ... */` arriba del archivo o en los `spec/*.test.js`) y escribe el **mapa del enunciado** (qué funciones y ficheros, en qué orden). En modo "todo hecho" **no esperes mi respuesta**: sigue programando.
- Cuando me corrijas, **compara con cómo lo haría el profesor** (secciones de abajo) y dime la diferencia.
- Si hay tests (vitest/jasmine), el objetivo es que pasen: `npm test` / `npx vitest`. Respeta **el nombre exacto** de las funciones que exportan los tests.
- Código **sencillo**: si hay una forma corta y una "pro", usa la que usaría él en un examen.
- Los comentarios y nombres pueden ir en **valenciano, castellano o inglés** mezclados, como hace él (`plantilla`, `contenedor`, `buscador`, `obtenirAPI`, `renderXxx`, `getXxx`).
- Programo en **VS Code**, en clase con **Linux**. Los proyectos son **Vite vanilla** (`npm create vite@latest` → vanilla).
- Nunca pongas claves reales (Supabase, API keys) en el código que me propongas; usa constantes tipo `SUPABASE_KEY` que salen del `.env`.
- **Antes de decir que algo está terminado, pruébalo** (sección 18). No supongas el nombre de las tablas: te lo doy yo (sección 16).

### Comentar el código según el enunciado (siempre)

Cuando le paso un enunciado, además de escribir (o corregir) el código, Claude lo deja **comentado para que pueda seguir la estructura y el flujo**: qué parte del enunciado resuelve cada cosa, qué hace cada función, a quién llama y dónde se usa al final. Vale igual en modo guiado: lo que Claude proponga ya lleva estos comentarios, y si mi código no los tiene, se los añade al corregirlo.

1. **Mapa del enunciado** al principio de `main.js`: cada apartado → ficheros y funciones que lo resuelven, en el orden del flujo.
   ```js
   /*
     ENUNCIADO → DÓNDE SE HACE
     1. Login y registro  → components/login_card.js (loginCard)
                            → services/supaservice.js (login, register)
                            → router.js case "#/login"
     2. Listado           → services/supaservice.js (filterTitles + titlesSubject)
                            → router.js case "#/movies" → components/title_card.js (titleCard)
     ...
   */
   ```
2. **Cabecera de cada fichero**: qué apartados cubre y qué papel tiene en el flujo (datos / router / componente / main).
   ```js
   // router.js — Apartados 1, 2 y 3
   // Decide QUÉ se enseña según el hash. Solo pinta en #app a través de appDivSubject.
   ```
3. **Encima de cada función, siempre las mismas 3 líneas**:
   ```js
   // [Apartado 1] loginCard(): crea el formulario de login y lo DEVUELVE (no lo pinta).
   //   → llama a:   login()   (services/supaservice.js)
   //   ← se usa en: router()  (router.js, case "#/login")
   function loginCard() { ... }
   ```
   - **qué hace**, en una frase;
   - **→ llama a**: las funciones o servicios que usa, con su fichero;
   - **← se usa en**: dónde se llama al final (fichero + ruta, evento o función).
4. Dentro de las funciones largas, pasos numerados `// 1. ...`, `// 2. ...`, como hace el profesor.
5. Comentarios **cortos**: explican el papel de la pieza en la app, no la sintaxis de JavaScript.
6. Cada paso termina, en la respuesta del chat, con el **recorrido** de lo que se acaba de hacer en una línea con flechas, por ejemplo:
   `clic "Login" → submit → login() → token a localStorage → hash "#/movies" → hashchange → router() → appDivSubject → #app`

---

## 1. La filosofía del profesor (lo que repite en clase)

1. **Funciones pequeñas que hacen UNA cosa** y **devuelven** algo (datos, un `div`, un array de `div`s). KISS y DRY: si una línea se repite, va a una función.
2. **Funciones puras siempre que se pueda**: misma entrada → misma salida, sin variables globales, sin DOM, sin red. Las que hacen `fetch` o tocan el DOM no pueden ser puras, y se separan.
3. **Inmutabilidad**: no se modifica lo que llega por parámetro → se copia con spread (`{...obj}`, `[...array]`, `new Set(set)`).
4. **De 1 a 3 parámetros.** Si hacen falta más, se pasa un objeto.
5. **Separar capas**: obtener datos (`getXxx`) → transformar (`filterXxx`, `normalizeXxx`, `getStatistics`) → pintar (`renderXxx`) → enganchar en el `DOMContentLoaded`.
6. **El DOM se toca al final**, en el "main". Las funciones de render **devuelven** elementos, no los insertan.
7. Usa mucho `console.log(...)` y **deja código antiguo comentado** (`/* ... */`) cuando cambia de versión. No pasa nada.
8. **Asincronía** = cada vez que el programa espera algo (red, evento, tiempo). Hoy usa `async/await`; en ejemplos antiguos `.then().catch()`.

---

## 2. Estructura de un proyecto

### Proyecto pequeño / examen corto
Todo en `src/main.js` (o `index.js`), con este orden:

```
1. imports (import "./style.css", rxjs, otros módulos)
2. constantes (URL_API...)
3. clases (si las pide)
4. funciones de datos  -> getXxx (async)
5. funciones de lógica -> filterXxx, getXxx puros, normalizeXxx
6. funciones de render -> renderXxx (devuelven div)
7. document.addEventListener("DOMContentLoaded", async () => { ... })
```

### Proyecto mediano (Supabase, Web Components)
```
index.html
main.js / index.js        -> solo arranca (o solo registra componentes)
router.js                 -> decide qué pintar según window.location.hash
services/xxxService.js    -> fetch y datos (exporta funciones)
components/xxx/xxx.js     -> render o Web Components (+ style.css)
utils.js                  -> helpers funcionales (compose, etc.)
```

Él escribe los exports **arriba del archivo**:
```js
export { getMovies, getMovie };
```
o directamente `export const getAlerts = async (n) => {...}` / `export function getXxx() {...}`.

### `index.html` mínimo
Contenedores con `id` y el script como módulo:
```html
<div id="header"></div>
<div id="app"></div>
<script type="module" src="/src/main.js"></script>
```

---

## 3. Obtener datos (fetch) — su firma

**Forma estándar (la que más usa):**
```js
async function getData(url) {
  const response = await fetch(url);
  const data = await response.json();
  return data;
}
```

**Forma compacta (examen Gasolineras):**
```js
async function getProvincias() {
  return await (await fetch('https://.../Listados/Provincias/')).json();
}
```

**Con parámetros en la URL → template string:**
```js
const response = await fetch(`${url}?_page=${page}&_limit=${perPage}`);
```

**Con cabeceras (examen Avamet, Basic Auth):**
```js
async function getData(url, port, table, user, password) {
  const uri = `https://${url}:${port}/${table}/_search?size=4000`;
  console.log(uri);
  const response = await fetch(uri,
    { headers: { "Authorization": "Basic " + btoa(`${user}:${password}`) } });
  const data = await response.json();
  return data;
}
```

**Supabase (login, registro, CRUD, Storage)** → **ver sección 17**. Es la única forma válida (la de `partits`): todo va en `services/supaservice.js` y el token se guarda dentro de `login()`.

> Notas json-server: `_page` + `_limit` devuelve un array; `_page` + `_per_page` (v1.x) devuelve `{ data, pages, next, prev }`.

---

## 4. Transformar datos — programación funcional (su punto fuerte)

Siempre `map`, `filter`, `reduce`, `find`, `sort`, `Set`. Casi nunca `for` clásico.

**Valores únicos** (examen Avamet):
```js
function getDays(data) {
  const hits = data.hits.hits;
  const dates = hits.map(h => h._source.live_updated);
  const days = dates.map(d => d.split(" ")[0]);
  return [...new Set(days)];
}
```

**Filtrar + map en cadena:**
```js
function getRegistersDay(data, day) {
  return data.hits.hits.filter(register => {
    const dayRegister = register._source.live_updated.split(" ")[0];
    return dayRegister == day;
  }).map(r => r._source);
}
```

**Estadísticas devolviendo un objeto con shorthand:**
```js
function getStatistics(dataDay) {
  const temperatures = dataDay.map(r => r.live_temp);
  const max = Math.max(...temperatures);
  const min = Math.min(...temperatures);
  const avg = Math.round(10 * temperatures.reduce((p, c) => p + c, 0) / temperatures.length) / 10;
  const hourMax = dataDay.find(r => r.live_temp == max).live_updated.split(" ")[1];
  return { max, min, avg, hourMax };
}
```

**Normalizar datos feos de una API** (examen Gasolineras): `map` que devuelve objeto nuevo con `({ ... })`, `parseFloat`, `replace(',', '.')`, `?.` y `||`:
```js
function normalizeStationData(rawData) {
  return rawData.ListaEESSPrecio.map(item => ({
    id: item["IDEESS"],
    name: item["Rótulo"] || item["Rotulo"],
    latitude: parseFloat(item["Latitud"].replace(',', '.')),
    gas95: parseFloat(item["Precio Gasolina 95 E5"]?.replace(',', '.') || null),
  }));
}
```

**Filtrar, ordenar y quedarse con un rango:**
```js
function getBestGasStations(gasStations, gasType, priceRange) {
  const bestGasStations = gasStations.filter(station => station[gasType])
    .sort((a, b) => a[gasType] - b[gasType]);
  const best = bestGasStations[0];
  return bestGasStations.filter(station => station[gasType] <= best[gasType] + priceRange);
}
```

**Buscador por texto:**
```js
const filtrats = items.filter(i => i.name.toLowerCase().includes(text.toLowerCase()));
```

**Añadir una propiedad SIN mutar (spread):**
```js
export const addImgUrL = (artWork) => ({
  ...artWork,
  img_url: `https://www.artic.edu/iiif/2/${artWork.image_id}/full/843,/0/default.jpg`
});
```

**Currying** (función que devuelve función) — lo usa cuando un dato es "fijo":
```js
export const mapFavorites = (favorites) => (alerts) =>
  alerts.map(a => ({ ...a, favorite: favorites.has(a["@id"]) }));

export const toggleToFavorites = (favorites) => (alertId) => {
  const setCopy = new Set(favorites);                          // copia, no muta
  setCopy[setCopy.has(alertId) ? "delete" : "add"](alertId);
  return setCopy;
};
// uso: favorites = toggleToFavorites(favorites)(id);
```

**Closure que guarda estado** (examen Gasolineras, marcadores del mapa):
```js
function addGasStations(map) {
  let markers = [];
  return function (gasStations) {
    markers.forEach(marker => map.removeLayer(marker));   // primer borrar
    markers = gasStations.map(station => L.marker([station.latitude, station.longitude]).addTo(map));
  };
}
```

**Composición** (su `utils.js`):
```js
export const _ = {
  compose: (...fns) => x => fns.reduceRight(async (v, f) => f(await v), x),
  json: (request) => request.json(),
  getURL: async (url) => _.compose(_.json, fetch)(url),
};
```

**Muchas peticiones a la vez → `Promise.all` con `map`:**
```js
export const getALlDataArtworks = async (artWorks) => {
  const promises = artWorks.map(artWork => getAllDataArtWork(artWork));
  return Promise.all(promises);
};
```

---

## 5. Pintar (render) — su firma

**Un elemento → función que crea un `div` con template string y lo DEVUELVE:**
```js
function renderStatistics(statistics, day) {
  const div = document.createElement('div');
  div.innerHTML = `
  <h2>${day}</h2>
  <p>Max: ${statistics.max}, Min: ${statistics.min}</p>
  `;
  return div;
}
```

**Lista → `map` con la función de un elemento:**
```js
export const createAlertsDivs = (alerts) => alerts.map(createAlertDiv);
```

**Opciones de un select / filas de tabla → `map(...).join("")` dentro del template:**
```js
function renderSelectDays(days) {
  const select = document.createElement('select');
  select.id = "selectDays";
  select.innerHTML = days.map(day => `<option value="${day}">${day}</option>`).join(" ");
  return select;
}
```
```js
function generateMoviesList(moviesList) {
  const moviesListDiv = document.createElement("div");
  moviesListDiv.innerHTML = `
    <table>
      <thead><tr><th>Títol original</th><th>Data</th><th>Link</th></tr></thead>
      ${moviesList.map(generateMovieRow).join(" ")}
    </table>`;
  return moviesListDiv;
}
```

**Condicionales dentro de la plantilla:**
```js
`${station.gas95 ? `<br> Gasolina 95: ${station.gas95}` : ''}`
```

**`data-*` para guardar ids** y recuperarlos en el evento:
```js
divAlerta.dataset.id = alerta["@id"];
// ...
const id = event.currentTarget.dataset.id;
```

**Botones de paginación:**
```js
const pagesButtons = Array(nPages).fill(0).map((_, i) => i).map(createElement('button'));
pagesDiv.replaceChildren(...pagesButtons);
```

**Vaciar y volver a pintar:** `container.innerHTML = ''; container.append(...divs);` o `container.replaceChildren(...divs);`

---

## 6. El "main" — `DOMContentLoaded`

Aquí (y solo aquí) se juntan las piezas: se buscan los contenedores, se piden los datos, se pinta y se ponen los listeners.

```js
document.addEventListener("DOMContentLoaded", async () => {
  const data = await getData(URL, PORT, "avamet", USER, PASS);
  const days = getDays(data);
  const select = renderSelectDays(days);
  document.querySelector("#header").append(select);

  renderDay(data, days.at(-1));          // pinta el último día al arrancar

  select.addEventListener("change", () => {
    console.log(select.value);
    renderDay(data, select.value);
  });
});
```

Función "puente" que junta lógica + render + DOM (la usa para no repetir código entre el arranque y el evento):
```js
function renderDay(data, day) {
  const registersDay = getRegistersDay(data, day);
  const statistics = getStatistics(registersDay);
  const appDiv = document.querySelector("#app");
  appDiv.innerHTML = '';
  appDiv.append(renderStatistics(statistics, day));
}
```

Eventos que usa: `click`, `change` (select), `input`/`keyup` (buscador, range), `submit` con `e.preventDefault()`, `hashchange` (router).

**Caché con `Map`** para no repetir peticiones (Gasolineras):
```js
if (provinciasMap.has(provincia)) {
  gasStations = provinciasMap.get(provincia);
} else {
  gasStations = normalizeStationData(await getGasData(provincia));
  provinciasMap.set(provincia, gasStations);
}
```

---

## 7. Comunicación entre partes: `CustomEvent`

Un componente/div **emite** un evento con los datos en `detail`; el main lo **escucha**. Lo usa en vanilla y en Web Components.

```js
function emitChangeEvent() {
  const data = {
    provincia: select.value,
    gasType: divProvincias.querySelector('#gasType').value,
    priceRange: parseFloat(priceRangeInput.value)
  };
  divProvincias.dispatchEvent(new CustomEvent('changeFilters', { detail: data }));
}
// en el main:
selectProvincias.addEventListener('changeFilters', async (event) => {
  const { provincia, gasType, priceRange } = event.detail;   // desestructuración
  // ...
});
```

En Web Components añade `bubbles: true, composed: true` para que salga del shadow DOM.

---

## 8. Router con hash (SPA) — modelo `partits`

> Es la **única** versión que se usa. El router antiguo de `movies` (`route.split('/')` + `container.append`) ya no vale.

### El flujo completo

```
clic en <a href="#/login">   (o, desde código, window.location.hash = "#/login")
   ↓
main.js: window "hashchange" → router(window.location.hash)
   ↓
router.js: switch (hash) decide QUÉ enseñar → crea el elemento: loginCard()
   ↓
appDivSubject.next(elemento)
   ↓
appDivSubject.subscribe(...): vacía #app y hace append(elemento)
```

Cada pieza hace **una sola cosa**:
- **`main.js`**: pone la navbar, escucha `hashchange` y llama al router. No pinta páginas.
- **`router(hash)`**: solo **decide** qué se enseña. No toca `#app` directamente.
- **`appDivSubject`**: el **único** sitio que toca `#app`. Un `Subject` es como un tubo: lo que entra por `.next(x)` le llega al `subscribe`.
- **Componentes** (`loginCard()`, `partitForm()`...): crean su elemento, le enganchan sus listeners y lo **devuelven**.

### `router.js`

```js
export { router }

import { Subject } from "rxjs";
import { getTable, partitsSubject, filterPartits } from "./services/supaservice";
import { partitCard } from "./components/partit_card";
import { partitForm } from "./components/partit_form";
import { registerCard, loginCard } from "./components/register";
import { profileCard } from "./components/profile_card";

// ── 1. Lo que se ve en #app ─────────────────────────────
const appDivSubject = new Subject();

appDivSubject.subscribe((content) => {
  const appDiv = document.querySelector("#app");
  appDiv.innerHTML = "";
  appDiv.append(content);
});

// ── 2. La página de partidos (se crea UNA vez y se reutiliza) ──
const partitsPage = document.createElement("div");
const partitsTitol = document.createElement("h2");
const partitsDiv = document.createElement("div");
partitsDiv.className = "row g-3 mt-3";
partitsPage.append(partitsTitol, partitForm(), partitsDiv);

partitsSubject.subscribe({
  next: (partits) => {
    partitsDiv.innerHTML = partits.length
      ? partits.map(partitCard).join("")
      : "<p>No hay partidos.</p>";
  },
  error: (error) => console.error("Error con los partidos:", error),
});

// ── 3. El router: solo decide QUÉ se enseña ─────────────
function router(hash) {
  if (hash.startsWith("#/search/")) {                       // rutas con parámetro
    const searchTerm = decodeURIComponent(hash.split("/")[2]);
    partitsTitol.textContent = `Resultados para: ${searchTerm}`;
    appDivSubject.next(partitsPage);
    filterPartits("partits", searchTerm);
    return;
  }

  switch (hash) {
    case "#/partits":
      partitsTitol.textContent = "Todos los partidos";
      appDivSubject.next(partitsPage);
      filterPartits("partits", "");
      break;

    case "#/login":
      appDivSubject.next(loginCard());
      break;

    case "#/register":
      appDivSubject.next(registerCard());
      break;

    case "#/profile":
      const profileDiv = document.createElement("div");
      appDivSubject.next(profileDiv);                        // 1º se enseña el div vacío
      getTable("profiles", { id: `eq.${localStorage.getItem("userId")}` })
        .then((profiles) => profileDiv.append(profileCard(profiles[0])))   // 2º se llena al llegar los datos
        .catch((error) => console.error("Error cargando el perfil:", error));
      break;

    default:
      const error404 = document.createElement("h1");
      error404.textContent = "404 - Página no encontrada";
      appDivSubject.next(error404);
      break;
  }
}
```

**Por qué la página de lista se crea una sola vez**: así se suscribe a `partitsSubject` **una** vez. Si se creara en cada ruta, se acumularían suscripciones.

**La lista es reactiva**: el router **no** pinta las tarjetas. Solo pide `filterPartits(...)`; el servicio hace el fetch y hace `partitsSubject.next(datos)`, y el `subscribe` del punto 2 repinta `partitsDiv`. Igual al crear un partido desde el formulario: hace `.next(...)` y la lista se repinta sola.

**Datos asíncronos en una ruta** (`#/profile`): primero se manda al `#app` un div vacío y luego se llena con `.then(...)` cuando llegan los datos.

### `main.js`

```js
import "./style.scss";
import * as bootstrap from "bootstrap";
import { navbar } from "./components/navbar";
import { router } from "./router";

document.addEventListener("DOMContentLoaded", () => {
  // 1. Poner la navbar
  const navbarElement = navbar();
  document.querySelector("#navbar").append(navbarElement);

  // Búsqueda = ruta: el texto del buscador se convierte en #/search/texto
  navbarElement.searchInput$.subscribe({
    next: (texto) => {
      window.location.hash = `#/search/${texto}`;
    },
    error: (err) => console.error("Error en el buscador:", err),
  });

  // 2. Cada vez que cambie el hash, que el router decida qué enseñar
  window.addEventListener("hashchange", () => {
    router(window.location.hash);
  });

  // 3. Al abrir la página, enseñar lo que toque (o la ruta por defecto si no hay hash)
  router(window.location.hash || "#/partits");
});
```

**Navegar desde código** (por ejemplo, después del login): `window.location.hash = "#/partits";` → salta `hashchange` → `router(...)`. Los enlaces del HTML son `<a href="#/partits">`.

## 9. Clases

```js
// a) rápida: copia todos los datos tal cual
class Character {
  constructor(dades) {
    Object.assign(this, dades);
    this.Episodes = this.episode.map(e => new Episode(e));
  }
  render() {
    const div = document.createElement("div");
    div.innerHTML = `<h2>${this.name}</h2>`;
    return div;
  }
}

// b) campo a campo copiando con spread
class PokemonClass {
  constructor(infoPokemon) {
    this.id = infoPokemon.id;
    this.name = { ...infoPokemon.name };
    this.type = [...infoPokemon.type];
  }
}

const lista = data.results.map(c => new Character(c));
```
Métodos `static` para utilidades (`static validar(dni)`).

---

## 10. Web Components

Un archivo por componente, CSS importado con `?inline`, y un `main.js` que **solo registra**:

```js
// main.js
import { App } from './components/app/app.js';
import { Buscador } from './components/buscador/buscador.js';
customElements.define('art-app', App);
customElements.define('art-buscador', Buscador);
```

Componente con `connectedCallback` que pinta y emite eventos:
```js
import style from './style.css?inline';
import { debounceTime, fromEvent, map } from 'rxjs';

export class Buscador extends HTMLElement {
  connectedCallback() {
    this.innerHTML = `
      <style>${style}</style>
      <input type="text" id="searchInput" placeholder="Cerca..."/>`;
    const input = this.querySelector('#searchInput');

    fromEvent(input, 'input').pipe(
      map(event => event.target.value),
      debounceTime(500)
    ).subscribe(value => {
      this.dispatchEvent(new CustomEvent('search', { detail: value, bubbles: true, composed: true }));
    });
  }
}
```

Componente que **recibe datos con un setter** y se repinta con un `BehaviorSubject`:
```js
export class CardList extends HTMLElement {
  artWorks$ = new BehaviorSubject([]);
  artWorksSubscription = null;

  connectedCallback() { this.artWorksSubscription = this.artWorks$.subscribe(this.render); }
  set artWorks(value) { this.artWorks$.next(value); }
  disconnectedCallback() { this.artWorksSubscription?.unsubscribe(); }

  render = (artWorks) => {           // arrow para no perder el this
    const cards = artWorks.map(artWork => {
      const artCard = document.createElement('art-card');
      artCard.artWork = artWork;
      return artCard;
    });
    // ...append al shadowRoot / this
  };
}
```

Shadow DOM: `this.attachShadow({ mode: 'open' })` y `this.shadowRoot.innerHTML = ...`.

---

## 11. RxJS (programación reactiva)

- Eventos → `fromEvent(elemento, 'click' | 'input')`.
- Transformar → `.pipe(map(...), debounceTime(500), distinctUntilChanged(), startWith(''))`.
- Peticiones dependientes de un filtro → `switchMap` (cancela la anterior).
- Estado compartido → `BehaviorSubject` (`.next(valor)`, `.subscribe(...)`, `.getValue()`/`.value`).

```js
export const searchArts = (filter$) =>
  filter$.pipe(
    switchMap(filter => from(getArts(`https://api.artic.edu/api/v1/artworks/search?q=${encodeURIComponent(filter)}`))),
    switchMap(arts => getALlDataArtworks(arts)),
  );

// en el componente app:
const search$ = fromEvent(buscador, 'search').pipe(map(e => e.detail), startWith(''));
searchArts(search$).subscribe(artWorks => { cardList.artWorks = artWorks; });
```

---

## 12. Promesas y errores (actividades)

```js
function promisify(value) {
  return new Promise((resolve, reject) => resolve(value));
}

function headsOrTailsPromise(callback, error) {
  return new Promise((resolve, reject) => {   // funció executor
    if (Math.random() > 0.5) { callback(); resolve("Head"); }
    else { error(); reject("Tail"); }
  });
}
```
Errores: `try { ... } catch (e) { console.error(e.name + ': ' + e.message); } finally { ... }` y, en fetch, `if (!response.ok) throw new Error('Failed to fetch ...')`.

---

## 13. Angular (examen Consum, 25-26)

Misma lógica que en vanilla pero con servicio + `BehaviorSubject` + signals:
```ts
@Injectable({ providedIn: 'root' })
export class Consum {
  http: HttpClient = inject(HttpClient);
  products = new BehaviorSubject<Product[]>([]);
  filteredProducts = new BehaviorSubject<Product[]>([]);

  getProducts() {
    this.http.get<{ products: any[] }>('/consum-api/...').pipe(
      map(p => p.products),
      map(p => p.map((P): Product => ({ name: P.productData.name, id: P.id, price: P.priceData.prices[0].value.centAmount })))
    ).subscribe(p => { this.products.next(p); this.filteredProducts.next(p); });
  }

  afegirAlCarret(product: Product) {
    this.carret.next([...this.carret.value, product]);   // inmutable
  }
}
```
En el componente: `inject(...)`, `input<string>('')`, `toSignal(service.filteredProducts, { initialValue: [] })` y `effect(() => ...)`.

---

## 14. Plantilla base para empezar un examen vanilla

```js
/*
  ENUNCIADO (copiar aquí los apartados)
  1. ...
  2. ...
*/
const URL_API = "...";

// 1. Datos
async function getItems(url) {
  const response = await fetch(url);
  const data = await response.json();
  return data;
}

// 2. Lógica (puras)
function filterItems(items, text) {
  return items.filter(i => i.name.toLowerCase().includes(text.toLowerCase()));
}

// 3. Render (devuelven elementos)
function renderItem(item) {
  const div = document.createElement("div");
  div.innerHTML = `<h2>${item.name}</h2>`;
  return div;
}
function renderItems(items) { return items.map(renderItem); }

// 4. Main
document.addEventListener("DOMContentLoaded", async () => {
  const container = document.querySelector("#app");
  const buscador = document.querySelector("#buscador");
  const items = await getItems(URL_API);
  container.append(...renderItems(items));

  buscador.addEventListener("input", () => {
    container.replaceChildren(...renderItems(filterItems(items, buscador.value)));
  });
});
```

---

## 15. Dónde mirar cuando dudes

| Tema | Carpeta |
|---|---|
| Teoría | `libro_dwec/jb/*.ipynb` (ajax, dom, arraysobjetosclases, iteradores, errores, angular...) |
| Ejercicios con tests | `actividades_javascript/src` + `spec/` (soluciones en `src/soluciones`) |
| Exámenes resueltos | `exemples-dwec/examens_javascript/` (avamet 26-27, gasolineres, airbnb, colombia, consum 25-26, shark_attack 24-25...) |
| Repasos | `exemples-dwec/examens_javascript/repasos/` (art-funcional-reactiu-wc, repasos2026, dragonball angular) |
| Supabase + router (modelo a seguir) | `client/probasupabase/partits` (secciones 8 y 17) |
| RxJS | `exemples-dwec/06 - programacio_reactiva/` |
| Web Components | `exemples-dwec/08-WebComponents/` |
| Mis apuntes de clase | `apuntes.txt`, `apunts-1.txt` |

---

## 16. Antes de crear un proyecto nuevo: qué le paso a Claude

Claude **solo pregunta** si le falta el **1** (enunciado) o el **2** (nombre de la tabla). Para todo lo demás usa los valores por defecto de esta sección y **no pregunta**: empieza, programa, prueba y lo apunta todo en `pruebas.md`.

**Dónde se crea**: `client/<nombre-del-proyecto>` (en minúsculas, sacado del enunciado o de lo que yo diga), con `npm create vite@latest` → vanilla, y `npm install` de lo que haga falta.

**Imprescindible**
1. **Enunciado literal** del profesor (requisitos técnicos por apartados y puntuación si la hay).
2. **Nombre exacto de cada tabla** (y sus columnas). La tabla la creo e importo **yo** en Supabase desde el fichero que da el profesor, así que **el nombre lo digo yo** (p.ej. `pelicules`). Claude **no lo deduce** del enunciado ni del CSV (`netflix_titles.csv` ≠ tabla `netflix`): si no se lo he dicho, **pregunta**. Lo demás de Supabase (RLS, `profiles`, buckets, "Confirm email") **no se pregunta**: se usan las respuestas por defecto de abajo, salvo que yo o el enunciado digamos otra cosa.
3. **Proyecto modelo**: por defecto **`client/probasupabase/partits`** (sección 17); no se pregunta. Si le paso otro, lo lee entero antes y copia su estructura, nombres y patrones; si choca con este CLAUDE.md, manda el proyecto modelo.

**Muy útil**
4. Tests del profesor (`spec/`, `__tests__`) → nombres exactos de funciones y ficheros.
5. Tecnología: **no se pregunta**. Por defecto **Vite vanilla + `fetch` a pelo + Bootstrap + SCSS** (`style.scss`, como `partits`) + RxJS. Solo cambia si el enunciado pide otra cosa (Web Components, Angular...).
6. Muestra de datos: no se pregunta. Se saca de la **tabla real** con la primera petición de prueba (sección 18).
7. Librerías: las que nombre el enunciado (Chart.js, Leaflet...), instaladas con `npm install`; no se pregunta.
8. Rutas/pantallas: si el enunciado no las concreta, Claude las decide siguiendo `partits` (`#/lista`, `#/login`, `#/register`, `#/new`, `#/edit/:id`...); no se pregunta.
9. **Modo de trabajo**: siempre **"todo hecho"**; no se pregunta. Solo "guiado" si lo pido yo (sección 0).

### La base de datos la monto yo
- Claude **no genera ficheros `.sql`** (ni de creación, ni de importación, ni de políticas). La tabla, la importación de datos y las políticas RLS las hago yo desde el panel de Supabase.
- Si para que la app funcione hace falta algo en Supabase (una política RLS, un bucket, desactivar "Confirm email"...), Claude me lo **dice en el chat** al final, con el **nombre real** de la tabla, y yo lo hago.
- El nombre de la tabla va en **una sola constante** en `supaservice.js` (`const TABLE = "pelicules";`) y todo el código usa esa constante; nunca escrito a mano en `router.js` ni en los componentes.
- Los nombres de columna se sacan de la **tabla real** (la petición de prueba de la sección 18), no del enunciado.

### Respuestas por defecto de Supabase (no preguntar)
Salen del libro del profesor (`libro_dwec/jb/supabase.ipynb`). Claude **no me pregunta esto**; da por hecho:
- **Mismo proyecto de Supabase de clase**: uso siempre el mismo proyecto (el de `partits`), con sus usuarios, `profiles` y `avatars` ya montados. Cada ejercicio solo añade **la tabla nueva** que da el profesor y que importo yo.
- **Usuario de prueba ya confirmado**: el que le doy ya existe y puede hacer login (no hay que registrarlo ni confirmar correo). Va en el `.env` **sin** prefijo `VITE_` para que no acabe en el código del navegador:
  ```
  TEST_EMAIL=...
  TEST_PASSWORD=...
  ```
  Claude lo usa en las pruebas (login → token → CRUD) y nunca lo escribe en el código, en `pruebas.md` ni en el chat. **No** registra usuarios nuevos para probar.
- **La tabla nueva viene sin políticas**: al importarla desde el panel, Supabase la crea con RLS activado y **sin ninguna política**, así que todo devuelve `[]`. Lo normal es que en la primera prueba salga esto; Claude lo apunta en "Lo que tienes que hacer tú" con las políticas que faltan para **esa** tabla.
- **RLS activado** en todas las tablas, con políticas **simples y permisivas**: cualquier usuario **autenticado** puede leer y escribir (`select`, `insert`, `update`, `delete` para `authenticated`). Es lo que hace el profesor ("simples y permisivas, con la única condición de que estén autenticados").
- **Leer sin login**: si el enunciado enseña datos sin hacer login (lista, buscador...), hace falta también `select` para `anon`. Claude lo **pone en "Lo que tienes que hacer tú"** de `pruebas.md` y no se para.
- **`profiles` + bucket `avatars`**: creados con el **User Management Starter** de Supabase (ya traen sus FK con `auth.users` y sus políticas). Solo si el enunciado los usa.
- **"Confirm email" activado** (no se pregunta): el registro no deja entrar hasta confirmar el correo. Por eso, después de `register()`, la app enseña un mensaje tipo "Revisa tu correo para confirmar la cuenta" y **no** hace login automático ni guarda token (el `signup` no devuelve `access_token` hasta confirmar). Para probar con token, Claude usa **el usuario de prueba que yo le dé**; si no lo tiene, prueba sin login lo que se pueda y lo apunta en `pruebas.md`.
- Las cabeceras de siempre (`Bearer` con el token o, sin login, la anon key) ya funcionan con estas políticas: el código **no cambia** por las RLS.
- Si una prueba da `200` con `[]` o un PATCH/DELETE devuelve `[]`, es la RLS: se apunta en `pruebas.md` qué política falta, con el nombre real de la tabla.

### Claves
- Van en `.env` (`VITE_SUPABASE_URL`, `VITE_SUPABASE_KEY` = **anon key**), que está en `.gitignore`.
- Si ya están en `.env`, Claude **puede leerlas y usarlas para probar** las peticiones (sección 18). Si no están, me las pide: o las pongo yo, o se las paso y **las escribe él en `.env`** (así terminamos antes).
- Solo viven en `.env`: nunca en el código, ni en commits, ni repetidas en las respuestas del chat.
- **Nunca** la `service_role` (ni en el front ni en el `.env`).

---

## 17. Proyecto modelo Supabase: `probasupabase/partits`

Ruta: `C:\Users\quiqu\Desktop\2daw\client\probasupabase\partits` (Vite + Bootstrap 6 + SCSS + RxJS, sin tests). Es **el** modelo para cualquier proyecto con Supabase. El router y el `main.js` están en la **sección 8**.

### Estructura

```
index.html                     <div id="navbar"></div> <div id="app"></div>
src/main.js                    navbar + hashchange → router (sección 8)
src/router.js                  switch por hash; pinta en #app con appDivSubject (sección 8)
src/services/supaservice.js    TODO lo de Supabase: REST, Auth, Storage + el BehaviorSubject
src/components/navbar.js       menú + searchInput$
src/components/register.js     registerCard + loginCard
src/components/partit_card.js  tarjeta (devuelve STRING)
src/components/partit_form.js  crear (POST)
src/components/profile_card.js editar perfil (PATCH) + avatar (Storage)
src/style.scss
```
Ficheros en `snake_case`, comentarios numerados `// 1. ...`.

### `services/supaservice.js` — un servicio genérico por tabla

Los exports van **arriba**, las claves salen del `.env`, y el estado vive aquí:
```js
import { from, BehaviorSubject } from "rxjs";
export { getTable, register, login, patchTable, downloadFile, uploadFile, insertTable,
         getTableObservable, filterPartitsObservable, partitsSubject, filterPartits }

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;
const partitsSubject = new BehaviorSubject([]);   // estado: la lista actual de partidos
```

Reglas comunes a **todas** las funciones:
- Cabeceras: `apikey: SUPABASE_KEY` + `` Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}` `` (sin login usa la anon key).
- Siempre: `` if (!response.ok) throw new Error(`Error Supabase ${response.status}: ${await response.text()}`); ``
- El `body` **llega ya en JSON** (el `JSON.stringify(...)` se hace en el componente).
- En POST/PATCH, `Prefer: "return=representation"` → Supabase devuelve las filas creadas/modificadas en un **array** (por eso luego `nou[0]`).

**Leer (GET) con filtros** — los filtros de PostgREST van como parámetros:
```js
async function getTable(table, params = {}) {
  const query = new URLSearchParams({ select: '*', ...params });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.json();
}
// getTable("profiles", { id: `eq.${userId}` })               → igual a
// getTable("partits", { home_team: `ilike.*${texto}*` })     → contiene (sin mayúsculas)
```

**Filtrar y guardar en el estado** (lo que llama el router):
```js
async function filterPartits(table, searchCriteria) {
  const query = searchCriteria ? { home_team: `ilike.*${searchCriteria}*` } : {};
  const partits = await getTable(table, query);
  partitsSubject.next(partits);          // quien esté suscrito (router.js) se repinta
}
```
Versiones observables (alternativa con `from`, convierte la promesa en observable):
```js
function getTableObservable(table, params = {}) {
  return from(getTable(table, params));
}
function filterPartitsObservable(table, searchCriteria) {
  const query = searchCriteria ? { home_team: `ilike.*${searchCriteria}*` } : {};
  return from(getTable(table, query));
}
```

**Crear (POST)**:
```js
async function insertTable(table, data) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
      Prefer: "return=representation",
    },
    body: data
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.json();
}
```

**Modificar (PATCH)** — el id va en la URL como filtro:
```js
async function patchTable(table, id, data) {
  const query = new URLSearchParams({ id: `eq.${id}` });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    method: "PATCH",
    headers: {
      apikey: SUPABASE_KEY,
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
      Prefer: "return=representation",
    },
    body: data
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.json();
}
```

**Auth: registro y login** (son los mismos en todos los proyectos: usan Supabase Auth, no una tabla tuya):
```js
async function register(registerData) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "post",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: registerData
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

async function login(loginData) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "post",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: loginData
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  const loginResponse = await response.json();
  localStorage.setItem("token", loginResponse.access_token);   // el token SIEMPRE a localStorage
  localStorage.setItem("userId", loginResponse.user.id);
  return loginResponse;
}
```

**Storage: subir y bajar ficheros** (bucket `avatars`):
```js
async function uploadFile(bucketName, filePath, file) {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucketName}/${filePath}`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
    },
    body: file                                   // el File tal cual, sin JSON
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.json();
}

async function downloadFile(bucketName, filePath) {
  const response = await fetch(`${SUPABASE_URL}/storage/v1/object/${bucketName}/${filePath}`, {
    headers: {
      apikey: SUPABASE_KEY,
      Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
    },
  });
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
  return response.blob();                        // binario → blob
}
```

### Componentes — el mismo molde siempre

Función que monta un `template` string → `divX.innerHTML = template` → busca sus elementos y engancha listeners → `return divX.firstElementChild`.

**Formulario que llama al servicio dentro del `submit`** (`register.js`, `partit_form.js`):
```js
formulari.addEventListener("submit", async (e) => {
  e.preventDefault();
  try {
    const formData = new FormData(formulari);
    const body = JSON.stringify(Object.fromEntries(formData));   // el JSON se hace AQUÍ
    const nouPartit = await insertTable("partits", body);
    partitsSubject.next([nouPartit[0], ...partitsSubject.getValue()]);   // inmutable: nuevo array
    formulari.reset();
  } catch (error) {
    console.error("Error creando el partido:", error);
  }
});
```
Los `name` de los `<input>` son **los nombres de las columnas** de la tabla, así `Object.fromEntries(formData)` ya es el objeto que espera Supabase.

**Tarjeta → devuelve STRING** (no un elemento), y se usa con `map(...).join("")`:
```js
function partitCard(partit) {
  return `
  <div class="col-3">
    <div class="card shadow-sm h-100">
      <div class="card-body text-center">${partit.home_team} ${partit.home_goals} - ${partit.away_goals} ${partit.away_team}</div>
    </div>
  </div>`;
}
// en router.js: partitsDiv.innerHTML = partits.map(partitCard).join("");
```

**Navbar con el buscador como observable** (se cuelga como propiedad del elemento):
```js
divNav.querySelector("form").addEventListener("submit", (e) => e.preventDefault());   // Enter no recarga

const searchInput = divNav.querySelector("#searchInput");
const searchInput$ = fromEvent(searchInput, "input").pipe(
  debounceTime(300),
  distinctUntilChanged(),
  map((event) => event.target.value)
);
const navElement = divNav.firstElementChild;
navElement.searchInput$ = searchInput$;   // main.js se suscribe y lo convierte en #/search/texto
return navElement;
```

**Formulario de edición con datos y avatar** (`profile_card.js`):
```js
function profileCard(user) {
  user = user || { username: "", full_name: "", avatar_url: "", website: "" };   // si no hay datos, vacío
  // template con value="${user.username ?? ''}" en cada input
  // ...
  // Vista previa: al elegir un archivo, se muestra ya en el <img>
  avatarFile.addEventListener("change", () => {
    const file = avatarFile.files[0];
    if (file) avatarImg.src = URL.createObjectURL(file);
  });

  profileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      // 1. Si hay imagen elegida, subirla primero
      const file = avatarFile.files[0];
      if (file) {
        const fileName = `${Date.now()}_${file.name}`;
        await uploadFile("avatars", fileName, file);
        avatarUrlInput.value = fileName;            // 2. poner el nombre en avatar_url
      }
      // 3. El PATCH de siempre
      const body = JSON.stringify(Object.fromEntries(new FormData(profileForm)));
      const updatedUser = await patchTable("profiles", user.id, body);
    } catch (error) {
      console.error("Error actualizando:", error);
    }
  });

  if (user.avatar_url) {
    getUserAvatar(user.avatar_url).then((avatarSrc) => { avatarImg.src = avatarSrc; });
  }
  return divForm.firstElementChild;
}

// Bajar el avatar: blob → URL; si falla, imagen por defecto
async function getUserAvatar(avatarUrl) {
  try {
    const avatarBlob = await downloadFile("avatars", avatarUrl);
    return URL.createObjectURL(avatarBlob);
  } catch (error) {
    console.error("Error descargando el avatar:", error);
    return "avatarplaceholder.jpg";
  }
}
```

---

## 18. Probar el proyecto antes de darlo por terminado

Claude **no da un proyecto por acabado sin probarlo** contra el Supabase real. En este orden:

1. **`.env`**: se comprueba **en el momento de probar**, no al empezar (yo lo puedo añadir mientras Claude programa). Tiene que tener `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY`. Si falta, se para, lo apunta en `pruebas.md` y me lo pide (sección 16).
2. **Petición real a cada tabla** con la anon key:
   ```bash
   set -a; . ./.env; set +a
   curl -s -w "\nHTTP %{http_code}\n" "$VITE_SUPABASE_URL/rest/v1/pelicules?select=*&limit=2" \
     -H "apikey: $VITE_SUPABASE_KEY" -H "Authorization: Bearer $VITE_SUPABASE_KEY"
   ```
   | Resultado | Qué pasa |
   |---|---|
   | `200` con filas | Bien. Comparar los **nombres de columna** con los que usa el código. |
   | `200` con `[]` | RLS sin política `select` → decírmelo (no es un error de Supabase, es la política). |
   | `404` / `42P01` | El nombre de la tabla está mal. |
   | `400` / `42703` | Una columna o un filtro está mal (mirar el mensaje). |
   | `401` | Clave mal o token caducado. |
3. **Probar los filtros que usa la app** (los mismos `eq.`, `ilike.*...*`, `order`, `limit/offset`) con curl, uno por apartado.
4. **Si hay login/CRUD**: con un usuario de prueba que yo le dé, login → token → probar POST, PATCH y DELETE con ese token, y **borrar lo que haya creado**.
5. **Arrancar la app**: `npm install` y `npm run dev` en el **mismo sistema** donde se ejecuta (los `node_modules` de Windows no valen en Linux y al revés). Después de tocar el `.env`, **reiniciar Vite** (solo lo lee al arrancar).
6. **Navegador**: antes, `localStorage.clear()` (los proyectos en `localhost:5173` comparten `localStorage`, y un token de otro proyecto da `401`). Entrar en cada ruta del router: consola sin errores y peticiones en verde en la pestaña Network.
7. **No** hacer `npm run build` ni dejar `dist/` si no lo pido (se compila con el `.env` de ese momento y luego engaña).
8. **Al terminar**, todo se apunta en **`pruebas.md`**, en la raíz del proyecto (junto a `package.json`), y en el chat solo un resumen corto.

### `pruebas.md`

Se crea la primera vez que se prueba y se **actualiza** cada vez que se vuelve a probar (lo nuevo arriba, con fecha). Siempre con estas partes:

```markdown
# Pruebas — <nombre del proyecto>

## 2026-12-08 13:00
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| GET pelicules | curl `?select=*&limit=2` | ✅ 200, 2 filas |
| Filtro actor | curl `cast=ilike.*Tom Hanks*` | ❌ 400: column "cast" does not exist |

### Problemas detectados
- Qué falla, dónde (fichero y función) y por qué.

### Arreglado
- Qué se ha cambiado para solucionarlo.

### Lo que tienes que hacer tú
- Cosas en Supabase (política RLS, bucket, "Confirm email"...), claves que faltan, usuario de prueba...
```
Nunca se escriben las claves en `pruebas.md`.
