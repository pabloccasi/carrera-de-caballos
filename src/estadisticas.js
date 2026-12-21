// estadisticas.js — calcula números a partir de los registros del historial.
// Es una función PURA: recibe una lista y devuelve un resultado, sin leer
// localStorage ni tocar el DOM. Por eso es fácil de testear.
//
// Reglas:
//  - Un jugador se identifica por su NOMBRE (sin distinguir mayúsculas ni
//    espacios de más): "Ana", "ana" y " ANA " son la misma persona.
//    Los nombres por defecto ("Caballo 1") se mezclan entre carreras; es una
//    limitación mientras no haya usuarios (ver decisión pendiente de registro
//    vs apodo en la nota 06).
//  - Si hay empate en el 1° puesto (D-002), cada uno suma una victoria.
//  - Se espera la lista del historial: la más nueva primero.

import { ganadores } from "./historial.js";

const clave = (nombre) => nombre.trim().toLowerCase();

export function calcularEstadisticas(registros) {
  if (registros.length === 0) {
    return { carreras: 0, promedioRondas: null, masLarga: null, masCorta: null, jugadores: [] };
  }

  const porJugador = new Map(); // clave -> { nombre, victorias, carreras }
  let sumaRondas = 0;
  let masLarga = registros[0];
  let masCorta = registros[0];

  for (const r of registros) {
    sumaRondas += r.rondas;
    // Comparación estricta: ante un empate se queda la más nueva (la primera).
    if (r.rondas > masLarga.rondas) masLarga = r;
    if (r.rondas < masCorta.rondas) masCorta = r;

    const ganaron = new Set(ganadores(r).map(clave));
    const participantes = new Set();
    for (const nombre of r.nombres) {
      const k = clave(nombre);
      if (participantes.has(k)) continue; // mismo nombre dos veces en una carrera: cuenta una
      participantes.add(k);
      // El nombre que se muestra es el de la carrera más nueva.
      const actual = porJugador.get(k) ?? { nombre: nombre.trim(), victorias: 0, carreras: 0 };
      actual.carreras += 1;
      if (ganaron.has(k)) actual.victorias += 1;
      porJugador.set(k, actual);
    }
  }

  const jugadores = [...porJugador.values()]
    .map((j) => ({ ...j, porcentaje: Math.round((100 * j.victorias) / j.carreras) }))
    .sort(
      (a, b) =>
        b.victorias - a.victorias ||
        b.porcentaje - a.porcentaje ||
        a.nombre.localeCompare(b.nombre, "es")
    );

  const resumir = (r) => ({
    rondas: r.rondas,
    fecha: r.fecha,
    semilla: r.semilla,
    ganadores: ganadores(r),
  });

  return {
    carreras: registros.length,
    promedioRondas: Math.round((sumaRondas / registros.length) * 10) / 10,
    masLarga: resumir(masLarga),
    masCorta: resumir(masCorta),
    jugadores,
  };
}
