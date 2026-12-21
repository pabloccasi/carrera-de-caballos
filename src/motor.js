// motor.js — las reglas del juego. SIN DOM y SIN Math.random().
// El azar le llega por parámetro (ver azar.js), así se puede testear
// y más adelante reusar en un servidor.

import { entero } from "./azar.js";

export const LIMITES = {
  jugadoresMin: 2,
  jugadoresMax: 8,
  metaMin: 20,
  metaMax: 500,
  metaPorDefecto: 100,
  avanceMin: 1,
  avanceMax: 8,
};

// ¿La meta es un entero dentro de los límites? (la usa también el servidor)
export function metaValida(meta) {
  return Number.isInteger(meta) && meta >= LIMITES.metaMin && meta <= LIMITES.metaMax;
}

// Devuelve { ok, errores } sin tirar excepciones, para poder mostrar los
// mensajes en pantalla.
export function validarConfig({ nombres, meta }) {
  const errores = [];

  if (!Array.isArray(nombres)) {
    errores.push("Faltan los jugadores.");
  } else if (
    nombres.length < LIMITES.jugadoresMin ||
    nombres.length > LIMITES.jugadoresMax
  ) {
    errores.push(
      `Tiene que haber entre ${LIMITES.jugadoresMin} y ${LIMITES.jugadoresMax} jugadores.`
    );
  }

  if (!metaValida(meta)) {
    errores.push(
      `La meta tiene que ser un número entero entre ${LIMITES.metaMin} y ${LIMITES.metaMax}.`
    );
  }

  return { ok: errores.length === 0, errores };
}

// Crea el estado inicial. Un nombre vacío se reemplaza por "Caballo N".
export function crearCarrera({ nombres, meta = LIMITES.metaPorDefecto }) {
  const { ok, errores } = validarConfig({ nombres, meta });
  if (!ok) throw new Error(errores.join(" "));

  return {
    meta,
    ronda: 0,
    terminada: false,
    jugadores: nombres.map((nombre, i) => ({
      id: i,
      nombre: nombre.trim() || `Caballo ${i + 1}`,
      puntos: 0,
      llegada: null, // número de ronda en la que llegó; null = sigue corriendo
    })),
  };
}

// Juega UNA ronda y devuelve un estado NUEVO (no modifica el que recibe).
// Los que ya llegaron a la meta no avanzan más ni gastan números al azar.
export function jugarRonda(carrera, azar) {
  if (carrera.terminada) return carrera;

  const ronda = carrera.ronda + 1;

  const jugadores = carrera.jugadores.map((j) => {
    if (j.llegada !== null) return j;
    const puntos =
      j.puntos + entero(azar, LIMITES.avanceMin, LIMITES.avanceMax);
    return { ...j, puntos, llegada: puntos >= carrera.meta ? ronda : null };
  });

  return {
    ...carrera,
    ronda,
    jugadores,
    terminada: jugadores.every((j) => j.llegada !== null),
  };
}

// Podio de los que ya llegaron (D-001 y D-002 en la nota "06 Decisiones"):
//  1. Primero el que llegó en la ronda más baja.
//  2. En la misma ronda, primero el de más puntos.
//  3. Misma ronda y mismos puntos => EMPATE: comparten el puesto,
//     y el siguiente puesto se saltea (1, 1, 3).
export function calcularPodio(carrera) {
  const llegaron = carrera.jugadores
    .filter((j) => j.llegada !== null)
    .sort((a, b) => a.llegada - b.llegada || b.puntos - a.puntos);

  const podio = [];
  llegaron.forEach((jugador, i) => {
    const anterior = llegaron[i - 1];
    const empata =
      anterior &&
      anterior.llegada === jugador.llegada &&
      anterior.puntos === jugador.puntos;
    const puesto = empata ? podio[i - 1].puesto : i + 1;
    podio.push({ puesto, jugador });
  });
  return podio;
}
