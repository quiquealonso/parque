// supaservice.js — Fases 3 a 6 (plan.md, apartados 4 "Base de datos", 5 "Jugada online" y 6 "Páginas")
// Capa de DATOS: TODO lo de Supabase con fetch va aquí, a pelo (sin SDK). El WebSocket, en realtime.js.
// REST (tablas), Auth (registro, login), el estado de la sesión (sessioSubject) y las partidas 1 vs 1.
import { BehaviorSubject } from "rxjs";
import { crearEstat, afegirJugador } from "../joc/regles.js";

export {
  getTable, insertTable, patchTable, deleteTable, register, login, logout, getOrCreateJugador, sessioSubject,
  crearPartida, getPartidesEnEspera, unirsePartida, guardarAmbVersio,
  getJugadorsRanking, getPartidesAcabades,
  TAULA_JUGADORS, TAULA_PARTIDES, MAX_INTENTS, ESPERA_MAXIMA,
}

const SUPABASE_URL = import.meta.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = import.meta.env.VITE_SUPABASE_KEY;

// Nombres de las tablas: SOLO aquí. El resto del código usa estas constantes.
const TAULA_JUGADORS = "jugadors";
const TAULA_PARTIDES = "partides";

const MAX_INTENTS = 5;               // reintentos si el rival guarda antes (plan.md decía 3; subido a 5 por la latencia de Supabase)
const ESPERA_MAXIMA = 10 * 60000;    // en espera solo salen las partidas de los últimos 10 minutos

// Sesión: el id del usuario con login, o null. Quien se suscribe (navbar, solitario) se entera
// de cada login / logout. Al arrancar, si había token guardado, se sigue con la sesión.
const sessioSubject = new BehaviorSubject(localStorage.getItem("userId"));

// [Fase 3] headers(): las cabeceras de siempre. Con login, el token; sin login, la anon key.
//   → llama a:   localStorage
//   ← se usa en: getTable(), insertTable(), patchTable() (este fichero)
function headers() {
  return {
    apikey: SUPABASE_KEY,
    "Content-Type": "application/json",
    Authorization: `Bearer ${localStorage.getItem("token") || SUPABASE_KEY}`,
  };
}

// [Fase 3] comprovarResposta(): si Supabase dice que no, lanza el error.
//   401 = token caducado o mal → se cierra la sesión y se va a #/login (plan.md, apartado 6).
//   → llama a:   logout() (este fichero)
//   ← se usa en: todas las funciones con fetch (este fichero)
async function comprovarResposta(response) {
  if (response.status === 401) {
    logout();
    location.hash = "#/login";
  }
  if (!response.ok) {
    throw new Error(`Error Supabase ${response.status}: ${await response.text()}`);
  }
}

// [Fase 3] getTable(): GET de una tabla con filtros de PostgREST → array de filas.
//   getTable("jugadors", { id: `eq.${id}` })
//   → llama a:   fetch, headers(), comprovarResposta() (este fichero)
//   ← se usa en: getOrCreateJugador() (este fichero) y solitari_page.js (cargar el saldo)
async function getTable(table, params = {}) {
  const query = new URLSearchParams({ select: "*", ...params });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, { headers: headers() });
  await comprovarResposta(response);
  return response.json();
}

// [Fase 3] insertTable(): POST de una fila. El body llega YA en JSON (stringify en quien llama).
//   Devuelve un array con la fila creada (Prefer: return=representation).
//   → llama a:   fetch, headers(), comprovarResposta() (este fichero)
//   ← se usa en: getOrCreateJugador() (este fichero) y registerCard() (components/register.js)
async function insertTable(table, data) {
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}`, {
    method: "POST",
    headers: { ...headers(), Prefer: "return=representation" },
    body: data,
  });
  await comprovarResposta(response);
  return response.json();
}

// [Fases 3-5] patchTable(): PATCH de la fila con ese id. Devuelve un array con la fila cambiada.
//   "filtres" son condiciones extra (fase 5): si no se cumplen, no cambia nada y devuelve [].
//   patchTable("partides", 7, body, { versio: "eq.3" })   → solo si nadie ha guardado antes
//   → llama a:   fetch, headers(), comprovarResposta() (este fichero)
//   ← se usa en: guardar() (solitari_page.js), unirsePartida() y guardarAmbVersio() (este fichero)
async function patchTable(table, id, data, filtres = {}) {
  const query = new URLSearchParams({ id: `eq.${id}`, ...filtres });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    method: "PATCH",
    headers: { ...headers(), Prefer: "return=representation" },
    body: data,
  });
  await comprovarResposta(response);
  return response.json();
}

// [Fase 4] deleteTable(): DELETE de la fila con ese id. Devuelve un array con la fila borrada.
//   → llama a:   fetch, headers(), comprovarResposta() (este fichero)
//   ← se usa en: cancelar una partida en espera (inici_page.js y partida_page.js)
async function deleteTable(table, id) {
  const query = new URLSearchParams({ id: `eq.${id}` });
  const response = await fetch(`${SUPABASE_URL}/rest/v1/${table}?${query}`, {
    method: "DELETE",
    headers: { ...headers(), Prefer: "return=representation" },
  });
  await comprovarResposta(response);
  return response.json();
}

// [Fase 3] guardarSessio(): el token y el id del usuario SIEMPRE a localStorage.
//   → llama a:   localStorage
//   ← se usa en: register() y login() (este fichero)
function guardarSessio(resposta) {
  localStorage.setItem("token", resposta.access_token);
  localStorage.setItem("userId", resposta.user.id);
}

// [Fase 3] register(): alta en Supabase Auth. registerData = JSON { email, password, data: { nom } }.
//   "Confirm email" está desactivado → la respuesta ya trae access_token y se entra directamente.
//   Si algún día se activa, no trae token: quien llama avisa de que hay que confirmar el correo.
//   → llama a:   fetch, comprovarResposta(), guardarSessio() (este fichero)
//   ← se usa en: registerCard() (components/register.js)
async function register(registerData) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/signup`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: registerData,
  });
  await comprovarResposta(response);
  const registerResponse = await response.json();
  if (registerResponse.access_token) guardarSessio(registerResponse);
  return registerResponse;
}

// [Fase 3] login(): email + contraseña → token. loginData = JSON { email, password }.
//   → llama a:   fetch, comprovarResposta(), guardarSessio() (este fichero)
//   ← se usa en: loginCard() (components/register.js)
async function login(loginData) {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json" },
    body: loginData,
  });
  await comprovarResposta(response);
  const loginResponse = await response.json();
  guardarSessio(loginResponse);
  return loginResponse;
}

// [Fase 3] logout(): borra el token y avisa a los suscritos (sessio = null).
//   → llama a:   localStorage, sessioSubject.next()
//   ← se usa en: el botón "Sortir" (components/navbar.js) y comprovarResposta() con 401
function logout() {
  localStorage.removeItem("token");
  localStorage.removeItem("userId");
  sessioSubject.next(null);
}

// [Fase 3] getOrCreateJugador(): la fila de "jugadors" del usuario; si no existe, la crea.
//   (Un usuario que ya existía en el proyecto de clase no tiene fila todavía.)
//   El nombre sale de los datos del registro o, si no hay, de la parte de antes de la @.
//   → llama a:   getTable(), insertTable() (este fichero)
//   ← se usa en: loginCard() y registerCard() (components/register.js)
async function getOrCreateJugador(usuari) {
  const files = await getTable(TAULA_JUGADORS, { id: `eq.${usuari.id}` });
  if (files.length) return files[0];
  const nom = usuari.user_metadata.nom || usuari.email.split("@")[0];
  const noves = await insertTable(TAULA_JUGADORS, JSON.stringify({ id: usuari.id, nom }));
  return noves[0];
}

// ── Partidas 1 vs 1 (fase 5) ────────────────────────────

// [Fase 5] crearPartida(): POST de una partida nueva con el estado inicial (solo el creador).
//   jugador = { id, nom }; llavors = las 16 semillas (al azar, se generan fuera).
//   → llama a:   crearEstat() (joc/regles.js), insertTable() (este fichero)
//   ← se usa en: el botón "Crear partida" (components/inici_page.js)
async function crearPartida(jugador, llavors) {
  const body = JSON.stringify({ jugador1: jugador.id, estat: crearEstat(jugador, llavors) });
  const noves = await insertTable(TAULA_PARTIDES, body);
  return noves[0];
}

// [Fase 5] getPartidesEnEspera(): partidas sin rival y de los últimos 10 minutos, las nuevas primero.
//   "ara" llega por parámetro (Date.now()) para poder probarlo.
//   → llama a:   getTable() (este fichero)
//   ← se usa en: la lista de espera de #/inici (cada 4 s con interval + switchMap)
function getPartidesEnEspera(ara) {
  return getTable(TAULA_PARTIDES, {
    jugador2: "is.null",
    acabada: "is.false",
    creada_en: `gte.${new Date(ara - ESPERA_MAXIMA).toISOString()}`,
    order: "creada_en.desc",
  });
}

// [Fase 5] unirsePartida(): el segundo jugador entra. PATCH con jugador2=is.null:
//   si otro ha entrado antes, Supabase no cambia nada, devuelve [] y aquí se lanza un Error.
//   → llama a:   afegirJugador() (joc/regles.js), patchTable() (este fichero)
//   ← se usa en: el botón "Unir-se" (components/inici_page.js)
async function unirsePartida(partida, jugador) {
  const body = JSON.stringify({
    jugador2: jugador.id,
    estat: afegirJugador(partida.estat, jugador),
    versio: partida.versio + 1,
  });
  const files = await patchTable(TAULA_PARTIDES, partida.id, body, { jugador2: "is.null" });
  if (!files.length) throw new Error("Un altre jugador ha entrat abans");
  return files[0];
}

// [Fase 5] guardarAmbVersio(): guarda un cambio de la partida SIN pisar el del rival.
//   calcularCanvis(fila) devuelve las columnas a cambiar (o null si no hay nada que guardar)
//   y puede lanzar un Error si la jugada ya no vale.
//   1. PATCH ?id=eq.X&versio=eq.N enviando versio N+1.
//   2. Si devuelve [], el rival ha guardado antes: se lee la fila nueva y se vuelve a calcular.
//   3. Máximo MAX_INTENTS (5) intentos.
//   → llama a:   patchTable(), getTable() (este fichero)
//   ← se usa en: jugar() y acabar() (components/partida_page.js)
async function guardarAmbVersio(partida, calcularCanvis) {
  let actual = partida;
  for (let intent = 0; intent < MAX_INTENTS; intent++) {
    const canvis = calcularCanvis(actual);
    if (!canvis) return actual;
    const body = JSON.stringify({ ...canvis, versio: actual.versio + 1 });
    const files = await patchTable(TAULA_PARTIDES, actual.id, body, { versio: `eq.${actual.versio}` });
    if (files.length) return files[0];
    [actual] = await getTable(TAULA_PARTIDES, { id: `eq.${actual.id}` });   // el rival se ha adelantado
  }
  throw new Error("El rival s'ha avançat massa vegades. Torna-ho a provar.");
}

// ── Rankings (fase 6) ───────────────────────────────────

// [Fase 6] getJugadorsRanking(): todas las filas de "jugadors" con lo que pide el ranking del solitario.
//   → llama a:   getTable() (este fichero)
//   ← se usa en: escoltarRanking() (services/realtime.js): lectura inicial y al reconectar
function getJugadorsRanking() {
  return getTable(TAULA_JUGADORS, { select: "id,nom,encerts,jugades" });
}

// [Fase 6] getPartidesAcabades(): las partidas acabadas (el ranking 1 vs 1 se calcula con reduce).
//   Solo se piden las columnas que hacen falta: guanyador, acabada y estat (los nombres van dentro).
//   → llama a:   getTable() (este fichero)
//   ← se usa en: escoltarRanking() (services/realtime.js): lectura inicial y al reconectar
function getPartidesAcabades() {
  return getTable(TAULA_PARTIDES, { select: "id,guanyador,acabada,estat", acabada: "is.true" });
}
