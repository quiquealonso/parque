// @vitest-environment happy-dom
// Tests de src/services/supaservice.js — comunicación con Supabase (plan.md, apartado 8)
// happy-dom da localStorage y location como en el navegador. fetch va SIMULADO con vi.fn():
// se comprueba qué petición se haría y qué se hace con la respuesta, sin tocar el Supabase real.
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  getTable, insertTable, patchTable, deleteTable, register, login, logout, getOrCreateJugador, sessioSubject,
  TAULA_JUGADORS,
} from "../src/services/supaservice.js";

const URL = "https://test.supabase.co";   // las claves falsas de vitest.config.js
const KEY = "anon-key-test";

// Respuesta falsa de fetch con el estado y el cuerpo que queramos
function resposta(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
    text: async () => JSON.stringify(body),
  };
}

let fetchMock;
beforeEach(() => {
  localStorage.clear();
  location.hash = "";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

describe("getTable", () => {
  it("sin login usa la anon key y pone los filtros en la URL", async () => {
    fetchMock.mockResolvedValue(resposta(200, [{ id: "a" }]));
    const files = await getTable(TAULA_JUGADORS, { id: "eq.a" });
    expect(files).toEqual([{ id: "a" }]);
    const [url, opcions] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/rest/v1/jugadors?select=*&id=eq.a`);
    expect(opcions.headers).toMatchObject({ apikey: KEY, Authorization: `Bearer ${KEY}` });
  });

  it("con login usa el token", async () => {
    localStorage.setItem("token", "token-anna");
    fetchMock.mockResolvedValue(resposta(200, []));
    await getTable("partides");
    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/rest/v1/partides?select=*`);
    expect(fetchMock.mock.calls[0][1].headers.Authorization).toBe("Bearer token-anna");
  });

  it("si Supabase da error, lanza un Error con el estado y el mensaje", async () => {
    fetchMock.mockResolvedValue(resposta(400, { message: "column does not exist" }));
    await expect(getTable("jugadors", { foo: "eq.1" })).rejects.toThrow("Error Supabase 400");
  });

  it("con 401 (token caducado) borra la sesión y lleva a #/login", async () => {
    localStorage.setItem("token", "caducat");
    localStorage.setItem("userId", "a");
    sessioSubject.next("a");
    fetchMock.mockResolvedValue(resposta(401, { message: "JWT expired" }));
    await expect(getTable("jugadors")).rejects.toThrow("Error Supabase 401");
    expect(localStorage.getItem("token")).toBeNull();
    expect(sessioSubject.getValue()).toBeNull();
    expect(location.hash).toBe("#/login");
  });
});

describe("insertTable y patchTable", () => {
  it("insertTable hace POST con el JSON y pide la fila creada", async () => {
    fetchMock.mockResolvedValue(resposta(201, [{ id: "a", nom: "Anna" }]));
    const body = JSON.stringify({ id: "a", nom: "Anna" });
    const noves = await insertTable("jugadors", body);
    expect(noves[0].nom).toBe("Anna");
    const [url, opcions] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/rest/v1/jugadors`);
    expect(opcions).toMatchObject({ method: "POST", body });
    expect(opcions.headers.Prefer).toBe("return=representation");
  });

  it("insertTable con error lanza", async () => {
    fetchMock.mockResolvedValue(resposta(409, { message: "duplicate key" }));
    await expect(insertTable("jugadors", "{}")).rejects.toThrow("Error Supabase 409");
  });

  it("patchTable hace PATCH con el id en la URL", async () => {
    fetchMock.mockResolvedValue(resposta(200, [{ id: "a", saldo: 120 }]));
    const canviades = await patchTable("jugadors", "a", JSON.stringify({ saldo: 120 }));
    expect(canviades[0].saldo).toBe(120);
    const [url, opcions] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/rest/v1/jugadors?id=eq.a`);
    expect(opcions.method).toBe("PATCH");
  });

  it("patchTable que no cambia nada devuelve [] (RLS o la fila no existe)", async () => {
    fetchMock.mockResolvedValue(resposta(200, []));
    expect(await patchTable("partides", 7, "{}")).toEqual([]);
  });

  it("patchTable con error lanza", async () => {
    fetchMock.mockResolvedValue(resposta(500, "boom"));
    await expect(patchTable("jugadors", "a", "{}")).rejects.toThrow("Error Supabase 500");
  });
});

describe("deleteTable", () => {
  it("hace DELETE con el id en la URL y devuelve lo borrado", async () => {
    fetchMock.mockResolvedValue(resposta(200, [{ id: 7 }]));
    expect(await deleteTable("partides", 7)).toEqual([{ id: 7 }]);
    const [url, opcions] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/rest/v1/partides?id=eq.7`);
    expect(opcions.method).toBe("DELETE");
  });

  it("deleteTable con error lanza", async () => {
    fetchMock.mockResolvedValue(resposta(403, { message: "permission denied" }));
    await expect(deleteTable("partides", 7)).rejects.toThrow("Error Supabase 403");
  });
});

describe("register, login y logout", () => {
  const sessio = { access_token: "tok", user: { id: "uuid-anna", email: "anna@x.com", user_metadata: {} } };

  it("login guarda el token y el id en localStorage", async () => {
    fetchMock.mockResolvedValue(resposta(200, sessio));
    const body = JSON.stringify({ email: "anna@x.com", password: "secret" });
    const res = await login(body);
    expect(res.user.id).toBe("uuid-anna");
    expect(localStorage.getItem("token")).toBe("tok");
    expect(localStorage.getItem("userId")).toBe("uuid-anna");
    const [url, opcions] = fetchMock.mock.calls[0];
    expect(url).toBe(`${URL}/auth/v1/token?grant_type=password`);
    expect(opcions).toMatchObject({ method: "POST", body });
    expect(opcions.headers.apikey).toBe(KEY);
  });

  it("login con contraseña mala lanza y no guarda nada", async () => {
    fetchMock.mockResolvedValue(resposta(400, { error: "invalid_grant" }));
    await expect(login("{}")).rejects.toThrow("Error Supabase 400");
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("register sin confirmar correo: guarda el token directamente", async () => {
    fetchMock.mockResolvedValue(resposta(200, sessio));
    await register(JSON.stringify({ email: "anna@x.com", password: "secret", data: { nom: "Anna" } }));
    expect(fetchMock.mock.calls[0][0]).toBe(`${URL}/auth/v1/signup`);
    expect(localStorage.getItem("token")).toBe("tok");
  });

  it("register con confirmación de correo: no hay token, no guarda nada", async () => {
    fetchMock.mockResolvedValue(resposta(200, { id: "uuid-anna", email: "anna@x.com" }));
    const res = await register("{}");
    expect(res.access_token).toBeUndefined();
    expect(localStorage.getItem("token")).toBeNull();
  });

  it("register de un usuario que ya existe lanza", async () => {
    fetchMock.mockResolvedValue(resposta(422, { msg: "User already registered" }));
    await expect(register("{}")).rejects.toThrow("Error Supabase 422");
  });

  it("logout borra la sesión y avisa a los suscritos", () => {
    localStorage.setItem("token", "tok");
    localStorage.setItem("userId", "uuid-anna");
    sessioSubject.next("uuid-anna");
    logout();
    expect(localStorage.getItem("token")).toBeNull();
    expect(localStorage.getItem("userId")).toBeNull();
    expect(sessioSubject.getValue()).toBeNull();
  });
});

describe("getOrCreateJugador", () => {
  const usuari = { id: "uuid-anna", email: "anna.p@x.com", user_metadata: { nom: "Anna" } };

  it("si ya tiene fila en jugadors, la devuelve sin crear nada", async () => {
    fetchMock.mockResolvedValue(resposta(200, [{ id: "uuid-anna", nom: "Anna", saldo: 80 }]));
    expect(await getOrCreateJugador(usuari)).toMatchObject({ saldo: 80 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("si no tiene fila, la crea con el nombre del registro", async () => {
    fetchMock
      .mockResolvedValueOnce(resposta(200, []))
      .mockResolvedValueOnce(resposta(201, [{ id: "uuid-anna", nom: "Anna", saldo: 100 }]));
    expect(await getOrCreateJugador(usuari)).toMatchObject({ nom: "Anna", saldo: 100 });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({ id: "uuid-anna", nom: "Anna" });
  });

  it("si no hay nombre en el registro, usa lo de antes de la @", async () => {
    fetchMock
      .mockResolvedValueOnce(resposta(200, []))
      .mockResolvedValueOnce(resposta(201, [{ id: "uuid-anna", nom: "anna.p" }]));
    await getOrCreateJugador({ ...usuari, user_metadata: {} });
    expect(JSON.parse(fetchMock.mock.calls[1][1].body).nom).toBe("anna.p");
  });
});
