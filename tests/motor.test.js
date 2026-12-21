import { test, expect } from "vitest";
import { readFileSync } from "node:fs";
import { mulberry32 } from "../src/azar.js";
import {
  LIMITES,
  validarConfig,
  metaValida,
  crearCarrera,
  jugarRonda,
  calcularPodio,
} from "../src/motor.js";

// Azar de mentira: en cada llamada devuelve el avance pedido (1 a 8),
// en el orden dado. Sirve para armar carreras con resultado conocido.
function azarQueDa(avances) {
  let i = 0;
  return () => {
    if (i >= avances.length) throw new Error("Se pidieron más números de los previstos");
    return (avances[i++] - 1) / 8 + 0.01;
  };
}

function correrHastaElFinal(carrera, azar) {
  let c = carrera;
  let vueltas = 0;
  while (!c.terminada) {
    c = jugarRonda(c, azar);
    if (++vueltas > 10000) throw new Error("La carrera no termina");
  }
  return c;
}

const nombres = ["Ana", "Beto", "Cami", "Dani"];

// ---------- Reglas básicas ----------

test("el motor no usa DOM ni Math.random()", () => {
  const codigo = readFileSync(new URL("../src/motor.js", import.meta.url), "utf8")
    .split("\n")
    .filter((linea) => !linea.trim().startsWith("//"))
    .join("\n");
  expect(codigo).not.toMatch(/\bdocument\b|\bwindow\b|Math\.random/);
});

test("crearCarrera arma el estado inicial", () => {
  const c = crearCarrera({ nombres, meta: 100 });
  expect(c.jugadores).toHaveLength(4);
  expect(c.ronda).toBe(0);
  expect(c.terminada).toBe(false);
  expect(c.jugadores.every((j) => j.puntos === 0 && j.llegada === null)).toBe(true);
});

test("un nombre vacío se reemplaza por 'Caballo N'", () => {
  const c = crearCarrera({ nombres: ["Ana", "  "], meta: 50 });
  expect(c.jugadores[1].nombre).toBe("Caballo 2");
});

test("el avance de cada ronda siempre está entre 1 y 8", () => {
  const azar = mulberry32(2024);
  let c = crearCarrera({ nombres, meta: 500 });
  for (let i = 0; i < 50; i++) {
    const antes = c;
    c = jugarRonda(c, azar);
    c.jugadores.forEach((j, k) => {
      if (antes.jugadores[k].llegada !== null) return;
      const avance = j.puntos - antes.jugadores[k].puntos;
      expect(avance).toBeGreaterThanOrEqual(LIMITES.avanceMin);
      expect(avance).toBeLessThanOrEqual(LIMITES.avanceMax);
    });
  }
});

test("jugarRonda no modifica el estado que recibe", () => {
  const c = crearCarrera({ nombres, meta: 100 });
  const copia = structuredClone(c);
  jugarRonda(c, mulberry32(1));
  expect(c).toEqual(copia);
});

test("los que llegaron no avanzan más ni gastan números al azar", () => {
  // meta 20. Ana: 8, 8, 4 => llega en la ronda 3. Beto: 1, 1, 1 y después +1.
  const azar = azarQueDa([8, 1, 8, 1, 4, 1, 1]);
  let c = crearCarrera({ nombres: ["Ana", "Beto"], meta: 20 });
  for (let i = 0; i < 3; i++) c = jugarRonda(c, azar);
  expect(c.jugadores[0].llegada).toBe(3);
  expect(c.terminada).toBe(false);
  c = jugarRonda(c, azar); // en la ronda 4 solo juega Beto
  expect(c.jugadores[0].puntos).toBe(20); // Ana no se movió
  expect(c.jugadores[1].puntos).toBe(4);
});

// ---------- Azar con semilla ----------

test("misma semilla => misma carrera completa", () => {
  const a = correrHastaElFinal(crearCarrera({ nombres, meta: 100 }), mulberry32(42));
  const b = correrHastaElFinal(crearCarrera({ nombres, meta: 100 }), mulberry32(42));
  expect(a).toEqual(b);
  expect(calcularPodio(a)).toEqual(calcularPodio(b));
});

test("todos corren hasta llegar: la carrera termina con todos en la meta", () => {
  const c = correrHastaElFinal(crearCarrera({ nombres, meta: 100 }), mulberry32(5));
  expect(c.jugadores.every((j) => j.llegada !== null && j.puntos >= 100)).toBe(true);
  expect(calcularPodio(c)).toHaveLength(4);
});

// ---------- Podio (D-001 y D-002) ----------

test("D-001: el podio sale por orden de llegada, no por puntos finales", () => {
  // meta 20. r1: Ana 8, Beto 4 | r2: Ana 16, Beto 9 | r3: Ana 20 (llega), Beto 17
  // r4: Beto 25 (llega). Beto termina con más puntos pero llegó después.
  const azar = azarQueDa([8, 4, 8, 5, 4, 8, 8]);
  const c = correrHastaElFinal(crearCarrera({ nombres: ["Ana", "Beto"], meta: 20 }), azar);
  const podio = calcularPodio(c);
  expect(podio.map((p) => p.jugador.nombre)).toEqual(["Ana", "Beto"]);
  expect(podio.map((p) => p.puesto)).toEqual([1, 2]);
  expect(podio[1].jugador.puntos).toBeGreaterThan(podio[0].jugador.puntos);
});

test("D-002: misma ronda => primero el de más puntos", () => {
  // meta 20. r1 y r2: todos 8 => 16. r3: A 20, B 21 (llegan), C 19.
  // r4: solo C (+8 = 27).
  const azar = azarQueDa([8, 8, 8, 8, 8, 8, 4, 5, 3, 8]);
  const c = correrHastaElFinal(crearCarrera({ nombres: ["A", "B", "C"], meta: 20 }), azar);
  const podio = calcularPodio(c);
  expect(podio.map((p) => p.jugador.nombre)).toEqual(["B", "A", "C"]);
  expect(podio.map((p) => p.puesto)).toEqual([1, 2, 3]);
});

test("D-002: misma ronda e iguales puntos => empatan y se saltea el puesto", () => {
  // meta 20. r3: A 20, B 20 (empatan), C 19. r4: solo C.
  const azar = azarQueDa([8, 8, 8, 8, 8, 8, 4, 4, 3, 8]);
  const c = correrHastaElFinal(crearCarrera({ nombres: ["A", "B", "C"], meta: 20 }), azar);
  const podio = calcularPodio(c);
  expect(podio.map((p) => p.puesto)).toEqual([1, 1, 3]);
  expect(podio.slice(0, 2).map((p) => p.jugador.nombre).sort()).toEqual(["A", "B"]);
});

test("a mitad de carrera el podio solo tiene a los que ya llegaron", () => {
  // meta 20. Ana: 8, 8, 4 => llega en la ronda 3. Beto: 1, 1, 1.
  const azar = azarQueDa([8, 1, 8, 1, 4, 1]);
  let c = crearCarrera({ nombres: ["Ana", "Beto"], meta: 20 });
  for (let i = 0; i < 3; i++) c = jugarRonda(c, azar);
  const podio = calcularPodio(c);
  expect(podio).toHaveLength(1);
  expect(podio[0].jugador.nombre).toBe("Ana");
});

// ---------- Configuración ----------

test("acepta de 2 a 8 jugadores", () => {
  for (let n = 2; n <= 8; n++) {
    const lista = Array.from({ length: n }, (_, i) => `J${i}`);
    expect(validarConfig({ nombres: lista, meta: 100 }).ok, `n=${n}`).toBe(true);
  }
});

test("rechaza menos de 2 y más de 8 jugadores", () => {
  expect(validarConfig({ nombres: ["Solo"], meta: 100 }).ok).toBe(false);
  const nueve = Array.from({ length: 9 }, (_, i) => `J${i}`);
  expect(validarConfig({ nombres: nueve, meta: 100 }).ok).toBe(false);
});

test("rechaza metas inválidas", () => {
  for (const meta of [0, -5, 19, 501, 50.5, NaN]) {
    expect(validarConfig({ nombres, meta }).ok, `meta=${meta}`).toBe(false);
  }
});

test("crearCarrera tira error si la configuración es inválida", () => {
  expect(() => crearCarrera({ nombres: ["Solo"], meta: 100 })).toThrow();
});

test("funciona con cualquier cantidad de jugadores y meta válidas", () => {
  for (const n of [2, 5, 8]) {
    const lista = Array.from({ length: n }, (_, i) => `J${i}`);
    const c = correrHastaElFinal(crearCarrera({ nombres: lista, meta: 30 }), mulberry32(n));
    expect(calcularPodio(c)).toHaveLength(n);
  }
});

test("metaValida acepta enteros dentro de los límites y rechaza el resto", () => {
  for (const meta of [20, 100, 500]) expect(metaValida(meta), `meta=${meta}`).toBe(true);
  for (const meta of [19, 501, 0, -1, 50.5, NaN, "100", null, undefined]) {
    expect(metaValida(meta), `meta=${meta}`).toBe(false);
  }
});
