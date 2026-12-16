# Pruebas — Parqué

## 2026-12-16 23:30 — Ranking en directo y límite de login para la demo
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Límite "sign-ups and sign-ins" | Supabase > Authentication > Rate Limits | ✅ 30 → **100** cada 5 min por IP (comprobado tras recargar) |
| Publicación Realtime | SQL Editor | ✅ `jugadors` y `partides` en `supabase_realtime` |
| Tests unitarios | `npm run coverage` | ✅ 137 tests, 100 % (nuevos: escoltarCanvis, escoltarRanking, actualitzarJugador, actualitzarPartida) |
| Ranking en directo contra Supabase | `integracio/ranking.test.js` | ✅ una apuesta del solitario (PATCH jugadors) y una partida que acaba aparecen en el ranking SIN recargar |
| Página #/ranking | navegador | ✅ carga sin errores nuevos |
| Ensayo de carga | `integracio/assaig.test.js` ×5 | ⚠️ 1-5 "massa vegades" por ensayo (~3,5 %); antes 0-1 |
| Latencia de Supabase ahora | 15 GET | mediana 238 ms, p90 343 ms (antes 180 / 210) |
| A/B con el código anterior (commit 88c0b83) | mismo ensayo ×2 | ⚠️ igual (2 y 3 "massa vegades"): la causa es la latencia, no el ranking en directo |
| Ensayo con MAX_INTENTS = 5 | `integracio/assaig.test.js` ×3 | ✅ 1, 0 y 0 "massa vegades" (1 de 240 jugadas, 0,4 %) |

### Problemas detectados
- El ranking no se actualizaba hasta recargar la página.
- Con la latencia actual de Supabase, el máximo de 3 reintentos se queda corto más a menudo (~3,5 % de las jugadas en el ensayo, que juega 3 veces más rápido que una persona).

### Arreglado
- `supaservice.js`: `MAX_INTENTS` de 3 a 5 (decidido contigo; el plan decía 3).
- `realtime.js`: `escoltarCanvis` genérico; `escoltarPartida` y el nuevo `escoltarRanking` se montan encima. El ranking (página y resumen de #/inici) se repinta al momento.

### Lo que tienes que hacer tú
- Después de la demo, si quieres, volver a bajar el límite de login a 30.

## 2026-12-16 22:30 — Despliegue (fase 7) y ensayo con varios jugadores (fase 8)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Build en Vercel | log del despliegue `EUz5dqyfX` | ✅ `npm run coverage` (100 % en todo) se ejecuta ANTES de `vite build`; estado Ready |
| Web publicada | https://parque-three.vercel.app | ✅ solitario carga, consola sin errores, 404 y `#/inici` → `#/login` |
| Variables de entorno en producción | bundle publicado + `/auth/v1/settings` y `/rest/v1/jugadors` | ✅ proyecto correcto, clave de rol `anon` (no service_role), 200 y 200, "Confirm email" desactivado |
| Claves en GitHub | `git grep` en TODO el historial | ✅ ni `.env`, ni JWT, ni el id del proyecto (solo los `...` de ejemplo de CLAUDE.md) |
| Ensayo: 5 partidas a la vez (10 jugadores, 10 WebSocket) | `integracio/assaig.test.js`, 6 ejecuciones | ✅ 480 jugadas intentadas, ~50 % guardadas y el resto rechazadas por reglas; versio y jugades cuadran SIEMPRE; final guardado una sola vez; saldo ≥ 0 |
| Latencia de Supabase durante el ensayo | fetch medido | PATCH mediana 184 ms (p90 210 ms); GET mediana 180 ms |
| Integración completa | `npm run test:integracio` | ✅ 3 ficheros, 8 tests |

### Problemas detectados
- Con 2 jugadores escribiendo sin pausa, a veces se agotan los 3 reintentos ("El rival s'ha avançat massa vegades"). No se pierde nada: la jugada se rechaza con aviso, como dice el plan.
- El primer ensayo era más pesimista que la app: cada jugador reintentaba con su copia vieja de la partida.

### Arreglado
- El ensayo juega como la página real: con la última fila que le llega por el WebSocket (como `rebre()`).
- Resultado a 3 veces la velocidad humana: 1 "massa vegades" de 480 jugadas (0,2 %). Se mantiene el máximo de 3 intentos del plan.

### Lo que tienes que hacer tú
- Ensayo con personas antes de la demo: 3 o 4 parejas con cuentas distintas jugando a la vez en https://parque-three.vercel.app.
- Capturas de `npm test` y `npm run coverage` para la entrega.

## 2026-12-16 22:00 — Fase 7 (GitHub, hook, Vercel y README)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Hook pre-push con tests en verde | `sh .githooks/pre-push` | ✅ exit 0 (122 tests, 100 %) |
| Hook pre-push con un test roto | se rompe un test a propósito y se ejecuta el hook | ✅ exit 1 "Push cancel·lat" (test restaurado) |
| Hook en Linux | `.gitattributes` → `.githooks/* eol=lf` | ✅ el hook se guarda con LF |
| Comando de build de Vercel | `npm run coverage && npm run build` | ✅ build correcto; `dist/` borrado después |
| Push real | `git push` | el hook se ejecuta antes de subir |

### Problemas detectados
- El hook se guardaba con CRLF en Windows y en Linux no funcionaría (`/bin/sh^M`).

### Arreglado
- `.gitattributes` obliga a LF en `.githooks/`.

### Lo que tienes que hacer tú
- Vercel: importar el repositorio y poner las variables `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY` (ver el chat).
- Hacer las capturas de `npm test` y `npm run coverage` para la entrega.

## 2026-12-16 21:30 — Fase 6 (página principal y rankings)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Tests unitarios | `npm run coverage` | ✅ 122 tests, 100 % en src/joc y src/services |
| Ranking solitario con datos reales | `npm run test:integracio` → getJugadorsRanking + getRankingSolitari | ✅ el usuario de prueba sale con su % |
| Ranking 1 vs 1 con una partida acabada real | crear → unirse → final en empate → getPartidesAcabades + getRanking1v1 | ✅ +2 empates (mismo uuid en los dos lados); partida borrada |
| Integración completa (fases 5 y 6) | `npm run test:integracio` | ✅ 7/7 |
| #/inici con resumen y #/ranking | navegador | ✅ cargan sin errores; mensaje si no hay datos; tabla con la fila propia resaltada |
| Navbar con login | navegador | ✅ Inici (1 vs 1), Solitari, Rànquing, Sortir |

### Problemas detectados
- Ninguno.

### Sin probar
- Los rankings con datos en el navegador con un login real (no puedo escribir TEST_PASSWORD). Las mismas peticiones y funciones se han probado con el código real en la integración.

### Lo que tienes que hacer tú
- Entrar con tu usuario y mirar #/ranking: tienes que salir resaltado en la tabla del solitario.

## 2026-12-16 21:00 — Fase 5 (1 vs 1 completo)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Tests unitarios (lógica + servicios simulados) | `npm run coverage` | ✅ 120 tests, 100 % en src/joc y src/services |
| Crear partida y lista de espera | `npm run test:integracio` (código real contra Supabase) | ✅ sale en espera (jugador2 null, últimos 10 min) |
| Unirse + otro intenta entrar después | PATCH `jugador2=is.null` | ✅ versio 1 con 2 jugadores; el segundo intento → [] → "Un altre jugador ha entrat abans" |
| WebSocket en la partida | escoltarPartida + jugada | ✅ lectura inicial (versio 1) y la jugada llega (versio 2) |
| Dos jugadas a la vez en la misma casilla | 2 × guardarAmbVersio con la misma versión | ✅ la 2.ª recibe [], relee → "Casella bloquejada" |
| Jugada con versión vieja en otra casilla | guardarAmbVersio | ✅ relee y se guarda encima (versio 4), sin pisar la del rival |
| Final guardado por los dos | resultatFinal + guardarAmbVersio ×2 | ✅ el 1.º guarda (acabada, guanyador, versio 5); el 2.º relee, ve acabada y no escribe |
| Rutas privadas sin login | navegador `#/inici` | ✅ lleva a `#/login` |
| #/inici y #/partida/:id | navegador (sesión sin token) | ✅ cargan sin errores; partida inexistente → aviso a los 5 s |
| Tablero | navegador, estado de ejemplo | ✅ colores mía/rival, bloqueada y seleccionada |

### Problemas detectados
- Una partida inexistente se quedaba en "Carregant..." para siempre.

### Arreglado
- `partida_page.js`: si en 5 s no llega nada, avisa de que no existe o se ha cancelado.

### Sin probar
- Partida en el navegador con DOS usuarios reales (solo hay un usuario de prueba y no puedo escribir su contraseña). La lógica, el guardado con versión, el WebSocket y el final están probados con el código real contra Supabase.

### Datos creados
- Cada `npm run test:integracio` crea una partida y la borra al acabar.

### Lo que tienes que hacer tú
- Jugar una partida con dos cuentas (dos navegadores o una ventana de incógnito): crear en una, unirse en la otra, jugar 60 s.

## 2026-12-16 20:15 — Fase 4 (prueba del WebSocket)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Tests (lógica + supaservice + realtime con WebSocket simulado) | `npm run coverage` | ✅ 105 tests, 100 % en src/joc y src/services |
| Publicación Realtime | SQL Editor: `pg_publication_tables` | ✅ `partides` está en `supabase_realtime` |
| Crear partida | POST `partides` con el token | ✅ 201 (id 1, versio 0) |
| Dos "pestañas" escuchando | 2 WebSocket con `phx_join` (filtro `id=eq.1`) | ✅ join ok + "Subscribed to PostgreSQL" en los dos |
| Cambiar la fila | PATCH `versio: 1` | ✅ 200 y el UPDATE llega a los DOS sockets (`payload.data.record` con `estat`) |
| Jugada con versión vieja (fase 5) | PATCH `?id=eq.1&versio=eq.0` | ✅ 200 `[]` (no pisa nada) |
| Borrar | DELETE `partides?id=eq.1` | ✅ 200, 1 fila borrada |
| Página #/proves sin login | navegador | ✅ "Cal fer login per provar el WebSocket.", botones desactivados, consola sin errores |

### Problemas detectados
- Supabase responde al join (`phx_reply ok`) ANTES de "Subscribed to PostgreSQL" (`system ok`). Si la partida se lee con el primero, un cambio entre los dos se pierde.

### Arreglado
- `realtime.js`: la partida se lee con fetch al llegar el mensaje `system` con `ok`, no con el `phx_reply`.

### Sin probar
- #/proves en dos pestañas del navegador con login (no puedo escribir TEST_PASSWORD). El mismo protocolo se ha probado con dos WebSocket desde Node.

### Datos creados
- La partida de prueba (id 1): borrada.

### Lo que tienes que hacer tú
- Probar #/proves con login en dos pestañas: Crear partida → copiar el id en la otra → Escoltar en las dos → Canviar fila → Esborrar.

## 2026-12-16 19:45 — Fase 3 (registro, login y guardar el solitario)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Tests (lógica + supaservice con fetch simulado) | `npm run coverage` | ✅ 89 tests, 100 % en src/joc y src/services |
| GET partides / jugadors sin login | curl con la anon key | ✅ 200 `[]` (políticas solo para authenticated) |
| Login del usuario de prueba | POST `/auth/v1/token?grant_type=password` | ✅ 200 con access_token |
| getOrCreateJugador (1.er login) | GET `jugadors?id=eq.<id>` → POST | ✅ 200 `[]` → 201 con saldo 100 |
| guardar() | PATCH `jugadors?id=eq.<id>` con el token | ✅ 200, fila cambiada; luego restaurada |
| Token caducado/malo | GET con Bearer falso | ✅ 401 (la app hace logout y va a #/login) |
| Login con contraseña mala (navegador) | formulario #/login | ✅ 400 invalid_credentials → "Email o contrasenya incorrectes." |
| Navbar sin login | navegador | ✅ Login / Registre visibles, aviso "Sense login no es guarda res." |

### Problemas detectados
- Ninguno.

### Sin probar
- Login con el usuario de prueba **en el navegador**: no puedo leer TEST_PASSWORD para escribirlo. Las mismas peticiones se han probado con un script que lee el `.env`.
- Registro real: no se crean usuarios nuevos para probar (CLAUDE.md, sección 16). Cubierto por los tests con fetch simulado.

### Datos creados
- La fila del usuario de prueba en `jugadors` (saldo 100). Es la que crearía la app en su primer login; se deja.

### Lo que tienes que hacer tú
- Nada para esta fase.

## 2026-12-16 19:20 — Fase 2 (solitario jugable sin login)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| Lógica (incluye aplicarRecarrega nueva) | `npm run coverage` | ✅ 68 tests, 100 % |
| Arranque | `npm run dev` + navegador, `localStorage.clear()` | ✅ navbar + #/solitari por defecto, consola sin errores |
| Apostar | cantidad 50, Long en el gráfico 1 | ✅ saldo baja a 50 al abrir, animación ~2 s, "Fallada: -50", aciertos 0/1, gráfico nuevo |
| Cuenta atrás | mirar el texto cada pocos segundos | ✅ "Pròxim +10 en 9:58" → 9:44 |
| Cambiar de ruta y volver | `#/noexiste` → `#/solitari` | ✅ 404, y al volver se conserva saldo y mensaje |

### Problemas detectados
- Ninguno.

### Sin probar en el navegador
- El +10 real (hay que esperar 10 min). La lógica está cubierta por los tests de calcularRecarrega / aplicarRecarrega.

### Lo que tienes que hacer tú
- Nada todavía. Supabase entra en la fase 3.

## 2026-12-16 18:52 — Fase 1 (funciones puras de src/joc)
### Probado
| Qué | Cómo | Resultado |
|---|---|---|
| grafic.js, regles.js, solitari.js, ranking.js | `npm run coverage` (Vitest + v8) | ✅ 66 tests, 4 ficheros |
| Cobertura de src/joc | umbral 100 % en vitest.config.js | ✅ 100 % statements, branches, functions, lines |
| Seguir la tendencia visible | 5000 gráficos simulados | ✅ ~70 % de aciertos |

### Problemas detectados
- Ninguno.

### Lo que tienes que hacer tú
- Nada todavía. Supabase entra en la fase 3.
