// app.js — arma el servidor (Express + Socket.IO) sin arrancarlo.
// Separarlo de index.js permite levantarlo en los tests en un puerto libre.
//
// IMPORTANTE: este archivo importa ../src/motor.js, el MISMO archivo que usa
// el navegador. Funciona porque motor.js no usa document ni window (D-006).

import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { LIMITES } from "../src/motor.js";

// Páginas desde las que se aceptan conexiones (CORS). Se puede cambiar con la
// variable de entorno ORIGENES_PERMITIDOS, separando con comas.
const ORIGENES_POR_DEFECTO = [
  "http://localhost:8000",
  "http://127.0.0.1:8000",
  "https://pabloccasi.github.io",
];

export function leerOrigenes(entorno = process.env.ORIGENES_PERMITIDOS) {
  if (!entorno) return ORIGENES_POR_DEFECTO;
  return entorno
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
}

export function crearServidor({ origenes = leerOrigenes() } = {}) {
  const app = express();
  app.disable("x-powered-by");

  // Para saber si el servidor está vivo (y si carga bien el motor compartido).
  app.get("/salud", (req, res) => {
    res.json({
      ok: true,
      motor: { jugadoresMin: LIMITES.jugadoresMin, jugadoresMax: LIMITES.jugadoresMax },
    });
  });

  const httpServer = createServer(app);
  const io = new Server(httpServer, { cors: { origin: origenes } });

  io.on("connection", (socket) => {
    // Evento de prueba: el cliente manda "ping" con una función de respuesta
    // (ack) y el servidor contesta "pong". Lo que llega de afuera no es
    // confiable: se chequea que el ack sea realmente una función.
    socket.on("ping", (ack) => {
      if (typeof ack === "function") ack({ pong: true, hora: Date.now() });
    });
  });

  return {
    app,
    httpServer,
    io,
    // Arranca en el puerto pedido (0 = uno libre) y devuelve el puerto real.
    iniciar(puerto = 0) {
      return new Promise((resolver, rechazar) => {
        httpServer.once("error", rechazar);
        httpServer.listen(puerto, () => resolver(httpServer.address().port));
      });
    },
    cerrar() {
      return new Promise((resolver) => io.close(() => resolver()));
    },
  };
}
