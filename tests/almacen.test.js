import { test, expect, afterEach } from "vitest";
import { almacenSeguro } from "../src/almacen.js";

function memoria() {
  const datos = new Map();
  return {
    getItem: (k) => (datos.has(k) ? datos.get(k) : null),
    setItem: (k, v) => void datos.set(k, String(v)),
    removeItem: (k) => void datos.delete(k),
  };
}

afterEach(() => {
  delete globalThis.localStorage;
  delete globalThis.sessionStorage;
});

test("usa localStorage por defecto", () => {
  globalThis.localStorage = memoria();
  const a = almacenSeguro();
  a.setItem("k", "v");
  expect(a.getItem("k")).toBe("v");
  expect(globalThis.localStorage.getItem("k")).toBe("v");
});

test("con 'sessionStorage' usa ese almacén y no el otro", () => {
  globalThis.localStorage = memoria();
  globalThis.sessionStorage = memoria();
  const a = almacenSeguro("sessionStorage");
  a.setItem("k", "v");
  expect(globalThis.sessionStorage.getItem("k")).toBe("v");
  expect(globalThis.localStorage.getItem("k")).toBeNull();
});

test("removeItem borra la clave", () => {
  globalThis.localStorage = memoria();
  const a = almacenSeguro();
  a.setItem("k", "v");
  a.removeItem("k");
  expect(a.getItem("k")).toBeNull();
});

test("si el almacenamiento no existe, no explota y devuelve null", () => {
  const a = almacenSeguro("sessionStorage"); // en Node no existe
  expect(a.getItem("k")).toBeNull();
  expect(() => {
    a.setItem("k", "v");
    a.removeItem("k");
  }).not.toThrow();
});

test("si el almacenamiento tira error (modo privado, lleno), no explota", () => {
  globalThis.localStorage = {
    getItem() { throw new Error("bloqueado"); },
    setItem() { throw new Error("lleno"); },
    removeItem() { throw new Error("bloqueado"); },
  };
  const a = almacenSeguro();
  expect(a.getItem("k")).toBeNull();
  expect(() => {
    a.setItem("k", "v");
    a.removeItem("k");
  }).not.toThrow();
});
