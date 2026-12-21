import { test, expect } from "vitest";
import {
  FICHAS_INICIALES,
  calcularPago,
  describirPagos,
  describirResultado,
  validarApuesta,
  crearBilletera,
} from "../src/apuestas.js";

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

// ---------- Pagos ----------

test("1° puesto devuelve lo apostado por la cantidad de jugadores", () => {
  expect(calcularPago({ monto: 10, puesto: 1, cantidadJugadores: 4 })).toEqual({ devuelto: 40, neto: 30 });
  expect(calcularPago({ monto: 10, puesto: 1, cantidadJugadores: 2 })).toEqual({ devuelto: 20, neto: 10 });
  expect(calcularPago({ monto: 5, puesto: 1, cantidadJugadores: 8 })).toEqual({ devuelto: 40, neto: 35 });
});

test("2° puesto recupera lo apostado solo con 4 o más jugadores", () => {
  expect(calcularPago({ monto: 10, puesto: 2, cantidadJugadores: 4 })).toEqual({ devuelto: 10, neto: 0 });
  expect(calcularPago({ monto: 10, puesto: 2, cantidadJugadores: 3 })).toEqual({ devuelto: 0, neto: -10 });
  expect(calcularPago({ monto: 10, puesto: 2, cantidadJugadores: 2 })).toEqual({ devuelto: 0, neto: -10 });
});

test("cualquier otro puesto pierde lo apostado", () => {
  expect(calcularPago({ monto: 10, puesto: 3, cantidadJugadores: 8 })).toEqual({ devuelto: 0, neto: -10 });
  expect(calcularPago({ monto: 10, puesto: 8, cantidadJugadores: 8 })).toEqual({ devuelto: 0, neto: -10 });
});

test("el pago justo: con chances iguales, apostar no gana ni pierde en promedio (2 jugadores)", () => {
  // Mitad de las veces gana 10, mitad pierde 10 => promedio 0.
  const gana = calcularPago({ monto: 10, puesto: 1, cantidadJugadores: 2 }).neto;
  const pierde = calcularPago({ monto: 10, puesto: 2, cantidadJugadores: 2 }).neto;
  expect((gana + pierde) / 2).toBe(0);
});

// ---------- Validación ----------

test("acepta una apuesta válida", () => {
  expect(validarApuesta({ monto: 10, saldo: 100, indice: 2, cantidadJugadores: 4 }).ok).toBe(true);
  expect(validarApuesta({ monto: 100, saldo: 100, indice: 0, cantidadJugadores: 2 }).ok).toBe(true);
});

test("rechaza montos inválidos", () => {
  for (const monto of [0, -5, 1.5, NaN, "10"]) {
    expect(validarApuesta({ monto, saldo: 100, indice: 0, cantidadJugadores: 4 }).ok, `monto=${monto}`).toBe(false);
  }
});

test("rechaza apostar más de lo que se tiene", () => {
  const r = validarApuesta({ monto: 101, saldo: 100, indice: 0, cantidadJugadores: 4 });
  expect(r.ok).toBe(false);
  expect(r.errores[0]).toMatch(/100/);
});

test("rechaza un caballo que no existe", () => {
  for (const indice of [-1, 4, 1.5, NaN, null]) {
    expect(validarApuesta({ monto: 10, saldo: 100, indice, cantidadJugadores: 4 }).ok, `indice=${indice}`).toBe(false);
  }
});

// ---------- Billetera ----------

test("arranca con las fichas iniciales", () => {
  expect(crearBilletera({ almacen: almacenFalso() }).saldo).toBe(FICHAS_INICIALES);
});

test("recuerda el saldo guardado", () => {
  expect(crearBilletera({ almacen: almacenFalso({ "carrera.fichas": "250" }) }).saldo).toBe(250);
});

test("datos rotos o absurdos => fichas iniciales", () => {
  for (const basura of ["hola", "-5", "0", "12.5", "NaN", "", "9999999999999", "[1]"]) {
    const b = crearBilletera({ almacen: almacenFalso({ "carrera.fichas": basura }) });
    expect(b.saldo, `guardado="${basura}"`).toBe(FICHAS_INICIALES);
  }
});

test("apostar descuenta y guarda", () => {
  const almacen = almacenFalso();
  const b = crearBilletera({ almacen });
  b.apostar(30);
  expect(b.saldo).toBe(70);
  expect(almacen.datos["carrera.fichas"]).toBe("70");
  expect(crearBilletera({ almacen }).saldo).toBe(70);
});

test("apostar algo inválido tira error y no cambia nada", () => {
  const b = crearBilletera({ almacen: almacenFalso() });
  for (const monto of [0, -1, 101, 2.5, NaN]) {
    expect(() => b.apostar(monto), `monto=${monto}`).toThrow();
  }
  expect(b.saldo).toBe(100);
});

test("liquidar un 1° puesto suma la ganancia", () => {
  const b = crearBilletera({ almacen: almacenFalso() });
  b.apostar(20); // 80
  const r = b.liquidar({ monto: 20, puesto: 1, cantidadJugadores: 4 }); // +80
  expect(r.saldo).toBe(160);
  expect(r.pago.neto).toBe(60);
  expect(r.reiniciado).toBe(false);
  expect(b.saldo).toBe(160);
});

test("liquidar un puesto perdedor no devuelve nada", () => {
  const b = crearBilletera({ almacen: almacenFalso() });
  b.apostar(20);
  const r = b.liquidar({ monto: 20, puesto: 3, cantidadJugadores: 4 });
  expect(r.saldo).toBe(80);
  expect(r.pago.neto).toBe(-20);
});

test("perder todo reinicia el saldo a las fichas iniciales", () => {
  const almacen = almacenFalso();
  const b = crearBilletera({ almacen });
  b.apostar(100); // all-in
  expect(b.saldo).toBe(0);
  const r = b.liquidar({ monto: 100, puesto: 4, cantidadJugadores: 4 });
  expect(r.reiniciado).toBe(true);
  expect(r.saldo).toBe(FICHAS_INICIALES);
  expect(almacen.datos["carrera.fichas"]).toBe(String(FICHAS_INICIALES));
});

test("all-in que gana NO reinicia", () => {
  const b = crearBilletera({ almacen: almacenFalso() });
  b.apostar(100);
  const r = b.liquidar({ monto: 100, puesto: 1, cantidadJugadores: 4 });
  expect(r.reiniciado).toBe(false);
  expect(r.saldo).toBe(400);
});

test("all-in que sale 2° con 4 jugadores recupera y no reinicia", () => {
  const b = crearBilletera({ almacen: almacenFalso() });
  b.apostar(100);
  const r = b.liquidar({ monto: 100, puesto: 2, cantidadJugadores: 4 });
  expect(r.reiniciado).toBe(false);
  expect(r.saldo).toBe(100);
});

test("si la pestaña se cerró en pleno all-in (saldo 0 guardado), al volver se reinicia", () => {
  const b = crearBilletera({ almacen: almacenFalso({ "carrera.fichas": "0" }) });
  expect(b.saldo).toBe(FICHAS_INICIALES);
});

test("si el almacén no guarda nada, no explota", () => {
  const b = crearBilletera({ almacen: { getItem: () => null, setItem: () => {} } });
  expect(() => {
    b.apostar(10);
    b.liquidar({ monto: 10, puesto: 1, cantidadJugadores: 2 });
  }).not.toThrow();
});

// ---------- Textos ----------

test("describirPagos menciona el 2° puesto solo con 4 o más jugadores", () => {
  expect(describirPagos(4)).toMatch(/2° puesto/);
  expect(describirPagos(8)).toMatch(/× 8/);
  expect(describirPagos(3)).not.toMatch(/2° puesto/);
  expect(describirPagos(2)).toMatch(/× 2/);
});

test("describirResultado cubre ganar, recuperar, perder y reinicio", () => {
  const base = { nombre: "Ana", monto: 20, saldo: 160, reiniciado: false };
  expect(describirResultado({ ...base, puesto: 1, pago: { devuelto: 80, neto: 60 } })).toMatch(/ganaste 60/);
  expect(describirResultado({ ...base, puesto: 2, pago: { devuelto: 20, neto: 0 } })).toMatch(/recuperás las 20/);
  expect(describirResultado({ ...base, puesto: 3, pago: { devuelto: 0, neto: -20 } })).toMatch(/perdiste las 20/);
  expect(
    describirResultado({ ...base, saldo: 100, reiniciado: true, puesto: 4, pago: { devuelto: 0, neto: -20 } })
  ).toMatch(/no valen nada/);
});
