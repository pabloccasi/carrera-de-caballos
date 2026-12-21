// salas.js — las REGLAS de las salas del multijugador. Sin Socket.IO y sin red.
//
// Igual que motor.js tiene las reglas de la carrera, acá viven las reglas de
// las salas: quién entra, quién es anfitrión, quién está listo, cuándo arranca.
// app.js solo conecta los mensajes de Socket.IO con estas funciones.
//
// Ideas importantes (para estudiar):
//  - Cada jugador tiene un `id` SECRETO: es lo que le permite reconectarse
//    (D-007). Por eso NUNCA sale en las vistas que se mandan a todos; a los
//    demás se los identifica por el apodo, que es único dentro de la sala.
//  - La semilla del azar se oculta mientras la carrera corre: con la semilla
//    se podrían predecir todos los números que faltan.
//  - Las funciones devuelven { ok: true, ... } o { ok: false, error, mensaje },
//    sin tirar excepciones por culpa de datos que vienen de afuera.
//  - Los generadores (código, id, semilla, hora) se reciben por parámetro para
//    poder testear con valores fijos.

import { randomInt, randomUUID } from "node:crypto";
import { mulberry32, semillaAleatoria } from "../src/azar.js";
import {
  LIMITES,
  crearCarrera,
  jugarRonda,
  calcularPodio,
  metaValida,
} from "../src/motor.js";

export const MAX_LARGO_APODO = 16;
export const LARGO_CODIGO = 5;
export const MAX_SALAS = 500;
// Cuánto se espera a alguien desconectado antes de sacarlo de la sala.
export const TOLERANCIA_DESCONEXION_MS = 30_000;

// Sin 0/O ni 1/I/L: se confunden al dictar el código por teléfono.
const ALFABETO = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

export function codigoAleatorio() {
  let codigo = "";
  for (let i = 0; i < LARGO_CODIGO; i++) codigo += ALFABETO[randomInt(ALFABETO.length)];
  return codigo;
}

const fallo = (error, mensaje) => ({ ok: false, error, mensaje });

// ---------- Apodos ----------

// Limpia y valida un apodo: texto, sin espacios de más, de 1 a 16 caracteres,
// sin caracteres invisibles ni de control.
export function normalizarApodo(apodo) {
  if (typeof apodo !== "string") return fallo("apodo-invalido", "El apodo tiene que ser texto.");
  const limpio = apodo.normalize("NFC").replace(/\s+/g, " ").trim();
  // [...texto] cuenta caracteres reales (un emoji cuenta 1, aunque ocupe más bytes).
  const largo = [...limpio].length;
  if (largo < 1 || largo > MAX_LARGO_APODO) {
    return fallo("apodo-invalido", `El apodo tiene que tener entre 1 y ${MAX_LARGO_APODO} caracteres.`);
  }
  if (/\p{C}/u.test(limpio)) {
    return fallo("apodo-invalido", "El apodo no puede tener caracteres invisibles o de control.");
  }
  return { ok: true, apodo: limpio };
}

// Dos apodos son "el mismo" si solo difieren en mayúsculas.
const claveApodo = (apodo) => apodo.toLocaleLowerCase("es");

// ---------- Salas ----------

export function crearSalas({
  generarCodigo = codigoAleatorio,
  generarId = randomUUID,
  generarSemilla = semillaAleatoria,
  ahora = Date.now,
  maxSalas = MAX_SALAS,
} = {}) {
  const salas = new Map(); // código -> sala (estado interno, NUNCA se devuelve tal cual)

  const normalizarCodigo = (codigo) => (typeof codigo === "string" ? codigo.trim().toUpperCase() : "");

  function buscar(codigo) {
    return salas.get(normalizarCodigo(codigo)) ?? null;
  }

  // Lo que se le puede mostrar a CUALQUIERA de la sala. Es una copia nueva:
  // modificarla no toca el estado interno. No lleva ids ni la semilla (hasta el final).
  function vista(sala) {
    const carrera = sala.carrera;
    return {
      codigo: sala.codigo,
      estado: sala.estado,
      meta: sala.meta,
      maxJugadores: LIMITES.jugadoresMax,
      jugadores: sala.jugadores.map((j) => ({
        apodo: j.apodo,
        listo: j.listo,
        conectado: j.conectado,
        anfitrion: j.id === sala.anfitrionId,
      })),
      carrera: carrera
        ? {
            ronda: carrera.ronda,
            meta: carrera.meta,
            terminada: carrera.terminada,
            jugadores: carrera.jugadores.map((j) => ({
              nombre: j.nombre,
              puntos: j.puntos,
              llegada: j.llegada,
            })),
          }
        : null,
      podio: carrera
        ? calcularPodio(carrera).map(({ puesto, jugador }) => ({
            puesto,
            nombre: jugador.nombre,
            puntos: jugador.puntos,
            llegada: jugador.llegada,
          }))
        : [],
      semilla: sala.estado === "terminada" ? sala.semilla : null,
    };
  }

  function nuevoJugador(apodo, conectado = true) {
    return { id: generarId(), apodo, listo: false, conectado, desconectadoEn: null };
  }

  // Si se fue el anfitrión, pasa al primero que siga conectado (o al primero que quede).
  function reasignarAnfitrion(sala) {
    if (sala.jugadores.some((j) => j.id === sala.anfitrionId)) return;
    const siguiente = sala.jugadores.find((j) => j.conectado) ?? sala.jugadores[0];
    sala.anfitrionId = siguiente ? siguiente.id : null;
  }

  function quitarJugador(sala, id) {
    sala.jugadores = sala.jugadores.filter((j) => j.id !== id);
    reasignarAnfitrion(sala);
    if (sala.jugadores.length === 0) salas.delete(sala.codigo);
  }

  function chequear(codigo, jugadorId) {
    const sala = buscar(codigo);
    if (!sala) return { error: fallo("sala-inexistente", "Esa sala no existe.") };
    if (jugadorId === undefined) return { sala };
    const jugador = sala.jugadores.find((j) => j.id === jugadorId);
    if (!jugador) return { error: fallo("jugador-inexistente", "No estás en esa sala.") };
    return { sala, jugador };
  }

  const todosListos = (sala) =>
    sala.jugadores.length >= LIMITES.jugadoresMin && sala.jugadores.every((j) => j.listo);

  return {
    cantidad: () => salas.size,

    // Vista pública de una sala, o null si no existe.
    obtener(codigo) {
      const sala = buscar(codigo);
      return sala ? vista(sala) : null;
    },

    crearSala({ apodo, meta = LIMITES.metaPorDefecto }) {
      if (salas.size >= maxSalas) {
        return fallo("servidor-lleno", "Hay demasiadas salas abiertas. Probá más tarde.");
      }
      const nombre = normalizarApodo(apodo);
      if (!nombre.ok) return nombre;
      if (!metaValida(meta)) {
        return fallo("meta-invalida", `La meta tiene que ser un entero entre ${LIMITES.metaMin} y ${LIMITES.metaMax}.`);
      }

      // Un código que no esté en uso (si el azar repite uno, se prueba de nuevo).
      let codigo = null;
      for (let intento = 0; intento < 50 && codigo === null; intento++) {
        const candidato = generarCodigo();
        if (!salas.has(candidato)) codigo = candidato;
      }
      if (codigo === null) return fallo("servidor-lleno", "No se pudo generar un código. Probá de nuevo.");

      const anfitrion = nuevoJugador(nombre.apodo);
      const sala = {
        codigo,
        estado: "esperando",
        meta,
        anfitrionId: anfitrion.id,
        jugadores: [anfitrion],
        carrera: null,
        azar: null,
        semilla: null,
      };
      salas.set(codigo, sala);
      return { ok: true, codigo, jugadorId: anfitrion.id, apodo: anfitrion.apodo, sala: vista(sala) };
    },

    unirse({ codigo, apodo }) {
      const { sala, error } = chequear(codigo);
      if (error) return error;
      if (sala.estado !== "esperando") return fallo("ya-empezo", "La carrera de esa sala ya empezó.");
      if (sala.jugadores.length >= LIMITES.jugadoresMax) {
        return fallo("sala-llena", `La sala ya tiene ${LIMITES.jugadoresMax} jugadores.`);
      }
      const nombre = normalizarApodo(apodo);
      if (!nombre.ok) return nombre;
      if (sala.jugadores.some((j) => claveApodo(j.apodo) === claveApodo(nombre.apodo))) {
        return fallo("apodo-repetido", "Ya hay alguien con ese apodo en la sala.");
      }

      const jugador = nuevoJugador(nombre.apodo);
      sala.jugadores.push(jugador);
      return { ok: true, codigo: sala.codigo, jugadorId: jugador.id, apodo: jugador.apodo, sala: vista(sala) };
    },

    // El anfitrión cambia la meta (solo mientras se espera). Como cambian las
    // condiciones, todos tienen que volver a marcarse listos.
    configurar({ codigo, jugadorId, meta }) {
      const { sala, error } = chequear(codigo, jugadorId);
      if (error) return error;
      if (sala.anfitrionId !== jugadorId) return fallo("no-es-anfitrion", "Solo el anfitrión puede cambiar la configuración.");
      if (sala.estado !== "esperando") return fallo("estado-incorrecto", "Ya no se puede cambiar la configuración.");
      if (!metaValida(meta)) {
        return fallo("meta-invalida", `La meta tiene que ser un entero entre ${LIMITES.metaMin} y ${LIMITES.metaMax}.`);
      }
      sala.meta = meta;
      sala.jugadores.forEach((j) => {
        j.listo = false;
      });
      return { ok: true, sala: vista(sala) };
    },

    marcarListo({ codigo, jugadorId, listo = true }) {
      const { sala, jugador, error } = chequear(codigo, jugadorId);
      if (error) return error;
      if (sala.estado !== "esperando") return fallo("estado-incorrecto", "La carrera ya empezó.");
      jugador.listo = Boolean(listo);
      return { ok: true, sala: vista(sala), todosListos: todosListos(sala) };
    },

    // Crea la carrera con el motor. La semilla la elige el SERVIDOR.
    arrancar({ codigo }) {
      const { sala, error } = chequear(codigo);
      if (error) return error;
      if (sala.estado !== "esperando") return fallo("estado-incorrecto", "La carrera ya empezó.");
      if (sala.jugadores.length < LIMITES.jugadoresMin) {
        return fallo("faltan-jugadores", `Hacen falta al menos ${LIMITES.jugadoresMin} jugadores.`);
      }
      if (!todosListos(sala)) return fallo("faltan-listos", "Faltan jugadores por marcarse listos.");

      sala.semilla = generarSemilla();
      sala.azar = mulberry32(sala.semilla);
      sala.carrera = crearCarrera({ nombres: sala.jugadores.map((j) => j.apodo), meta: sala.meta });
      sala.estado = "corriendo";
      return { ok: true, sala: vista(sala) };
    },

    // Juega UNA ronda con el azar del servidor.
    // `llegaron`: apodos de quienes cruzaron la meta justo en esta ronda.
    avanzarRonda({ codigo }) {
      const { sala, error } = chequear(codigo);
      if (error) return error;
      if (sala.estado !== "corriendo") return fallo("estado-incorrecto", "La sala no está en carrera.");

      sala.carrera = jugarRonda(sala.carrera, sala.azar);
      const llegaron = sala.carrera.jugadores
        .filter((j) => j.llegada === sala.carrera.ronda)
        .map((j) => j.nombre);
      if (sala.carrera.terminada) {
        sala.estado = "terminada";
        sala.azar = null;
      }
      return { ok: true, sala: vista(sala), llegaron, terminada: sala.carrera.terminada };
    },

    // Revancha: vuelve a la espera con los mismos jugadores.
    nuevaCarrera({ codigo, jugadorId }) {
      const { sala, error } = chequear(codigo, jugadorId);
      if (error) return error;
      if (sala.anfitrionId !== jugadorId) return fallo("no-es-anfitrion", "Solo el anfitrión puede pedir otra carrera.");
      if (sala.estado !== "terminada") return fallo("estado-incorrecto", "La carrera todavía no terminó.");
      sala.estado = "esperando";
      sala.carrera = null;
      sala.azar = null;
      sala.semilla = null;
      sala.jugadores.forEach((j) => {
        j.listo = false;
      });
      return { ok: true, sala: vista(sala) };
    },

    // Se fue a propósito: se lo saca de inmediato. Si no queda nadie, se borra la sala.
    salir({ codigo, jugadorId }) {
      const { sala, error } = chequear(codigo, jugadorId);
      if (error) return error;
      quitarJugador(sala, jugadorId);
      return { ok: true, sala: salas.has(sala.codigo) ? vista(sala) : null, salaEliminada: !salas.has(sala.codigo) };
    },

    // Se le cayó la conexión: se lo marca, pero NO se lo saca todavía (puede volver).
    desconectar({ codigo, jugadorId }) {
      const { sala, jugador, error } = chequear(codigo, jugadorId);
      if (error) return error;
      jugador.conectado = false;
      jugador.desconectadoEn = ahora();
      return { ok: true, sala: vista(sala) };
    },

    // Volvió con su id secreto: recupera su lugar.
    reconectar({ codigo, jugadorId }) {
      const { sala, jugador, error } = chequear(codigo, jugadorId);
      if (error) return error;
      jugador.conectado = true;
      jugador.desconectadoEn = null;
      return { ok: true, apodo: jugador.apodo, sala: vista(sala) };
    },

    // Se llama cada tanto. Devuelve los eventos para avisar a los que quedan.
    //  - Esperando: se saca a quien lleva desconectado más que la tolerancia.
    //  - Corriendo o terminada: nadie se saca (los caballos corren igual, los
    //    números los tira el servidor); solo se borra la sala si TODOS se fueron.
    limpiar({ tolerancia = TOLERANCIA_DESCONEXION_MS } = {}) {
      const eventos = [];
      const ahoraMs = ahora();
      const vencido = (j) => !j.conectado && ahoraMs - j.desconectadoEn >= tolerancia;

      for (const sala of [...salas.values()]) {
        if (sala.estado === "esperando") {
          for (const j of sala.jugadores.filter(vencido)) {
            quitarJugador(sala, j.id);
            eventos.push({ tipo: "jugador-expulsado", codigo: sala.codigo, apodo: j.apodo });
          }
        } else if (sala.jugadores.every(vencido)) {
          salas.delete(sala.codigo);
        }
        if (!salas.has(sala.codigo)) eventos.push({ tipo: "sala-eliminada", codigo: sala.codigo });
      }
      return eventos;
    },
  };
}
