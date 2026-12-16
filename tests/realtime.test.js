// @vitest-environment happy-dom
// Tests de src/services/realtime.js — el WebSocket de Supabase Realtime (plan.md, apartado 5)
// WebSocket va SIMULADO con una clase falsa: el test decide cuándo "se conecta", qué mensajes
// llegan y cuándo se corta. Las lecturas con fetch (supaservice.js) también van simuladas.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getTable, getJugadorsRanking, getPartidesAcabades } from "../src/services/supaservice.js";
import {
  escoltarCanvis, escoltarPartida, escoltarRanking, urlRealtime, missatgeJoin, HEARTBEAT_MS, RECONNEXIO_MS,
} from "../src/services/realtime.js";

vi.mock("../src/services/supaservice.js", () => ({
  getTable: vi.fn(),
  getJugadorsRanking: vi.fn(),
  getPartidesAcabades: vi.fn(),
  TAULA_PARTIDES: "partides",
  TAULA_JUGADORS: "jugadors",
}));

// WebSocket falso: guarda lo que se envía y deja "disparar" open / message / close
class FakeWebSocket {
  static instancies = [];
  constructor(url) {
    this.url = url;
    this.enviats = [];
    this.listeners = {};
    this.tancat = false;
    FakeWebSocket.instancies.push(this);
  }
  addEventListener(tipus, funcio) { this.listeners[tipus] = funcio; }
  send(text) { this.enviats.push(JSON.parse(text)); }
  close() { this.tancat = true; this.listeners.close(); }
  // helpers del test
  disparar(tipus, data) { this.listeners[tipus](data === undefined ? undefined : { data: JSON.stringify(data) }); }
  tallar() { this.listeners.close(); }   // el servidor corta la conexión
  topic() { this.disparar("open"); return this.enviats[0].topic; }
}

// Mensajes que manda Supabase
const respostaJoin = (topic, status) => ({ topic, event: "phx_reply", payload: { status, response: { reason: "x" } } });
const subscrit = (topic, status = "ok") => ({ topic, event: "system", payload: { status, message: status === "ok" ? "Subscribed to PostgreSQL" : "no publication" } });
const canvi = (topic, type, record) => ({ topic, event: "postgres_changes", payload: { data: { type, record } } });
const ultimSocket = () => FakeWebSocket.instancies.at(-1);
const TOPIC_PARTIDA = "realtime:partides:id=eq.7";

beforeEach(() => {
  vi.useFakeTimers();
  FakeWebSocket.instancies = [];
  vi.stubGlobal("WebSocket", FakeWebSocket);
  localStorage.clear();
  vi.clearAllMocks();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("urlRealtime y missatgeJoin", () => {
  it("la URL es la de Supabase pero con wss y la anon key", () => {
    expect(urlRealtime()).toBe("wss://test.supabase.co/realtime/v1/websocket?apikey=anon-key-test&vsn=1.0.0");
  });

  it("el join pide los cambios de la tabla con el filtro y el token", () => {
    const join = missatgeJoin("t", "partides", "UPDATE", "id=eq.7", "tok");
    expect(join).toMatchObject({ topic: "t", event: "phx_join", payload: { access_token: "tok" } });
    expect(join.payload.config.postgres_changes).toEqual([
      { event: "UPDATE", schema: "public", table: "partides", filter: "id=eq.7" },
    ]);
  });

  it("sin filtro, el join no lleva filter (toda la tabla)", () => {
    const join = missatgeJoin("t", "jugadors", "*", undefined, "tok");
    expect(join.payload.config.postgres_changes).toEqual([{ event: "*", schema: "public", table: "jugadors" }]);
  });
});

describe("escoltarCanvis", () => {
  it("al conectar envía el join (sin login, con la anon key); topic según tabla y filtro", () => {
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe();
    ultimSocket().disparar("open");
    expect(ultimSocket().enviats[0]).toMatchObject({ topic: TOPIC_PARTIDA, event: "phx_join", ref: "1" });
    expect(ultimSocket().enviats[0].payload.access_token).toBe("anon-key-test");
  });

  it("sin filtro el topic acaba en :tot; con login envía el token del usuario", () => {
    localStorage.setItem("token", "token-anna");
    escoltarCanvis("jugadors", "*").subscribe();
    ultimSocket().disparar("open");
    expect(ultimSocket().enviats[0].topic).toBe("realtime:jugadors:tot");
    expect(ultimSocket().enviats[0].payload.access_token).toBe("token-anna");
  });

  it("envía un heartbeat cada 25 s", () => {
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe();
    ultimSocket().disparar("open");
    vi.advanceTimersByTime(HEARTBEAT_MS * 2);
    const heartbeats = ultimSocket().enviats.filter((m) => m.event === "heartbeat");
    expect(heartbeats).toHaveLength(2);
    expect(heartbeats[0]).toMatchObject({ topic: "phoenix", ref: "2" });
  });

  it("emite SUBSCRIT con \"Subscribed to PostgreSQL\" y cada cambio con su tipo y fila", () => {
    const rebuts = [];
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe((c) => rebuts.push(c));
    const socket = ultimSocket();
    socket.disparar("message", respostaJoin(TOPIC_PARTIDA, "ok"));          // join ok: todavía nada
    socket.disparar("message", { topic: "phoenix", event: "phx_reply", payload: { status: "ok" } });   // heartbeat
    socket.disparar("message", { topic: TOPIC_PARTIDA, event: "presence_state", payload: {} });
    socket.disparar("message", subscrit(TOPIC_PARTIDA));
    socket.disparar("message", canvi(TOPIC_PARTIDA, "UPDATE", { id: 7, versio: 4 }));
    expect(rebuts).toEqual([{ tipus: "SUBSCRIT" }, { tipus: "UPDATE", fila: { id: 7, versio: 4 } }]);
  });

  it("si Supabase rechaza el join, da error y se cierra", () => {
    const error = vi.fn();
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe({ error });
    const socket = ultimSocket();
    socket.disparar("message", respostaJoin(TOPIC_PARTIDA, "error"));
    expect(error.mock.calls[0][0].message).toContain("Error Realtime");
    expect(socket.tancat).toBe(true);
  });

  it("si la suscripción a PostgreSQL falla (system error), da error", () => {
    const error = vi.fn();
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe({ error });
    ultimSocket().disparar("message", subscrit(TOPIC_PARTIDA, "error"));
    expect(error.mock.calls[0][0].message).toBe("Error Realtime: no publication");
  });

  it("si se corta, reconecta a los 2 s y deja de enviar heartbeats por el socket viejo", () => {
    escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe();
    const vell = ultimSocket();
    vell.disparar("open");
    vell.tallar();
    vi.advanceTimersByTime(RECONNEXIO_MS - 1);
    expect(FakeWebSocket.instancies).toHaveLength(1);   // todavía no
    vi.advanceTimersByTime(1);
    expect(FakeWebSocket.instancies).toHaveLength(2);   // ya ha reconectado
    vi.advanceTimersByTime(HEARTBEAT_MS);
    expect(vell.enviats.filter((m) => m.event === "heartbeat")).toHaveLength(0);
  });

  it("unsubscribe() cierra el socket y ya no reconecta", () => {
    const subscripcio = escoltarCanvis("partides", "UPDATE", "id=eq.7").subscribe();
    const socket = ultimSocket();
    socket.disparar("open");
    subscripcio.unsubscribe();
    expect(socket.tancat).toBe(true);
    vi.advanceTimersByTime(RECONNEXIO_MS * 5);
    expect(FakeWebSocket.instancies).toHaveLength(1);
  });
});

describe("escoltarPartida", () => {
  it("escucha los UPDATE de esa partida; al suscribirse lee la partida y luego emite cada cambio", async () => {
    getTable.mockResolvedValue([{ id: 7, versio: 3 }]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    const socket = ultimSocket();
    expect(socket.topic()).toBe(TOPIC_PARTIDA);
    expect(socket.enviats[0].payload.config.postgres_changes[0]).toMatchObject({ event: "UPDATE", filter: "id=eq.7" });
    socket.disparar("message", subscrit(TOPIC_PARTIDA));
    await vi.advanceTimersByTimeAsync(0);
    expect(getTable).toHaveBeenCalledWith("partides", { id: "eq.7" });
    socket.disparar("message", canvi(TOPIC_PARTIDA, "UPDATE", { id: 7, versio: 4 }));
    expect(rebuts).toEqual([{ id: 7, versio: 3 }, { id: 7, versio: 4 }]);
  });

  it("un cambio que llega mientras se lee la partida sale DESPUÉS de la lectura (concatMap)", async () => {
    let resoldre;
    getTable.mockReturnValue(new Promise((r) => (resoldre = r)));
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila.versio));
    const socket = ultimSocket();
    socket.disparar("message", subscrit(TOPIC_PARTIDA));
    socket.disparar("message", canvi(TOPIC_PARTIDA, "UPDATE", { id: 7, versio: 4 }));
    resoldre([{ id: 7, versio: 3 }]);
    await vi.advanceTimersByTimeAsync(0);
    expect(rebuts).toEqual([3, 4]);
  });

  it("si la partida no existe (fetch da []), no emite nada", async () => {
    getTable.mockResolvedValue([]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    ultimSocket().disparar("message", subscrit(TOPIC_PARTIDA));
    await vi.advanceTimersByTimeAsync(0);
    expect(rebuts).toEqual([]);
  });

  it("si el fetch falla, el observable da error", async () => {
    getTable.mockRejectedValue(new Error("Error Supabase 500"));
    const error = vi.fn();
    escoltarPartida(7).subscribe({ error });
    ultimSocket().disparar("message", subscrit(TOPIC_PARTIDA));
    await vi.advanceTimersByTimeAsync(0);
    expect(error).toHaveBeenCalledWith(new Error("Error Supabase 500"));
  });

  it("al reconectar vuelve a leer la partida", async () => {
    getTable.mockResolvedValue([{ id: 7, versio: 9 }]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    ultimSocket().tallar();
    vi.advanceTimersByTime(RECONNEXIO_MS);
    ultimSocket().disparar("message", subscrit(TOPIC_PARTIDA));
    await vi.advanceTimersByTimeAsync(0);
    expect(rebuts).toEqual([{ id: 7, versio: 9 }]);
  });
});

describe("escoltarRanking (ranking en directo)", () => {
  const ANNA = { id: "a", nom: "Anna", encerts: 1, jugades: 2 };
  const PAU = { id: "b", nom: "Pau", encerts: 3, jugades: 4 };
  const partida = (id, guanyador) => ({ id, acabada: true, guanyador, estat: { jugadors: [ANNA, PAU] } });

  // Arranca el ranking: dos sockets (jugadors y partides acabadas), los dos suscritos y leídos
  async function arrencar() {
    getJugadorsRanking.mockResolvedValue([ANNA, PAU]);
    getPartidesAcabades.mockResolvedValue([partida(1, "a")]);
    const rebuts = [];
    const subscripcio = escoltarRanking().subscribe((r) => rebuts.push(r));
    const [sJugadors, sPartides] = FakeWebSocket.instancies;
    const topics = [sJugadors.topic(), sPartides.topic()];
    sJugadors.disparar("message", subscrit(topics[0]));
    sPartides.disparar("message", subscrit(topics[1]));
    await vi.advanceTimersByTimeAsync(0);
    return { rebuts, subscripcio, sJugadors, sPartides, topics };
  }

  it("escucha jugadors (todo) y partides con acabada=eq.true", async () => {
    const { sJugadors, sPartides, topics } = await arrencar();
    expect(topics).toEqual(["realtime:jugadors:tot", "realtime:partides:acabada=eq.true"]);
    expect(sJugadors.enviats[0].payload.config.postgres_changes[0].event).toBe("*");
    expect(sPartides.enviats[0].payload.config.postgres_changes[0]).toMatchObject({ event: "UPDATE", filter: "acabada=eq.true" });
  });

  it("al empezar emite los dos rankings ya ordenados", async () => {
    const { rebuts } = await arrencar();
    expect(rebuts).toHaveLength(1);
    expect(rebuts[0].solitari.map((j) => j.nom)).toEqual(["Pau", "Anna"]);
    expect(rebuts[0].unContraUn.map((j) => [j.nom, j.guanyades])).toEqual([["Anna", 1], ["Pau", 0]]);
  });

  it("una apuesta del solitario (UPDATE en jugadors) cambia el ranking AL MOMENTO, sin volver a pedirlo", async () => {
    const { rebuts, sJugadors, topics } = await arrencar();
    sJugadors.disparar("message", canvi(topics[0], "UPDATE", { ...ANNA, encerts: 5, jugades: 6, saldo: 140 }));
    expect(rebuts.at(-1).solitari.map((j) => [j.nom, j.encerts])).toEqual([["Anna", 5], ["Pau", 3]]);
    expect(getJugadorsRanking).toHaveBeenCalledTimes(1);
  });

  it("un jugador nuevo (INSERT) aparece en el ranking", async () => {
    const { rebuts, sJugadors, topics } = await arrencar();
    sJugadors.disparar("message", canvi(topics[0], "INSERT", { id: "c", nom: "Laia", encerts: 0, jugades: 0 }));
    expect(rebuts.at(-1).solitari).toHaveLength(3);
  });

  it("una partida que acaba (UPDATE acabada=true) suma al ranking 1 vs 1 al momento", async () => {
    const { rebuts, sPartides, topics } = await arrencar();
    sPartides.disparar("message", canvi(topics[1], "UPDATE", partida(2, "b")));
    expect(rebuts.at(-1).unContraUn.map((j) => [j.nom, j.guanyades, j.perdudes])).toEqual([["Anna", 1, 1], ["Pau", 1, 1]]);
    expect(getPartidesAcabades).toHaveBeenCalledTimes(1);
  });

  it("al reconectar se vuelve a leer la lista entera (por si se ha perdido algo)", async () => {
    const { sJugadors } = await arrencar();
    sJugadors.tallar();
    vi.advanceTimersByTime(RECONNEXIO_MS);
    const nou = ultimSocket();
    nou.disparar("message", subscrit(nou.topic()));
    await vi.advanceTimersByTimeAsync(0);
    expect(getJugadorsRanking).toHaveBeenCalledTimes(2);
  });

  it("unsubscribe() cierra los dos sockets", async () => {
    const { subscripcio, sJugadors, sPartides } = await arrencar();
    subscripcio.unsubscribe();
    expect(sJugadors.tancat && sPartides.tancat).toBe(true);
  });
});
