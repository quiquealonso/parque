// @vitest-environment happy-dom
// Tests de src/services/realtime.js — el WebSocket de Supabase Realtime (plan.md, apartado 5)
// WebSocket va SIMULADO con una clase falsa: el test decide cuándo "se conecta", qué mensajes
// llegan y cuándo se corta. getTable() (el fetch) también va simulado con vi.mock.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { getTable } from "../src/services/supaservice.js";
import {
  escoltarPartida, urlRealtime, missatgeJoin, HEARTBEAT_MS, RECONNEXIO_MS,
} from "../src/services/realtime.js";

vi.mock("../src/services/supaservice.js", () => ({ getTable: vi.fn(), TAULA_PARTIDES: "partides" }));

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
}

const TOPIC = "realtime:partida-7";
const respostaJoin = (status) => ({ topic: TOPIC, event: "phx_reply", payload: { status, response: { reason: "x" } } });
const subscrit = (status) => ({ topic: TOPIC, event: "system", payload: { status, message: status === "ok" ? "Subscribed to PostgreSQL" : "no publication" } });
const canvi = (record) => ({ topic: TOPIC, event: "postgres_changes", payload: { data: { type: "UPDATE", record } } });
const ultimSocket = () => FakeWebSocket.instancies.at(-1);

beforeEach(() => {
  vi.useFakeTimers();
  FakeWebSocket.instancies = [];
  vi.stubGlobal("WebSocket", FakeWebSocket);
  localStorage.clear();
  getTable.mockReset();
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("urlRealtime y missatgeJoin", () => {
  it("la URL es la de Supabase pero con wss y la anon key", () => {
    expect(urlRealtime()).toBe("wss://test.supabase.co/realtime/v1/websocket?apikey=anon-key-test&vsn=1.0.0");
  });

  it("el join pide los UPDATE de esa partida con el token", () => {
    const join = missatgeJoin(7, "tok");
    expect(join.topic).toBe(TOPIC);
    expect(join.event).toBe("phx_join");
    expect(join.payload.access_token).toBe("tok");
    expect(join.payload.config.postgres_changes).toEqual([
      { event: "UPDATE", schema: "public", table: "partides", filter: "id=eq.7" },
    ]);
  });
});

describe("escoltarPartida", () => {
  it("al conectar envía el join (sin login, con la anon key)", () => {
    escoltarPartida(7).subscribe();
    ultimSocket().disparar("open");
    expect(ultimSocket().enviats[0]).toMatchObject({ event: "phx_join", ref: "1" });
    expect(ultimSocket().enviats[0].payload.access_token).toBe("anon-key-test");
  });

  it("con login envía el token del usuario", () => {
    localStorage.setItem("token", "token-anna");
    escoltarPartida(7).subscribe();
    ultimSocket().disparar("open");
    expect(ultimSocket().enviats[0].payload.access_token).toBe("token-anna");
  });

  it("envía un heartbeat cada 25 s", () => {
    escoltarPartida(7).subscribe();
    ultimSocket().disparar("open");
    vi.advanceTimersByTime(HEARTBEAT_MS * 2);
    const heartbeats = ultimSocket().enviats.filter((m) => m.event === "heartbeat");
    expect(heartbeats).toHaveLength(2);
    expect(heartbeats[0]).toMatchObject({ topic: "phoenix", ref: "2" });
  });

  it("join ok solo no basta: lee la partida cuando llega \"Subscribed to PostgreSQL\"", async () => {
    getTable.mockResolvedValue([{ id: 7, versio: 3 }]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    ultimSocket().disparar("open");
    ultimSocket().disparar("message", respostaJoin("ok"));
    await vi.advanceTimersByTimeAsync(0);
    expect(getTable).not.toHaveBeenCalled();
    ultimSocket().disparar("message", subscrit("ok"));
    await vi.advanceTimersByTimeAsync(0);
    expect(getTable).toHaveBeenCalledWith("partides", { id: "eq.7" });
    expect(rebuts).toEqual([{ id: 7, versio: 3 }]);
  });

  it("si la partida no existe (fetch da []), no emite nada", async () => {
    getTable.mockResolvedValue([]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    ultimSocket().disparar("message", subscrit("ok"));
    await vi.advanceTimersByTimeAsync(0);
    expect(rebuts).toEqual([]);
  });

  it("si el fetch falla, el observable da error", async () => {
    getTable.mockRejectedValue(new Error("Error Supabase 500"));
    const error = vi.fn();
    escoltarPartida(7).subscribe({ error });
    ultimSocket().disparar("message", subscrit("ok"));
    await vi.advanceTimersByTimeAsync(0);
    expect(error).toHaveBeenCalledWith(new Error("Error Supabase 500"));
  });

  it("si la suscripción a PostgreSQL falla (system error), el observable da error", () => {
    const error = vi.fn();
    escoltarPartida(7).subscribe({ error });
    ultimSocket().disparar("message", subscrit("error"));
    expect(error.mock.calls[0][0].message).toBe("Error Realtime: no publication");
  });

  it("si Supabase rechaza el join, el observable da error y se cierra", () => {
    const error = vi.fn();
    escoltarPartida(7).subscribe({ error });
    const socket = ultimSocket();
    socket.disparar("message", respostaJoin("error"));
    expect(error.mock.calls[0][0].message).toContain("Error Realtime");
    expect(socket.tancat).toBe(true);
  });

  it("cada UPDATE que llega se emite; lo de otros topics se ignora", () => {
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    const socket = ultimSocket();
    socket.disparar("message", { topic: "phoenix", event: "phx_reply", payload: { status: "ok" } });   // heartbeat
    socket.disparar("message", { topic: TOPIC, event: "presence_state", payload: {} });
    socket.disparar("message", canvi({ id: 7, versio: 4 }));
    socket.disparar("message", canvi({ id: 7, versio: 5 }));
    expect(rebuts).toEqual([{ id: 7, versio: 4 }, { id: 7, versio: 5 }]);
    expect(getTable).not.toHaveBeenCalled();
  });

  it("si se corta, reconecta a los 2 s y deja de enviar heartbeats por el socket viejo", () => {
    escoltarPartida(7).subscribe();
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

  it("al reconectar vuelve a hacer el join y a leer la partida", async () => {
    getTable.mockResolvedValue([{ id: 7, versio: 9 }]);
    const rebuts = [];
    escoltarPartida(7).subscribe((fila) => rebuts.push(fila));
    ultimSocket().tallar();
    vi.advanceTimersByTime(RECONNEXIO_MS);
    const nou = ultimSocket();
    nou.disparar("open");
    expect(nou.enviats[0].event).toBe("phx_join");
    nou.disparar("message", respostaJoin("ok"));
    nou.disparar("message", subscrit("ok"));
    await vi.advanceTimersByTimeAsync(0);
    expect(rebuts).toEqual([{ id: 7, versio: 9 }]);
  });

  it("unsubscribe() cierra el socket y ya no reconecta", () => {
    const subscripcio = escoltarPartida(7).subscribe();
    const socket = ultimSocket();
    socket.disparar("open");
    subscripcio.unsubscribe();
    expect(socket.tancat).toBe(true);
    vi.advanceTimersByTime(RECONNEXIO_MS * 5);
    expect(FakeWebSocket.instancies).toHaveLength(1);
  });
});
