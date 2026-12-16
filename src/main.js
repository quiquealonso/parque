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
                                                    calcularRecarrega, tempsFinsRecarrega, formatarTemps)
       Rankings              → src/joc/ranking.js  (getRankingSolitari, getRanking1v1)
       Tests                 → tests/*.test.js     (npm run coverage → 100 %)
  2. Solitario jugable sin login              → (PENDIENTE: fase 2)
  3. Registro, login y guardar el solitario   → (PENDIENTE: fase 3)
  4. Prueba del WebSocket                     → (PENDIENTE: fase 4)
  5. 1 vs 1 completo                          → (PENDIENTE: fase 5)
  6. Página principal y rankings              → (PENDIENTE: fase 6)
  7. GitHub, hook, Vercel y README            → (PENDIENTE: fase 7)
*/
import "./style.css";

document.addEventListener("DOMContentLoaded", () => {
  // De momento solo hay lógica (fase 1). La interfaz llega en la fase 2.
  document.querySelector("#app").innerHTML = "<h1>Parqué</h1><p>Fase 1: lógica del juego (npm test).</p>";
});
