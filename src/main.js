/*
  PARQUÉ — juego de trading ficticio (ver plan.md)

  ENUNCIADO → DÓNDE SE HACE
  1. Funciones puras del juego (FASE 1, HECHA)
       Gráficos con semilla  → src/joc/grafic.js   (mulberry32, generarGrafic, seguentLlavor,
                                                    haEncertat, generarLlavors)
       Reglas del 1 vs 1     → src/joc/regles.js   (crearEstat, afegirJugador, validarJugada,
                                                    aplicarJugada, resoldrePosicions,
                                                    comptarCaselles, partidaAcabada, getGuanyador)
       Solitario             → src/joc/solitari.js (validarApostaSolitari, apostarSolitari,
                                                    calcularRecarrega, aplicarRecarrega,
                                                    tempsFinsRecarrega, formatarTemps,
                                                    nouJugadorSolitari, filaAJugador, jugadorAFila)
       Rankings              → src/joc/ranking.js  (getRankingSolitari, getRanking1v1)
       Tests                 → tests/*.test.js     (npm run coverage → 100 %)
  2. Solitario jugable sin login (FASE 2, HECHA)
       Arranque              → src/main.js (navbar + hashchange → router)
       Rutas                 → src/router.js case "#/solitari" → appDivSubject → #app
       Menú                  → src/components/navbar.js (navbar)
       Gráfico SVG           → src/components/grafic.js (graficSvg, graficCard)
       Página del solitario  → src/components/solitari_page.js (solitariPage, apostar,
                                                    jugadorSubject, cuenta atrás con interval)
  3. Registro, login y guardar el solitario (FASE 3, HECHA)
       Supabase (fetch)      → src/services/supaservice.js (getTable, insertTable, patchTable,
                                                    register, login, logout, getOrCreateJugador,
                                                    sessioSubject; 401 → logout + #/login)
       Formularios           → src/components/register.js (loginCard, registerCard)
                               → router.js case "#/login" y "#/register"
       Menú según la sesión  → src/components/navbar.js (sessioSubject → Login/Registre o Sortir)
       Guardar el solitario  → src/components/solitari_page.js (carregarJugador, guardar → PATCH jugadors)
       Tests                 → tests/supaservice.test.js (fetch simulado, happy-dom)
  4. Prueba del WebSocket (FASE 4, HECHA; la página #/proves se quitó en la fase 5)
       WebSocket sin SDK     → src/services/realtime.js (escoltarPartida: phx_join + heartbeat +
                                                    postgres_changes, reconexión y relectura con fetch)
       Borrar filas          → src/services/supaservice.js (deleteTable)
       Tests                 → tests/realtime.test.js (WebSocket simulado)
  5. 1 vs 1 completo (FASE 5, HECHA)
       Crear / esperar / unir → src/components/inici_page.js (iniciPage; lista con interval + switchMap)
                               → services/supaservice.js (crearPartida, getPartidesEnEspera, unirsePartida)
                               → router.js case "#/inici" (privada)
       Jugar                  → src/components/partida_page.js (partidaPage: rebre, pintar, jugar, acabar)
                               → services/realtime.js (escoltarPartida) + supaservice.js (guardarAmbVersio)
                               → joc/regles.js (validarJugada, aplicarJugada, resoldrePosicions,
                                                resultatFinal, passosMostrats)
                               → router.js "#/partida/:id" (privada)
       Tablero y marcador     → src/components/tauler.js (taulerHtml, marcadorHtml)
  6. Página principal y rankings (FASE 6, HECHA)
       Datos                  → services/supaservice.js (getJugadorsRanking, getPartidesAcabades)
       Ordenar / contar       → joc/ranking.js (getRankingSolitari, getRanking1v1 con reduce)
       En directo             → services/realtime.js (escoltarRanking: WebSocket de jugadors y de
                                partides acabadas + llistaEnDirecte con scan) ← joc/ranking.js
                                (actualitzarJugador, actualitzarPartida)
       Tablas                 → src/components/ranking.js (rankingPage, resumRanking, rankingEnDirecte)
                               → router.js case "#/ranking" (privada) e iniciPage() (resumen top 5)
  7. GitHub, hook, Vercel y README (FASE 7)
       Hook pre-push          → .githooks/pre-push (npm run coverage) + scripts/instalar-hook.js (prepare)
       Vercel                 → vercel.json (buildCommand: npm run coverage && npm run build)
       README                 → README.md (reglas, base de datos, registro, tests)
       Desplegado             → https://parque-three.vercel.app
  8. Ensayo con varios jugadores (FASE 8: parte automática hecha)
       Ensayo de carga        → integracio/assaig.test.js (5 partidas a la vez, 10 WebSocket)
*/
// main.js — Fases 2 a 7. Solo arranca: pone la navbar y conecta el hash con el router.
import "./style.scss";
import * as bootstrap from "bootstrap";
import { navbar } from "./components/navbar";
import { router } from "./router";
import { sessioSubject } from "./services/supaservice";

document.addEventListener("DOMContentLoaded", () => {
  // 1. Poner la navbar
  document.querySelector("#navbar").append(navbar());

  // 2. Cada vez que cambie el hash, que el router decida qué enseñar
  window.addEventListener("hashchange", () => {
    router(window.location.hash);
  });

  // 3. Al abrir la página, enseñar lo que toque (sin hash: con login → inicio, sin login → solitario)
  router(window.location.hash || (sessioSubject.getValue() ? "#/inici" : "#/solitari"));
});
