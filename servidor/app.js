// app.js — arma el servidor (Express + Socket.IO) sin arrancarlo.
// Separarlo de index.js permite levantarlo en los tests en un puerto libre.
//
// Reparto de tareas (igual que motor.js / main.js en el navegador):
//   - salas.js  DECIDE: las reglas de las salas y de la carrera.
//   - app.js    CONECTA: traduce mensajes de Socket.IO a llamadas a salas.js,
//               avisa a cada sala y maneja los tiempos (ronda a ronda).
//
// Mensajes (el cliente pide con una función de respuesta, el "ack"):
//   crear-sala {apodo, meta}      -> {ok, codigo, jugadorId, sala}
//   unirse {codigo, apodo}        -> {ok, codigo, jugadorId, sala}
//   reconectar {codigo, jugadorId}-> {ok, codigo, jugadorId, apodo, sala}
//   listo {listo}                 -> {ok}
//   configurar {meta}             -> {ok}      (solo el anfitrión)
//   nueva-carrera                 -> {ok}      (solo el anfitrión, al terminar)
//   salir                         -> {ok}
// El servidor avisa a TODA la sala con:
//   estado  la vista de la sala (cada vez que algo cambia)
//   fin     {podio, semilla, rondas} cuando termina la carrera
// y a un solo cliente con:
//   error   {error, mensaje} (si pidió algo sin función de respuesta, o si lo desplazaron)

import express from "express";
import { createServer } from "node:http";
import { Server } from "socket.io";
import { LIMITES } from "../src/motor.js";
import { crearSalas, TOLERANCIA_DESCONEXION_MS } from "./salas.js";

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

// Los mensajes del juego son chiquitos; todo lo que pase de acá se rechaza.
const TAMANO_MAXIMO_MENSAJE = 10_000;

const fallo = (error, mensaje) => ({ ok: false, error, mensaje });

export function crearServidor({
  origenes = leerOrigenes(),
  salas = crearSalas(),
  msPorRonda = 800, // tiempo entre rondas
  msAntesDeLargar = 1500, // pausa para que los clientes muestren la largada
  intervaloLimpiezaMs = 5000, // cada cuánto se revisa a los desconectados
  toleranciaMs = TOLERANCIA_DESCONEXION_MS,
} = {}) {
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
  const io = new Server(httpServer, {
    cors: { origin: origenes },
    maxHttpBufferSize: TAMANO_MAXIMO_MENSAJE,
  });

  // código de sala -> { espera, intervalo }: los temporizadores de cada carrera.
  const temporizadores = new Map();
  // "CODIGO:jugadorId" -> id del socket que lo representa AHORA. Sirve para no
  // marcar como desconectado a alguien que ya se reconectó desde otra pestaña.
  const socketsActivos = new Map();
  const clave = (codigo, jugadorId) => `${codigo}:${jugadorId}`;

  // ---------- Avisos a la sala ----------

  function emitirEstado(codigo) {
    const vista = salas.obtener(codigo);
    if (vista) io.to(vista.codigo).emit("estado", vista);
  }

  // ---------- La carrera, ronda a ronda ----------

  function detenerRonda(codigo) {
    const t = temporizadores.get(codigo);
    if (!t) return;
    clearTimeout(t.espera);
    clearInterval(t.intervalo);
    temporizadores.delete(codigo);
  }

  function jugarUnaRonda(codigo) {
    const r = salas.avanzarRonda({ codigo });
    if (!r.ok) {
      detenerRonda(codigo); // la sala ya no existe o ya terminó
      return;
    }
    io.to(codigo).emit("estado", r.sala);
    if (r.terminada) {
      detenerRonda(codigo);
      io.to(codigo).emit("fin", {
        podio: r.sala.podio,
        semilla: r.sala.semilla, // recién ahora se revela
        rondas: r.sala.carrera.ronda,
      });
    }
  }

  function iniciarCarrera(codigo) {
    const r = salas.arrancar({ codigo });
    if (!r.ok) return r;
    emitirEstado(codigo); // estado "corriendo", ronda 0
    const t = {};
    temporizadores.set(codigo, t);
    t.espera = setTimeout(() => {
      t.intervalo = setInterval(() => jugarUnaRonda(codigo), msPorRonda);
    }, msAntesDeLargar);
    return r;
  }

  // ---------- Limpieza de desconectados ----------

  const limpieza = setInterval(() => {
    for (const evento of salas.limpiar({ tolerancia: toleranciaMs })) {
      if (evento.tipo === "jugador-expulsado") {
        emitirEstado(evento.codigo);
      } else if (evento.tipo === "sala-eliminada") {
        detenerRonda(evento.codigo);
      }
    }
  }, intervaloLimpiezaMs);
  limpieza.unref(); // que este reloj no impida cerrar el programa

  // ---------- Conexiones ----------

  io.on("connection", (socket) => {
    // socket.data es de este cliente: acá se anota en qué sala está y quién es.
    // Después de entrar, el cliente NO manda más su id: se usa el guardado,
    // así no puede hacerse pasar por otro jugador.
    socket.data = {};

    function entrar(codigo, jugadorId) {
      socket.data = { codigo, jugadorId };
      socket.join(codigo);
      socketsActivos.set(clave(codigo, jugadorId), socket.id);
    }

    function salirDeLaSala() {
      const { codigo, jugadorId } = socket.data;
      if (!codigo) return;
      socketsActivos.delete(clave(codigo, jugadorId));
      socket.leave(codigo);
      socket.data = {};
    }

    // Registra un mensaje. Todo lo que llega de afuera se trata como no confiable:
    // los datos pueden no ser un objeto, y la función de respuesta puede faltar.
    function mensaje(nombre, manejar) {
      socket.on(nombre, (datos, ack) => {
        if (typeof datos === "function") {
          ack = datos; // el cliente mandó solo la función de respuesta
          datos = {};
        }
        const entrada = datos !== null && typeof datos === "object" ? datos : {};
        let resultado;
        try {
          resultado = manejar(entrada);
        } catch (error) {
          console.error(`Error en "${nombre}":`, error);
          resultado = fallo("error-interno", "Algo salió mal en el servidor.");
        }
        if (typeof ack === "function") ack(resultado);
        else if (!resultado.ok) socket.emit("error", { error: resultado.error, mensaje: resultado.mensaje });
      });
    }

    // Para los mensajes que solo valen estando dentro de una sala.
    const dentroDeSala = (manejar) => (entrada) => {
      if (!socket.data.codigo) return fallo("no-estas-en-sala", "Primero entrá a una sala.");
      return manejar(entrada, socket.data);
    };

    socket.on("ping", (ack) => {
      if (typeof ack === "function") ack({ pong: true, hora: Date.now() });
    });

    mensaje("crear-sala", (e) => {
      if (socket.data.codigo) return fallo("ya-estas-en-sala", "Ya estás en una sala. Salí primero.");
      const r = salas.crearSala({ apodo: e.apodo, meta: e.meta });
      if (!r.ok) return r;
      entrar(r.codigo, r.jugadorId);
      return r;
    });

    mensaje("unirse", (e) => {
      if (socket.data.codigo) return fallo("ya-estas-en-sala", "Ya estás en una sala. Salí primero.");
      const r = salas.unirse({ codigo: e.codigo, apodo: e.apodo });
      if (!r.ok) return r;
      entrar(r.codigo, r.jugadorId);
      emitirEstado(r.codigo);
      return r;
    });

    // Volver con el id secreto después de una caída (o desde otra pestaña).
    mensaje("reconectar", (e) => {
      if (socket.data.codigo) return fallo("ya-estas-en-sala", "Ya estás en una sala. Salí primero.");
      const r = salas.reconectar({ codigo: e.codigo, jugadorId: e.jugadorId });
      if (!r.ok) return r;
      const codigo = r.sala.codigo;

      // Si ese jugador seguía "conectado" desde otra pestaña, la vieja queda desplazada.
      const anteriorId = socketsActivos.get(clave(codigo, e.jugadorId));
      const anterior = anteriorId ? io.sockets.sockets.get(anteriorId) : null;
      if (anterior && anterior.id !== socket.id) {
        anterior.leave(codigo);
        anterior.data = {};
        anterior.emit("error", {
          error: "sesion-reemplazada",
          mensaje: "Entraste a la sala desde otra pestaña.",
        });
      }

      entrar(codigo, e.jugadorId);
      emitirEstado(codigo);
      return { ok: true, codigo, jugadorId: e.jugadorId, apodo: r.apodo, sala: r.sala };
    });

    mensaje(
      "listo",
      dentroDeSala((e, { codigo, jugadorId }) => {
        const r = salas.marcarListo({ codigo, jugadorId, listo: e.listo !== false });
        if (!r.ok) return r;
        emitirEstado(codigo);
        if (r.todosListos) iniciarCarrera(codigo); // arranca sola cuando están todos
        return { ok: true };
      })
    );

    mensaje(
      "configurar",
      dentroDeSala((e, { codigo, jugadorId }) => {
        const r = salas.configurar({ codigo, jugadorId, meta: e.meta });
        if (!r.ok) return r;
        emitirEstado(codigo);
        return { ok: true };
      })
    );

    mensaje(
      "nueva-carrera",
      dentroDeSala((e, { codigo, jugadorId }) => {
        const r = salas.nuevaCarrera({ codigo, jugadorId });
        if (!r.ok) return r;
        emitirEstado(codigo);
        return { ok: true };
      })
    );

    mensaje(
      "salir",
      dentroDeSala((e, { codigo, jugadorId }) => {
        const r = salas.salir({ codigo, jugadorId });
        if (!r.ok) return r;
        salirDeLaSala();
        if (r.salaEliminada) detenerRonda(codigo);
        else emitirEstado(codigo);
        return { ok: true };
      })
    );

    socket.on("disconnect", () => {
      const { codigo, jugadorId } = socket.data;
      if (!codigo) return;
      // Si el jugador ya volvió con otro socket, esta caída no cuenta.
      if (socketsActivos.get(clave(codigo, jugadorId)) !== socket.id) return;
      socketsActivos.delete(clave(codigo, jugadorId));
      if (salas.desconectar({ codigo, jugadorId }).ok) emitirEstado(codigo);
    });
  });

  return {
    app,
    httpServer,
    io,
    salas,
    // Arranca en el puerto pedido (0 = uno libre) y devuelve el puerto real.
    iniciar(puerto = 0) {
      return new Promise((resolver, rechazar) => {
        httpServer.once("error", rechazar);
        httpServer.listen(puerto, () => resolver(httpServer.address().port));
      });
    },
    cerrar() {
      clearInterval(limpieza);
      for (const codigo of [...temporizadores.keys()]) detenerRonda(codigo);
      return new Promise((resolver) => io.close(() => resolver()));
    },
  };
}
