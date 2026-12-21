import { test, expect, beforeAll, afterAll } from "vitest";
import { io as clienteSocket } from "socket.io-client";
import { crearServidor, leerOrigenes } from "../servidor/app.js";
import { LIMITES } from "../src/motor.js";

let servidor;
let url;

beforeAll(async () => {
  servidor = crearServidor({ origenes: ["http://localhost:8000"] });
  const puerto = await servidor.iniciar(0); // puerto libre al azar
  url = `http://127.0.0.1:${puerto}`;
});

afterAll(async () => {
  await servidor.cerrar();
});

// Conecta un cliente y espera a que esté listo. Siempre se cierra al final.
async function conectar() {
  const socket = clienteSocket(url, { transports: ["websocket"], forceNew: true });
  await new Promise((resolver, rechazar) => {
    socket.once("connect", resolver);
    socket.once("connect_error", rechazar);
  });
  return socket;
}

test("/salud responde ok y confirma que el servidor cargó motor.js", async () => {
  const respuesta = await fetch(`${url}/salud`);
  expect(respuesta.status).toBe(200);
  const cuerpo = await respuesta.json();
  expect(cuerpo.ok).toBe(true);
  // Los límites vienen del MISMO motor.js que usa el navegador.
  expect(cuerpo.motor).toEqual({
    jugadoresMin: LIMITES.jugadoresMin,
    jugadoresMax: LIMITES.jugadoresMax,
  });
});

test("el servidor no se presenta como Express (x-powered-by apagado)", async () => {
  const respuesta = await fetch(`${url}/salud`);
  expect(respuesta.headers.get("x-powered-by")).toBeNull();
});

test("un cliente se conecta y ping devuelve pong", async () => {
  const socket = await conectar();
  try {
    const respuesta = await new Promise((resolver) => socket.emit("ping", resolver));
    expect(respuesta.pong).toBe(true);
    expect(Math.abs(respuesta.hora - Date.now())).toBeLessThan(5000);
  } finally {
    socket.close();
  }
});

test("varios clientes se conectan a la vez", async () => {
  const sockets = await Promise.all([conectar(), conectar(), conectar()]);
  try {
    expect(new Set(sockets.map((s) => s.id)).size).toBe(3);
    expect(servidor.io.engine.clientsCount).toBeGreaterThanOrEqual(3);
  } finally {
    sockets.forEach((s) => s.close());
  }
});

test("ping sin función de respuesta no rompe el servidor", async () => {
  const socket = await conectar();
  try {
    socket.emit("ping"); // sin ack
    socket.emit("ping", "no soy una función");
    const respuesta = await new Promise((resolver) => socket.emit("ping", resolver));
    expect(respuesta.pong).toBe(true); // sigue vivo
  } finally {
    socket.close();
  }
});

test("un evento desconocido se ignora sin romper nada", async () => {
  const socket = await conectar();
  try {
    socket.emit("evento-que-no-existe", { a: 1 });
    const respuesta = await new Promise((resolver) => socket.emit("ping", resolver));
    expect(respuesta.pong).toBe(true);
  } finally {
    socket.close();
  }
});

test("leerOrigenes: por defecto incluye local y GitHub Pages; el entorno lo reemplaza", () => {
  const porDefecto = leerOrigenes("");
  expect(porDefecto).toContain("http://localhost:8000");
  expect(porDefecto.some((o) => o.startsWith("https://"))).toBe(true);
  expect(leerOrigenes(" https://a.com , https://b.com ,, ")).toEqual(["https://a.com", "https://b.com"]);
});
