# PLAN: PARQUÉ (nombre provisional)

Juego de trading ficticio: ves un gráfico, abres un long o un short con parte de tu saldo, y el mercado avanza rápido para ver si has acertado. Modo solitario y modo 1 vs 1 online en tiempo real.

Este plan se usa junto con `CLAUDE.md` (estilo del profesor). Si chocan, **manda este plan**. Diferencias conocidas:
- "Confirm email" va **desactivado** en este proyecto (ver Riesgos).
- Aquí sí hay tests obligatorios con 100 % de cobertura.
- El proyecto tiene **su propio repositorio de Git**, solo con esta carpeta dentro.

## 1. Requisitos del enunciado
- Backend en Supabase **sin SDK** (fetch y WebSocket a pelo). Frontend en JavaScript vanilla.
- Tablero matricial con números y reglas inventadas. 1 vs 1 **en tiempo real y sin turnos** (confirmado por el profesor).
- El estado del juego va en **un campo JSON**: se guarda un json y se recibe un json (indicación del profesor).
- Menús, rutas, login, registro, página principal (ranking y partidas en espera) y página del juego.
- Tests unitarios con Vitest: 100 % de la lógica del juego y también la comunicación con el servidor. La interfaz no hace falta.
- Código en GitHub sin las claves. CI/CD: no se sube a producción si fallan los tests. Desplegado en Vercel.
- README con las reglas, la base de datos (sobre todo cómo se guardan las partidas), el registro de usuarios y cómo se ha testado.
- Entregar: enlace al repositorio y a Vercel, captura de los tests y captura del coverage.
- El alumno tiene que saber **explicar cualquier parte del código**: código sencillo y comentado como dice `CLAUDE.md`.

## 2. Reglas

### Común
- Cantidades: 10, 25 o 50. Saldo siempre ficticio. Saldo inicial: 100.
- Long = apuestas a que sube. Short = apuestas a que baja.
- Al abrir se descuenta la apuesta y el mercado avanza unos 2 segundos. Acierto: recuperas la apuesta y ganas lo mismo. Fallo: la pierdes.
- Después de cada jugada, ese gráfico se cambia por uno nuevo.

### Solitario
- Se puede jugar sin registrarse, pero entonces no se guarda nada.
- No termina nunca. Se elige uno de los gráficos y se apuesta. Solo se gana o se pierde saldo, no se conquistan casillas.
- **+10 de saldo cada 10 minutos**, también por el tiempo que has estado fuera.
- Se muestra siempre cuánto falta: `Próximo +10 en 7:32`.
- Con login se guardan saldo, aciertos y apuestas.

### 1 vs 1 (solo con login)
- Tablero 4x4. Los dos juegan a la vez durante **60 segundos**. 100 de saldo cada uno, **sin recarga**.
- Cada jugador solo puede tener una posición abierta a la vez.
- Una casilla con una posición abierta está bloqueada para el otro: gana quien llega antes.
- **Casilla libre:** si aciertas, es tuya, con tu apuesta escrita.
- **Casilla tuya:** no puedes jugar en ella.
- **Robar una casilla del rival:** hay que apostar lo mismo o más que su número.
  - Si aciertas: ganas la apuesta, la casilla es tuya y **+10 de saldo**.
  - Si fallas: pierdes la apuesta y **-5 de saldo**. La casilla sigue siendo del rival.
  - Para intentarlo necesitas saldo para la apuesta más 5, así el saldo nunca es negativo.
- Al llegar a 60 s no se abren más posiciones; las abiertas se resuelven.
- **Gana quien tenga más saldo.** Empate a saldo: más casillas. Si también empatan: empate.

## 3. Gráficos
- Función **pura con semilla** (por ejemplo mulberry32): la misma semilla da siempre el mismo gráfico, así los dos navegadores ven lo mismo sin enviar los precios.
- 20 pasos visibles + 9 futuros. Cada paso es +1 o -1. Como 9 es impar, el precio nunca acaba igual.
- Cada gráfico tiene una tendencia oculta, y cada paso la sigue con probabilidad 0,62. Simulado: quien sigue la tendencia visible acierta un 70 %.
- Partida nueva = semillas nuevas al azar. Tras una jugada, la semilla nueva sale de la anterior con `seguentLlavor(llavor)`, para que los dos calculen la misma.

## 4. Base de datos
Las tablas las crea el usuario en el panel de Supabase. No generar `.sql`.

**`partides`**
| Columna | Tipo | Por defecto | Para qué |
|---|---|---|---|
| id | int8 identity | | |
| creada_en | timestamptz | now() | |
| jugador1 | uuid | | quien crea la partida |
| jugador2 | uuid, admite null | null | null = esperando contrincante |
| estat | jsonb | | todo el estado del juego |
| versio | int4 | 0 | evita que una jugada pise a otra |
| acabada | bool | false | |
| guanyador | uuid, admite null | null | null con acabada = empate |

**`jugadors`** (una fila por usuario, se crea al registrarse)
| Columna | Tipo | Por defecto | Para qué |
|---|---|---|---|
| id | uuid, clave primaria | | id del usuario en Supabase Auth |
| nom | text | | nombre en los rankings |
| saldo | int4 | 100 | saldo del solitario |
| encerts | int4 | 0 | aciertos en solitario |
| jugades | int4 | 0 | apuestas en solitario |
| ultima_recarrega | timestamptz | now() | para calcular el +10 |

### Lo que tiene que hacer el usuario en Supabase
1. Crear las dos tablas.
2. Políticas RLS para `authenticated`: select, insert y update en las dos; delete en `partides` (cancelar una partida en espera).
3. Database > Publications > `supabase_realtime`: añadir `partides`.
4. Desactivar "Confirm email".

### El JSON de `estat`
```json
{
  "jugadors": [
    { "id": "uuid", "nom": "Anna", "saldo": 125, "encerts": 3, "jugades": 4 },
    { "id": "uuid", "nom": "Pau", "saldo": 90, "encerts": 2, "jugades": 4 }
  ],
  "tauler": [
    { "amo": 0, "aposta": 25, "llavor": 48213, "posicio": null },
    { "amo": null, "aposta": 0, "llavor": 99120,
      "posicio": { "jugador": 1, "tipus": "short", "quantitat": 10, "resol": 14200 } }
  ]
}
```
- `tauler` tiene 16 casillas. `amo` es 0, 1 o null.
- `resol` son milisegundos **desde el inicio de la partida**, no una hora: así no importa si los relojes de los dos ordenadores no coinciden.

## 5. Cómo funciona una jugada online
`clic → aplicarJugada(estat, jugada) → PATCH del json → Supabase → WebSocket → el rival recibe el json → se repinta`

1. `aplicarJugada` resuelve primero lo vencido, comprueba las reglas y devuelve un estado **nuevo** con la posición abierta.
2. Se guarda con `PATCH partides?id=eq.X&versio=eq.N`, enviando `versio: N+1`.
3. Si devuelve `[]`, el rival se ha adelantado: se lee el estado nuevo y se vuelve a intentar (máximo 3 veces). Si la jugada ya no vale, se avisa al jugador.
4. **El resultado no se guarda en otra escritura.** Sale de la semilla, así que cada navegador lo calcula con `resoldrePosicions(estat, ara)` y a los dos les da igual. Una jugada = una sola escritura.
5. Cada navegador pone su contador a 0 cuando recibe que ha entrado el segundo jugador, y guarda ese momento en localStorage por si se recarga la página.
6. Al terminar, los dos intentan guardar el final con la versión; el segundo recibe `[]` y no hace nada.

**Unirse:** `PATCH partides?id=eq.X&jugador2=is.null`. Si devuelve `[]`, otro ha entrado antes.

**WebSocket sin SDK**
- `wss://<proyecto>.supabase.co/realtime/v1/websocket?apikey=...&vsn=1.0.0`
- Enviar `phx_join` con `postgres_changes` (evento UPDATE, tabla `partides`, filtro `id=eq.X`) y el `access_token` del usuario.
- Heartbeat cada 25-30 segundos. Si se corta, reconectar y volver a leer la partida con fetch.
- Solo se usa **dentro de una partida**. La lista de partidas en espera se pide con fetch cada 4 segundos (`interval` + `switchMap` y desuscripción al salir): si todos escucharan todas las jugadas, se pasaría el límite gratis de 100 mensajes por segundo.

## 6. Páginas
| Ruta | Página | Sin login |
|---|---|---|
| `#/solitari` | juego en solitario (ruta por defecto sin login) | sí |
| `#/login`, `#/register` | acceso; el registro pide también el nombre | sí |
| `#/inici` | crear partida, partidas en espera y resumen del ranking | no |
| `#/partida/:id` | partida 1 vs 1 | no |
| `#/ranking` | los dos rankings | no |

- Sin login, las rutas privadas llevan a `#/login`.
- En espera solo salen partidas de los últimos 10 minutos, para que no se queden partidas abandonadas. Quien la crea puede cancelarla.
- Si Supabase responde 401 (token caducado), borrar el token y llevar a `#/login`.

**Ranking**, dos tablas:
- Solitario: ordenado por aciertos, con apuestas y % de aciertos.
- 1 vs 1: ordenado por partidas ganadas, con perdidas y empates. Se calcula con `reduce` a partir de las `partides` acabadas.

## 7. Estructura
```
index.html
src/main.js                      navbar + hashchange
src/router.js                    decide qué se enseña
src/joc/grafic.js                semilla y gráficos (puro)
src/joc/regles.js                reglas del 1 vs 1 (puro)
src/joc/solitari.js              apuesta y recarga del solitario (puro)
src/joc/ranking.js               los dos rankings (puro)
src/services/supaservice.js      fetch: auth, tablas
src/services/realtime.js         WebSocket
src/components/...               navbar, login, register, grafic, tauler, solitari, inici, partida, ranking
tests/...
README.md   pruebas.md   .env.example
```

Funciones puras principales (reciben el tiempo y el azar por parámetro, nunca usan `Date.now()` ni `Math.random()` por dentro):
```js
generarGrafic(llavor)                  // { visibles, futurs }
seguentLlavor(llavor)
haEncertat(llavor, tipus)
crearEstat(jugador, llavors)
afegirJugador(estat, jugador)
validarJugada(estat, jugada, ara)      // null si vale, o el motivo
aplicarJugada(estat, jugada, ara)      // estado nuevo
resoldrePosicions(estat, ara)          // estado nuevo
getGuanyador(estat)                    // 0, 1 o null (empate)
apostarSolitari(jugador, llavor, tipus, quantitat)
calcularRecarrega(saldo, ultima, ara)  // { saldo, ultima }
tempsFinsRecarrega(ultima, ara)        // para "Próximo +10 en 7:32"
getRankingSolitari(jugadors)
getRanking1v1(partides)
```

## 8. Tests y despliegue
- Vitest + `@vitest/coverage-v8`, con umbral del 100 % en `src/joc` y `src/services`. `fetch` y `WebSocket` simulados.
- Casos que no pueden faltar: dos jugadas sobre la misma casilla, robo acertado (+10), robo fallado (-5), robo con apuesta menor, saldo insuficiente, jugada fuera de tiempo, empate por saldo y por casillas, PATCH que devuelve `[]`, recarga tras varias horas, y que no se modifica el estado recibido.
- **Antes del push:** un hook `pre-push` de Git ejecuta los tests.
- **En Vercel:** el comando de build es `npm run coverage && npm run build`; si fallan los tests, no se publica.
- Claves en `.env` (en `.gitignore`) y en Vercel > Settings > Environment Variables: `VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY` (anon key). Nunca la `service_role`.

## 9. Riesgos
- **Emails:** Supabase solo manda 2 por hora sin SMTP propio. Con "Confirm email" activado la clase no podría registrarse.
- **Plan Free:** 200 conexiones y 100 mensajes por segundo de Realtime.
- **Trampas:** las reglas están en el cliente y la semilla viaja en el json, así que se podría calcular el futuro. El enunciado lo acepta; explicarlo en el README.

## 10. Orden de trabajo
Una fase cada vez. Al acabar cada una: tests en verde, explicar el recorrido y **parar** hasta que el usuario diga que siga.
1. Crear el proyecto, funciones puras de `src/joc` y sus tests.
2. Solitario jugable sin login, con la cuenta atrás del +10.
3. Registro, login y guardar el solitario.
4. Prueba pequeña del WebSocket: dos pestañas, cambiar una fila y ver que llega.
5. 1 vs 1 completo: crear, esperar, unirse, jugar y terminar.
6. Página principal y rankings.
7. GitHub, hook, Vercel y README.
8. Ensayo con varios jugadores a la vez antes de la demo.
