import { test, expect } from "vitest";
import { mulberry32 } from "../src/azar.js";
import { crearCarrera, jugarRonda, calcularPodio } from "../src/motor.js";
import {
  crearHistorial,
  armarRegistro,
  ganadores,
  LIMITE_HISTORIAL,
} from "../src/historial.js";

// Almacén de mentira (como localStorage, pero en memoria).
function almacenFalso(inicial = {}) {
  const datos = { ...inicial };
  return {
    datos,
    getItem: (k) => datos[k] ?? null,
    setItem: (k, v) => {
      datos[k] = v;
    },
  };
}

function correr({ nombres, meta, semilla }) {
  const azar = mulberry32(semilla);
  let carrera = crearCarrera({ nombres, meta });
  while (!carrera.terminada) carrera = jugarRonda(carrera, azar);
  return { carrera, podio: calcularPodio(carrera), semilla };
}

const FECHA = new Date("2026-12-21T15:30:00Z");
const base = { nombres: ["Ana", "Beto", "Cami"], meta: 50, semilla: 7 };

function unRegistro(extra = {}) {
  return { ...armarRegistro({ ...correr(base), fecha: FECHA }), ...extra };
}

test("armarRegistro guarda lo necesario para ver y repetir la carrera", () => {
  const { carrera, podio, semilla } = correr(base);
  const r = armarRegistro({ carrera, podio, semilla, fecha: FECHA });
  expect(r.fecha).toBe("2026-12-21T15:30:00.000Z");
  expect(r.semilla).toBe(7);
  expect(r.meta).toBe(50);
  expect(r.rondas).toBe(carrera.ronda);
  expect(r.nombres).toEqual(["Ana", "Beto", "Cami"]);
  expect(r.podio).toHaveLength(3);
  expect(r.podio[0]).toEqual({
    puesto: 1,
    nombre: podio[0].jugador.nombre,
    puntos: podio[0].jugador.puntos,
    llegada: podio[0].jugador.llegada,
  });
});

test("repetir una carrera guardada da exactamente el mismo podio", () => {
  const original = correr({ nombres: ["Ana", "Beto", "Cami", "Dani"], meta: 100, semilla: 42 });
  const guardado = JSON.parse(JSON.stringify(armarRegistro({ ...original, fecha: FECHA })));

  const repetida = correr({
    nombres: guardado.nombres,
    meta: guardado.meta,
    semilla: guardado.semilla,
  });
  const otraVez = armarRegistro({ ...repetida, fecha: FECHA });
  expect(otraVez.podio).toEqual(guardado.podio);
  expect(otraVez.rondas).toBe(guardado.rondas);
});

test("empieza vacío", () => {
  expect(crearHistorial({ almacen: almacenFalso() }).listar()).toEqual([]);
});

test("agregar guarda y listar devuelve lo más nuevo primero", () => {
  const h = crearHistorial({ almacen: almacenFalso() });
  h.agregar(unRegistro({ semilla: 1 }));
  h.agregar(unRegistro({ semilla: 2 }));
  expect(h.listar().map((r) => r.semilla)).toEqual([2, 1]);
});

test("persiste: otra instancia con el mismo almacén ve lo guardado", () => {
  const almacen = almacenFalso();
  crearHistorial({ almacen }).agregar(unRegistro({ semilla: 9 }));
  expect(crearHistorial({ almacen }).listar()[0].semilla).toBe(9);
});

test(`se queda con las últimas ${LIMITE_HISTORIAL} y descarta las más viejas`, () => {
  const h = crearHistorial({ almacen: almacenFalso() });
  for (let i = 1; i <= LIMITE_HISTORIAL + 5; i++) h.agregar(unRegistro({ semilla: i }));
  const lista = h.listar();
  expect(lista).toHaveLength(LIMITE_HISTORIAL);
  expect(lista[0].semilla).toBe(LIMITE_HISTORIAL + 5);
  expect(lista.at(-1).semilla).toBe(6);
});

test("borrar vacía el historial", () => {
  const h = crearHistorial({ almacen: almacenFalso() });
  h.agregar(unRegistro());
  h.borrar();
  expect(h.listar()).toEqual([]);
});

test("JSON roto o con otra forma => historial vacío, sin explotar", () => {
  for (const basura of ["{no es json", '{"a":1}', "null", "123", '"hola"']) {
    const h = crearHistorial({ almacen: almacenFalso({ "carrera.historial": basura }) });
    expect(h.listar(), basura).toEqual([]);
  }
});

test("descarta los registros inválidos y conserva los buenos", () => {
  const bueno = unRegistro({ semilla: 3 });
  const malos = [
    null,
    42,
    { ...bueno, semilla: "tres" },
    { ...bueno, nombres: ["Solo uno"] },
    { ...bueno, nombres: [1, 2, 3] },
    { ...bueno, podio: [{ puesto: 1 }] },
    { ...bueno, fecha: undefined },
  ];
  const almacen = almacenFalso({ "carrera.historial": JSON.stringify([...malos, bueno]) });
  const lista = crearHistorial({ almacen }).listar();
  expect(lista).toHaveLength(1);
  expect(lista[0].semilla).toBe(3);
});

test("si el almacén no guarda nada, no explota", () => {
  const sinGuardar = { getItem: () => null, setItem: () => {} };
  const h = crearHistorial({ almacen: sinGuardar });
  expect(() => h.agregar(unRegistro())).not.toThrow();
  expect(h.listar()).toEqual([]);
});

test("ganadores devuelve a todos los del puesto 1 (empate, D-002)", () => {
  const r = unRegistro({
    podio: [
      { puesto: 1, nombre: "Ana", puntos: 50, llegada: 9 },
      { puesto: 1, nombre: "Beto", puntos: 50, llegada: 9 },
      { puesto: 3, nombre: "Cami", puntos: 52, llegada: 10 },
    ],
  });
  expect(ganadores(r)).toEqual(["Ana", "Beto"]);
});
