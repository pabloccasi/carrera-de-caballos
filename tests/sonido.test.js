import { test, expect, vi } from "vitest";
import { crearSonido } from "../src/sonido.js";

// Contexto de audio de mentira: anota cada oscilador que se crea.
function contextoFalso(estado = "running") {
  const osciladores = [];
  return {
    state: estado,
    currentTime: 0,
    destination: {},
    resume: vi.fn(),
    osciladores,
    createOscillator() {
      const o = {
        type: "",
        frequency: { setValueAtTime: vi.fn() },
        connect: vi.fn(),
        start: vi.fn(),
        stop: vi.fn(),
      };
      osciladores.push(o);
      return o;
    },
    createGain() {
      return {
        gain: { setValueAtTime: vi.fn(), exponentialRampToValueAtTime: vi.fn() },
        connect: vi.fn(),
      };
    },
  };
}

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

function armar({ ctx = contextoFalso(), almacen = almacenFalso() } = {}) {
  const crearContexto = vi.fn(() => ctx);
  const sonido = crearSonido({ crearContexto, almacen });
  return { sonido, ctx, almacen, crearContexto };
}

test("por defecto el sonido está activado", () => {
  expect(armar().sonido.silenciado).toBe(false);
});

test("recuerda que estaba silenciado", () => {
  const { sonido } = armar({ almacen: almacenFalso({ "carrera.silencio": "1" }) });
  expect(sonido.silenciado).toBe(true);
});

test("alternarSilencio cambia el estado y lo guarda", () => {
  const { sonido, almacen } = armar();
  expect(sonido.alternarSilencio()).toBe(true);
  expect(almacen.datos["carrera.silencio"]).toBe("1");
  expect(sonido.alternarSilencio()).toBe(false);
  expect(almacen.datos["carrera.silencio"]).toBe("0");
});

test("silenciado: no suena nada ni se crea el contexto de audio", () => {
  const { sonido, ctx, crearContexto } = armar({
    almacen: almacenFalso({ "carrera.silencio": "1" }),
  });
  sonido.sonarLargada();
  sonido.sonarAvance();
  sonido.sonarLlegada();
  expect(ctx.osciladores).toHaveLength(0);
  expect(crearContexto).not.toHaveBeenCalled();
});

test("el contexto de audio se crea recién con el primer sonido (política de autoplay)", () => {
  const { sonido, crearContexto } = armar();
  expect(crearContexto).not.toHaveBeenCalled();
  sonido.sonarLargada();
  sonido.sonarAvance();
  expect(crearContexto).toHaveBeenCalledTimes(1);
});

test("largada: tres pitidos iguales y uno más agudo", () => {
  const { sonido, ctx } = armar();
  sonido.sonarLargada();
  const frecuencias = ctx.osciladores.map((o) => o.frequency.setValueAtTime.mock.calls[0][0]);
  expect(frecuencias).toEqual([440, 440, 440, 880]);
});

test("avance suena dos golpes y llegada suena tres notas", () => {
  const a = armar();
  a.sonido.sonarAvance();
  expect(a.ctx.osciladores).toHaveLength(2);

  const b = armar();
  b.sonido.sonarLlegada();
  expect(b.ctx.osciladores).toHaveLength(3);
});

test("después de reactivar, vuelve a sonar", () => {
  const { sonido, ctx } = armar({ almacen: almacenFalso({ "carrera.silencio": "1" }) });
  sonido.sonarAvance();
  expect(ctx.osciladores).toHaveLength(0);
  sonido.alternarSilencio();
  sonido.sonarAvance();
  expect(ctx.osciladores).toHaveLength(2);
});

test("si el contexto está suspendido, lo reanuda", () => {
  const { sonido, ctx } = armar({ ctx: contextoFalso("suspended") });
  sonido.sonarAvance();
  expect(ctx.resume).toHaveBeenCalled();
});

test("si el navegador no soporta audio, no explota", () => {
  const sonido = crearSonido({ crearContexto: () => null, almacen: almacenFalso() });
  expect(() => {
    sonido.sonarLargada();
    sonido.sonarAvance();
    sonido.sonarLlegada();
  }).not.toThrow();
});

test("si localStorage falla, igual funciona (sin recordar)", () => {
  // En Node no existe localStorage: el almacén por defecto tiene que aguantarlo.
  const sonido = crearSonido({ crearContexto: () => contextoFalso() });
  expect(sonido.silenciado).toBe(false);
  expect(sonido.alternarSilencio()).toBe(true);
});
