import { test, expect } from "vitest";
import { mulberry32, entero, semillaAleatoria } from "../src/azar.js";

function tomar(azar, n) {
  return Array.from({ length: n }, () => azar());
}

test("misma semilla => misma secuencia", () => {
  expect(tomar(mulberry32(12345), 50)).toEqual(tomar(mulberry32(12345), 50));
});

test("semillas distintas => secuencias distintas", () => {
  expect(tomar(mulberry32(1), 10)).not.toEqual(tomar(mulberry32(2), 10));
});

test("los valores están en [0, 1)", () => {
  for (const x of tomar(mulberry32(7), 1000)) {
    expect(x).toBeGreaterThanOrEqual(0);
    expect(x).toBeLessThan(1);
  }
});

test("entero() respeta los límites y llega a los dos extremos", () => {
  const azar = mulberry32(99);
  const vistos = new Set();
  for (let i = 0; i < 2000; i++) {
    const n = entero(azar, 1, 8);
    expect(Number.isInteger(n)).toBe(true);
    expect(n).toBeGreaterThanOrEqual(1);
    expect(n).toBeLessThanOrEqual(8);
    vistos.add(n);
  }
  expect(vistos.size).toBe(8);
});

test("semillaAleatoria() devuelve un entero no negativo", () => {
  const s = semillaAleatoria();
  expect(Number.isInteger(s)).toBe(true);
  expect(s).toBeGreaterThanOrEqual(0);
});
