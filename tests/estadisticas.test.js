import { test, expect } from "vitest";
import { calcularEstadisticas } from "../src/estadisticas.js";

// Arma un registro válido del historial sin correr una carrera de verdad.
// `ganan`: nombres que quedan en el puesto 1. El resto, en puestos siguientes.
function registro({ nombres, ganan, rondas = 20, semilla = 1, fecha = "2026-12-21T12:00:00.000Z" }) {
  const resto = nombres.filter((n) => !ganan.includes(n));
  return {
    fecha,
    semilla,
    meta: 100,
    rondas,
    nombres,
    podio: [
      ...ganan.map((nombre) => ({ puesto: 1, nombre, puntos: 100, llegada: rondas - 1 })),
      ...resto.map((nombre, i) => ({
        puesto: ganan.length + 1 + i,
        nombre,
        puntos: 100,
        llegada: rondas,
      })),
    ],
  };
}

test("sin carreras: todo vacío, sin explotar", () => {
  expect(calcularEstadisticas([])).toEqual({
    carreras: 0,
    promedioRondas: null,
    masLarga: null,
    masCorta: null,
    jugadores: [],
  });
});

test("una sola carrera", () => {
  const e = calcularEstadisticas([registro({ nombres: ["Ana", "Beto"], ganan: ["Ana"], rondas: 25 })]);
  expect(e.carreras).toBe(1);
  expect(e.promedioRondas).toBe(25);
  expect(e.masLarga.rondas).toBe(25);
  expect(e.masCorta.rondas).toBe(25);
  expect(e.jugadores).toEqual([
    { nombre: "Ana", victorias: 1, carreras: 1, porcentaje: 100 },
    { nombre: "Beto", victorias: 0, carreras: 1, porcentaje: 0 },
  ]);
});

test("cuenta victorias y carreras por jugador, ordenado por victorias", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["Ana", "Beto", "Cami"], ganan: ["Beto"] }),
    registro({ nombres: ["Ana", "Beto"], ganan: ["Beto"] }),
    registro({ nombres: ["Ana", "Beto", "Cami"], ganan: ["Ana"] }),
  ]);
  expect(e.jugadores.map((j) => [j.nombre, j.victorias, j.carreras, j.porcentaje])).toEqual([
    ["Beto", 2, 3, 67],
    ["Ana", 1, 3, 33],
    ["Cami", 0, 2, 0],
  ]);
});

test("un empate en el 1° puesto suma una victoria a cada uno (D-002)", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["Ana", "Beto", "Cami"], ganan: ["Ana", "Beto"] }),
  ]);
  const victorias = Object.fromEntries(e.jugadores.map((j) => [j.nombre, j.victorias]));
  expect(victorias).toEqual({ Ana: 1, Beto: 1, Cami: 0 });
});

test("el nombre no distingue mayúsculas ni espacios de más", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["ana", "Beto"], ganan: ["ana"] }),
    registro({ nombres: [" Ana ", "Beto"], ganan: [" Ana "] }),
  ]);
  const ana = e.jugadores.find((j) => j.nombre.toLowerCase() === "ana");
  expect(ana.victorias).toBe(2);
  expect(ana.carreras).toBe(2);
  expect(e.jugadores).toHaveLength(2);
});

test("el nombre que se muestra es el de la carrera más nueva (primera de la lista)", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["ANA", "Beto"], ganan: ["Beto"] }), // más nueva
    registro({ nombres: ["ana", "Beto"], ganan: ["Beto"] }),
  ]);
  expect(e.jugadores.map((j) => j.nombre)).toContain("ANA");
  expect(e.jugadores.map((j) => j.nombre)).not.toContain("ana");
});

test("un nombre repetido dentro de una misma carrera cuenta una sola vez", () => {
  const e = calcularEstadisticas([registro({ nombres: ["Ana", "Ana", "Beto"], ganan: ["Ana"] })]);
  const ana = e.jugadores.find((j) => j.nombre === "Ana");
  expect(ana).toEqual({ nombre: "Ana", victorias: 1, carreras: 1, porcentaje: 100 });
});

test("promedio de rondas con un decimal", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["A", "B"], ganan: ["A"], rondas: 20 }),
    registro({ nombres: ["A", "B"], ganan: ["A"], rondas: 25 }),
    registro({ nombres: ["A", "B"], ganan: ["A"], rondas: 26 }),
  ]);
  expect(e.promedioRondas).toBe(23.7); // 71 / 3 = 23,666...
});

test("carrera más larga y más corta, con su semilla y ganadores", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["Ana", "Beto"], ganan: ["Ana"], rondas: 22, semilla: 1 }),
    registro({ nombres: ["Ana", "Beto"], ganan: ["Beto"], rondas: 40, semilla: 2 }),
    registro({ nombres: ["Ana", "Beto"], ganan: ["Ana", "Beto"], rondas: 15, semilla: 3 }),
  ]);
  expect(e.masLarga).toMatchObject({ rondas: 40, semilla: 2, ganadores: ["Beto"] });
  expect(e.masCorta).toMatchObject({ rondas: 15, semilla: 3, ganadores: ["Ana", "Beto"] });
});

test("si dos carreras empatan en largo, se queda la más nueva", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["A", "B"], ganan: ["A"], rondas: 30, semilla: 10 }), // más nueva
    registro({ nombres: ["A", "B"], ganan: ["A"], rondas: 30, semilla: 20 }),
  ]);
  expect(e.masLarga.semilla).toBe(10);
  expect(e.masCorta.semilla).toBe(10);
});

test("desempate en el orden: victorias, porcentaje y nombre", () => {
  const e = calcularEstadisticas([
    registro({ nombres: ["Zoe", "Ana", "Beto"], ganan: ["Zoe"] }),
    registro({ nombres: ["Ana", "Beto"], ganan: ["Ana"] }),
    registro({ nombres: ["Beto", "Ana"], ganan: ["Beto"] }),
  ]);
  // Zoe: 1 de 1 (100 %). Ana: 1 de 3. Beto: 1 de 3 => Zoe primero por porcentaje;
  // Ana y Beto empatan en todo => por nombre.
  expect(e.jugadores.map((j) => j.nombre)).toEqual(["Zoe", "Ana", "Beto"]);
});
