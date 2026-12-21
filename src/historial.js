// historial.js — guarda las carreras terminadas para verlas después.
// No toca el DOM. El almacenamiento se recibe por parámetro (como en sonido.js).
//
// Lo que se guarda es TEXTO (JSON). Al leerlo hay que desconfiar: la persona
// pudo borrar o editar el dato a mano, o puede venir de una versión vieja.
// Por eso listar() valida cada registro y descarta los que no sirven.

import { almacenSeguro } from "./almacen.js";
import { LIMITES } from "./motor.js";

const CLAVE = "carrera.historial";
export const LIMITE_HISTORIAL = 50;

// Convierte una carrera terminada en un registro chico y fácil de guardar.
// Con semilla + meta + nombres alcanza para repetir la carrera idéntica.
export function armarRegistro({ carrera, podio, semilla, fecha = new Date() }) {
  return {
    fecha: fecha.toISOString(),
    semilla,
    meta: carrera.meta,
    rondas: carrera.ronda,
    nombres: carrera.jugadores.map((j) => j.nombre),
    podio: podio.map(({ puesto, jugador }) => ({
      puesto,
      nombre: jugador.nombre,
      puntos: jugador.puntos,
      llegada: jugador.llegada,
    })),
  };
}

// Nombres de quienes quedaron en el puesto 1 (puede haber empate, D-002).
export function ganadores(registro) {
  return registro.podio.filter((p) => p.puesto === 1).map((p) => p.nombre);
}

function esRegistroValido(r) {
  return (
    r !== null &&
    typeof r === "object" &&
    typeof r.fecha === "string" &&
    Number.isInteger(r.semilla) &&
    Number.isInteger(r.meta) &&
    Number.isInteger(r.rondas) &&
    Array.isArray(r.nombres) &&
    r.nombres.length >= LIMITES.jugadoresMin &&
    r.nombres.length <= LIMITES.jugadoresMax &&
    r.nombres.every((n) => typeof n === "string") &&
    Array.isArray(r.podio) &&
    r.podio.every(
      (p) =>
        p !== null &&
        typeof p === "object" &&
        Number.isInteger(p.puesto) &&
        typeof p.nombre === "string" &&
        Number.isInteger(p.puntos) &&
        Number.isInteger(p.llegada)
    )
  );
}

export function crearHistorial({ almacen = almacenSeguro(), limite = LIMITE_HISTORIAL } = {}) {
  // Más nuevas primero.
  function listar() {
    try {
      const datos = JSON.parse(almacen.getItem(CLAVE) ?? "[]");
      return Array.isArray(datos) ? datos.filter(esRegistroValido) : [];
    } catch {
      return []; // JSON roto
    }
  }

  return {
    listar,

    // Agrega al principio y se queda con las últimas `limite`.
    agregar(registro) {
      const lista = [registro, ...listar()].slice(0, limite);
      almacen.setItem(CLAVE, JSON.stringify(lista));
      return lista;
    },

    borrar() {
      almacen.setItem(CLAVE, "[]");
    },
  };
}
