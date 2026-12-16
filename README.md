# Parqué

**¿Sube o baja? Tienes 2 segundos para saberlo.**

Parqué es un juego de trading ficticio, rápido y sin riesgos. Miras el gráfico, abres un **long** si crees que sube o un **short** si crees que baja, y el mercado avanza delante de ti para decirte si has acertado. Sin dinero real, sin instalar nada: abre el navegador y juega.

👉 **Juega ahora:** https://parque-three.vercel.app

### Lo que lo hace diferente
- ⚔️ **1 vs 1 en tiempo real, sin turnos.** Los dos jugadores apuestan a la vez sobre el mismo tablero durante 60 segundos. El que es más rápido se queda la casilla.
- 🏴 **Roba casillas al rival.** Apuesta más que él y, si aciertas, la casilla es tuya con un bonus de +10.
- 📈 **Solitario infinito.** Juega cuando quieras, incluso sin registrarte. Tu saldo se recarga solo, +10 cada 10 minutos.
- 🏆 **Ranking en directo.** Cada partida que acaba y cada apuesta que aciertas se ven al instante en el ranking de todos los jugadores, sin recargar.
- 🎲 **Gráficos justos.** Los dos jugadores ven exactamente el mismo mercado, generado a partir de una semilla compartida.

### Tecnología
- Frontend: JavaScript vanilla con Vite, Bootstrap 6, SCSS y RxJS.
- Backend: Supabase **sin SDK**. Todo se hace con `fetch` y con `WebSocket` a pelo.
- Tests: Vitest, con el **100 %** de cobertura en la lógica del juego y en la comunicación con el servidor.
- Despliegue continuo en Vercel: si un test falla, no se publica.
- Código: https://github.com/quiquealonso/parque

---

## 1. Cómo se juega

### Común
- Empiezas con **100** de saldo ficticio. Las apuestas pueden ser de **10, 25 o 50**.
- Al abrir una posición se descuenta la apuesta y el mercado avanza unos 2 segundos.
  - Si **aciertas**, recuperas la apuesta y ganas lo mismo.
  - Si **fallas**, la pierdes.
- Después de cada jugada, ese gráfico se cambia por uno nuevo.

### Solitario (`#/solitari`)
- Se puede jugar sin registrarse, pero entonces no se guarda nada.
- No se acaba nunca: eliges uno de los 4 gráficos y apuestas.
- **+10 de saldo cada 10 minutos**, también por el tiempo que has estado fuera. La cuenta atrás siempre está a la vista: `Pròxim +10 en 7:32`.
- Con login se guardan el saldo, los aciertos y las apuestas, y apareces en el ranking.

### 1 vs 1 (`#/partida/:id`, con login)
- Tablero de 4x4. Los dos jugadores juegan a la vez durante **60 segundos**, con 100 de saldo cada uno y **sin recarga**.
- Cada jugador solo puede tener **una posición abierta** a la vez.
- Una casilla con una posición abierta está **bloqueada** para el otro: gana quien llega antes.
- **Casilla libre:** si aciertas, pasa a ser tuya, con tu apuesta escrita.
- **Casilla tuya:** no puedes jugar en ella.
- **Robar una casilla del rival:** tienes que apostar lo mismo o más que su número.
  - Si aciertas, ganas la apuesta, la casilla pasa a ser tuya y ganas **+10**.
  - Si fallas, pierdes la apuesta y **-5** más, y la casilla sigue siendo del rival.
  - Para intentarlo necesitas saldo para la apuesta más 5, así el saldo nunca queda negativo.
- A los 60 s no se pueden abrir más posiciones, y las que están abiertas se resuelven.
- **Gana quien tiene más saldo.** Si empatan a saldo, gana quien tiene más casillas. Si también empatan en casillas, es empate.

### Los gráficos
- Cada gráfico sale de una **semilla** con una función pura (`mulberry32`): la misma semilla da siempre el mismo gráfico. Así los dos navegadores ven lo mismo sin enviarse los precios.
- Hay 20 pasos visibles y 9 futuros, y cada paso es +1 o -1. Como 9 es impar, el precio nunca acaba igual que el último visible.
- Cada gráfico tiene una tendencia oculta y cada paso la sigue con probabilidad 0,62. Quien sigue la tendencia visible acierta alrededor de un **70 %** (lo comprueba un test).
- Después de una jugada, la semilla nueva sale de la anterior con `seguentLlavor(llavor)`, para que los dos jugadores calculen la misma.

---

## 2. Base de datos (Supabase)

### `jugadors`: una fila por usuario
| Columna | Tipo | Por defecto | Para qué |
|---|---|---|---|
| id | uuid, PK → `auth.users` | | el id del usuario en Supabase Auth |
| nom | text | | el nombre de los rankings |
| saldo | int4 | 100 | el saldo del solitario |
| encerts | int4 | 0 | aciertos en el solitario |
| jugades | int4 | 0 | apuestas en el solitario |
| ultima_recarrega | timestamptz | now() | para calcular el +10 |

### `partides`: una fila por partida 1 vs 1
| Columna | Tipo | Por defecto | Para qué |
|---|---|---|---|
| id | int8 identity | | |
| creada_en | timestamptz | now() | la lista de espera solo enseña los últimos 10 min |
| jugador1 | uuid | | quien crea la partida |
| jugador2 | uuid, admite null | null | null = esperando contrincante |
| estat | jsonb | | **todo el estado del juego** |
| versio | int4 | 0 | evita que una jugada pise a otra |
| acabada | bool | false | |
| guanyador | uuid, admite null | null | null con `acabada` = empate |

### Cómo se guarda una partida: un solo campo JSON
Todo el juego va en `estat`: **se guarda un JSON y se recibe un JSON**.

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
- `tauler` tiene 16 casillas. `amo` vale 0, 1 o null.
- `resol` son **milisegundos desde el inicio de la partida**, no una hora. Así da igual que los relojes de los dos ordenadores no coincidan.
- No hay precios en la base de datos: solo semillas.

### Una jugada = una sola escritura
`clic → validarJugada → aplicarJugada (estado nuevo) → PATCH del JSON → Supabase → WebSocket → el rival recibe el JSON → se repinta`

1. `aplicarJugada()` primero resuelve lo que ha vencido, comprueba las reglas y devuelve un estado **nuevo** con la posición abierta.
2. Se guarda con `PATCH partides?id=eq.X&versio=eq.N`, enviando `versio: N+1`.
3. Si devuelve `[]`, el rival se ha adelantado. Se vuelve a leer la fila y se recalcula, como máximo 5 veces (`MAX_INTENTS`, en `guardarAmbVersio`). Si la jugada ya no vale (por ejemplo, "Casella bloquejada"), se avisa al jugador.
4. **El resultado no se guarda en otra escritura.** Sale de la semilla, así que cada navegador lo calcula con `resoldrePosicions(estat, ara)` y a los dos les da lo mismo.
5. Cada navegador pone su reloj a 0 cuando ve que ha entrado el segundo jugador, y guarda ese momento en `localStorage` por si se recarga la página.
6. Al terminar, los dos navegadores intentan guardar el final (`acabada`, `guanyador`) con la versión. El segundo recibe `[]`, vuelve a leer la fila, ve que ya está acabada y no escribe nada.

**Unirse:** `PATCH partides?id=eq.X&jugador2=is.null`. Si devuelve `[]`, es que otro jugador ha entrado antes.

### Tiempo real: WebSocket sin SDK (`src/services/realtime.js`)
- La URL es `wss://<proyecto>.supabase.co/realtime/v1/websocket?apikey=...&vsn=1.0.0`.
- `escoltarCanvis(taula, event, filtre)` es la parte genérica:
  - envía `phx_join` con `postgres_changes` y el `access_token` del usuario;
  - cada 25 s envía un heartbeat;
  - al llegar `system` "Subscribed to PostgreSQL", avisa para leer el estado con `fetch`, así no se pierde ningún cambio entre la lectura y la suscripción;
  - si se corta la conexión, reconecta a los 2 s y vuelve a leer.
- **Partida** (`escoltarPartida`): solo los UPDATE de esa partida (filtro `id=eq.X`).
- **Ranking en directo** (`escoltarRanking`): un WebSocket para `jugadors` (cada apuesta del solitario) y otro para `partides` con `acabada=eq.true` (solo las partidas que acaban, nunca las jugadas). Al suscribirse se leen las dos listas con `fetch`. Después, cada cambio se aplica con una función pura (`actualitzarJugador`, `actualitzarPartida`) dentro de un `scan`, y `combineLatest` recalcula los dos rankings al momento.
- La lista de espera se pide con `fetch` cada 4 s (`interval` + `switchMap`), para no gastar mensajes de Realtime.

### Configuración en Supabase
1. Las dos tablas de arriba.
2. RLS activado, con políticas para `authenticated`: select, insert y update en las dos tablas, y delete en `partides` (para cancelar una partida en espera).
3. Database > Publications > `supabase_realtime`: añadir `partides` y `jugadors`.
4. Authentication: "Confirm email" **desactivado**, para que el registro sea inmediato.

---

## 3. Registro de usuarios
- `#/register` pide **nombre, email y contraseña**. Se llama a `POST /auth/v1/signup` con `{ email, password, data: { nom } }`.
- La respuesta ya trae el `access_token`. Se guarda en `localStorage` y se crea la fila del usuario en `jugadors` (`{ id, nom }`, con saldo 100).
- `#/login` usa `POST /auth/v1/token?grant_type=password`. Si el usuario no tiene fila en `jugadors`, se crea (`getOrCreateJugador`).
- `sessioSubject` (un `BehaviorSubject`) avisa a la navbar y al solitario de cada login y logout.
- Si Supabase responde **401** (token caducado), se borra la sesión y se va a `#/login`.
- Las rutas privadas (`#/inici`, `#/partida/:id`, `#/ranking`) llevan a `#/login` si no hay sesión.

---

## 4. Estructura

```
index.html
src/main.js                    navbar + hashchange → router
src/router.js                  decide qué se enseña según el hash (appDivSubject → #app)
src/joc/grafic.js              semilla y gráficos (puro)
src/joc/regles.js              reglas del 1 vs 1 (puro)
src/joc/solitari.js            apuesta y recarga del solitario (puro)
src/joc/ranking.js             los dos rankings y sus cambios en directo (puro)
src/services/supaservice.js    fetch: Auth, tablas, partidas con versión, rankings
src/services/realtime.js       WebSocket de Supabase Realtime
src/components/                navbar, register (login/registro), grafic, solitari_page,
                               inici_page, partida_page, tauler, ranking
tests/                         tests unitarios (Vitest)
integracio/                    tests contra el Supabase real
.githooks/pre-push             tests antes de cada push
vercel.json                    tests antes de cada despliegue
```

Las funciones de `src/joc` son **puras**: reciben el tiempo (`ara`) y el azar por parámetro, y nunca usan `Date.now()` ni `Math.random()` por dentro. Por eso se pueden probar al 100 %.

---

## 5. Calidad: cómo se ha testado

| Qué | Comando | Qué cubre |
|---|---|---|
| Tests unitarios | `npm test` | 137 tests: toda la lógica del juego y la comunicación con el servidor |
| Coverage | `npm run coverage` | **100 %** de statements, branches, functions y lines en `src/joc` y `src/services`. Si baja del 100 %, el comando falla |
| Integración | `npm run test:integracio` | El código real contra el Supabase real: login, crear partida, unirse, WebSocket, dos jugadas a la vez, final y ranking en directo. Lo que crea, lo borra |
| Ensayo de carga | `npm run test:integracio` (`integracio/assaig.test.js`) | 5 partidas a la vez (10 jugadores con su WebSocket) jugando 3 veces más rápido de lo que dejan las reglas: no se pierde ni se pisa ninguna jugada y el final se guarda una sola vez |

- **Lógica (`src/joc`):** se prueban los gráficos con semilla, el 70 % de aciertos siguiendo la tendencia y todas las reglas. Por ejemplo: dos jugadas en la misma casilla, robo acertado (+10), robo fallado (-5), robo con una apuesta menor, saldo insuficiente, jugada fuera de tiempo, empate por saldo y por casillas, y recarga después de varias horas. Se comprueba también que **nunca se modifica el estado recibido** (los objetos se congelan con `Object.freeze` en los tests).
- **Servidor (`src/services`):**
  - `fetch` va simulado con `vi.fn()` y se comprueba la URL, el método, las cabeceras y el body de cada petición, además de qué se hace con la respuesta: errores, 401, un PATCH que devuelve `[]` y reintentos.
  - `WebSocket` va simulado con una clase falsa (`FakeWebSocket`) y temporizadores falsos: join, heartbeat, mensajes, reconexión, cierre y ranking en directo.
  - `happy-dom` da `localStorage` y `location`.
- Los tests unitarios usan **claves falsas** (`vitest.config.js`) y nunca llaman al Supabase real. Los de integración leen el `.env`.
- La interfaz (`src/components`) no entra en el coverage: se ha probado a mano en el navegador.

### CI/CD: no se publica nada si fallan los tests
- **Antes del push:** el hook `.githooks/pre-push` ejecuta `npm run coverage`. Si falla, el push se cancela. `npm install` lo activa solo (script `prepare` → `git config core.hooksPath .githooks`).
- **En Vercel:** el comando de build es `npm run coverage && npm run build` (`vercel.json`). Si un test falla o el coverage baja del 100 %, el build falla y **no se publica**.

---

## 6. Arrancar el proyecto

```bash
npm install                 # instala y activa el hook pre-push
cp .env.example .env        # y rellenar VITE_SUPABASE_URL y VITE_SUPABASE_KEY (anon key)
npm run dev
```
Para `npm run test:integracio` hacen falta también `TEST_EMAIL` y `TEST_PASSWORD` en el `.env`.

**Claves:** el `.env` está en `.gitignore` y nunca se sube a GitHub. En Vercel van en Settings > Environment Variables (`VITE_SUPABASE_URL` y `VITE_SUPABASE_KEY`). La clave es la **anon key**, que es pública y está protegida por RLS. Nunca se usa la `service_role`.
