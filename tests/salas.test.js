import { test, expect } from "vitest";
import { mulberry32 } from "../src/azar.js";
import { LIMITES, crearCarrera, jugarRonda, calcularPodio } from "../src/motor.js";
import {
  crearSalas,
  normalizarApodo,
  codigoAleatorio,
  MAX_LARGO_APODO,
  LARGO_CODIGO,
  TOLERANCIA_DESCONEXION_MS,
} from "../servidor/salas.js";

// ---------- Ayudas ----------

// Salas con generadores FIJOS para que los tests sean predecibles.
function armar({ codigos, semilla = 42, maxSalas } = {}) {
  let n = 0;
  let c = 0;
  const reloj = { t: 1_000_000 };
  const salas = crearSalas({
    generarCodigo: codigos ? () => codigos[Math.min(c++, codigos.length - 1)] : () => `SALA${++c}`,
    generarId: () => `id-secreto-${++n}`,
    generarSemilla: () => semilla,
    ahora: () => reloj.t,
    maxSalas,
  });
  return { salas, reloj };
}

// Crea una sala con los apodos dados (el primero es el anfitrión).
function conJugadores(salas, apodos, meta) {
  const creada = salas.crearSala({ apodo: apodos[0], meta });
  const ids = { [apodos[0]]: creada.jugadorId };
  for (const apodo of apodos.slice(1)) {
    ids[apodo] = salas.unirse({ codigo: creada.codigo, apodo }).jugadorId;
  }
  return { codigo: creada.codigo, ids };
}

function todosListos(salas, codigo, ids) {
  for (const id of Object.values(ids)) salas.marcarListo({ codigo, jugadorId: id });
}

function correrHastaElFinal(salas, codigo) {
  let r;
  for (let i = 0; i < 1000; i++) {
    r = salas.avanzarRonda({ codigo });
    if (!r.ok || r.terminada) return r;
  }
  throw new Error("La carrera no termina");
}

// ---------- Apodos ----------

test("normalizarApodo: limpia espacios sobrantes", () => {
  expect(normalizarApodo("  Ana  ")).toEqual({ ok: true, apodo: "Ana" });
  expect(normalizarApodo("Ana    María")).toEqual({ ok: true, apodo: "Ana María" });
});

test("normalizarApodo: acepta acentos y emojis", () => {
  expect(normalizarApodo("Ñandú Épico").ok).toBe(true);
  expect(normalizarApodo("🐎 Rayo").ok).toBe(true);
});

test("normalizarApodo: rechaza vacío, solo espacios y lo que no es texto", () => {
  for (const x of ["", "   ", null, undefined, 42, {}, ["Ana"]]) {
    const r = normalizarApodo(x);
    expect(r.ok, String(x)).toBe(false);
    expect(r.error).toBe("apodo-invalido");
  }
});

test(`normalizarApodo: máximo ${MAX_LARGO_APODO} caracteres, contando emojis como 1`, () => {
  expect(normalizarApodo("a".repeat(MAX_LARGO_APODO)).ok).toBe(true);
  expect(normalizarApodo("a".repeat(MAX_LARGO_APODO + 1)).ok).toBe(false);
  expect(normalizarApodo("🐎".repeat(MAX_LARGO_APODO)).ok).toBe(true);
  expect(normalizarApodo("🐎".repeat(MAX_LARGO_APODO + 1)).ok).toBe(false);
});

test("normalizarApodo: rechaza caracteres invisibles y de control", () => {
  for (const x of ["An\u0000a", "An\u200Ba", "\u202Eana", "An\u0007a"]) {
    expect(normalizarApodo(x).ok, JSON.stringify(x)).toBe(false);
  }
});

test("codigoAleatorio: largo fijo y sin caracteres que se confunden", () => {
  for (let i = 0; i < 200; i++) {
    const codigo = codigoAleatorio();
    expect(codigo).toHaveLength(LARGO_CODIGO);
    expect(codigo).toMatch(/^[A-HJ-KM-NP-Z2-9]+$/); // sin 0, O, 1, I, L
  }
});

// ---------- Crear sala ----------

test("crearSala: el creador es el anfitrión y la sala queda esperando", () => {
  const { salas } = armar();
  const r = salas.crearSala({ apodo: "Ana", meta: 60 });
  expect(r.ok).toBe(true);
  expect(r.sala.estado).toBe("esperando");
  expect(r.sala.meta).toBe(60);
  expect(r.sala.jugadores).toEqual([{ apodo: "Ana", listo: false, conectado: true, anfitrion: true }]);
  expect(salas.cantidad()).toBe(1);
});

test("crearSala: la meta por defecto es la del motor", () => {
  const { salas } = armar();
  expect(salas.crearSala({ apodo: "Ana" }).sala.meta).toBe(LIMITES.metaPorDefecto);
});

test("crearSala: rechaza apodo o meta inválidos y no crea nada", () => {
  const { salas } = armar();
  expect(salas.crearSala({ apodo: "" }).error).toBe("apodo-invalido");
  for (const meta of [5, 501, 50.5, "100", NaN]) {
    expect(salas.crearSala({ apodo: "Ana", meta }).error, `meta=${meta}`).toBe("meta-invalida");
  }
  expect(salas.cantidad()).toBe(0);
});

test("crearSala: si el código generado ya existe, prueba con otro", () => {
  const { salas } = armar({ codigos: ["AAAAA", "AAAAA", "BBBBB"] });
  expect(salas.crearSala({ apodo: "Ana" }).codigo).toBe("AAAAA");
  expect(salas.crearSala({ apodo: "Beto" }).codigo).toBe("BBBBB");
});

test("crearSala: si no logra un código libre, falla sin romperse", () => {
  const { salas } = armar({ codigos: ["AAAAA"] });
  salas.crearSala({ apodo: "Ana" });
  const r = salas.crearSala({ apodo: "Beto" });
  expect(r.ok).toBe(false);
  expect(r.error).toBe("servidor-lleno");
});

test("crearSala: hay un tope de salas abiertas", () => {
  const { salas } = armar({ maxSalas: 2 });
  expect(salas.crearSala({ apodo: "A1" }).ok).toBe(true);
  expect(salas.crearSala({ apodo: "A2" }).ok).toBe(true);
  expect(salas.crearSala({ apodo: "A3" }).error).toBe("servidor-lleno");
});

// ---------- Unirse ----------

test("unirse: entra con el código, sin importar mayúsculas ni espacios", () => {
  const { salas } = armar({ codigos: ["KQZ7F"] });
  salas.crearSala({ apodo: "Ana" });
  const r = salas.unirse({ codigo: "  kqz7f ", apodo: "Beto" });
  expect(r.ok).toBe(true);
  expect(r.sala.jugadores.map((j) => j.apodo)).toEqual(["Ana", "Beto"]);
  expect(r.sala.jugadores[1].anfitrion).toBe(false);
});

test("unirse: sala inexistente", () => {
  const { salas } = armar();
  for (const codigo of ["NOHAY", "", null, undefined, 123]) {
    expect(salas.unirse({ codigo, apodo: "Ana" }).error, String(codigo)).toBe("sala-inexistente");
  }
});

test("unirse: el apodo no se puede repetir (sin distinguir mayúsculas)", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana"]);
  expect(salas.unirse({ codigo, apodo: "Ana" }).error).toBe("apodo-repetido");
  expect(salas.unirse({ codigo, apodo: "  ANA " }).error).toBe("apodo-repetido");
  expect(salas.unirse({ codigo, apodo: "ana" }).error).toBe("apodo-repetido");
});

test("unirse: el mismo apodo sí se puede usar en otra sala", () => {
  const { salas } = armar();
  conJugadores(salas, ["Ana"]);
  expect(salas.crearSala({ apodo: "Ana" }).ok).toBe(true);
});

test("unirse: apodo inválido", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana"]);
  expect(salas.unirse({ codigo, apodo: "   " }).error).toBe("apodo-invalido");
});

test(`unirse: máximo ${LIMITES.jugadoresMax} jugadores`, () => {
  const { salas } = armar();
  const apodos = Array.from({ length: LIMITES.jugadoresMax }, (_, i) => `J${i + 1}`);
  const { codigo } = conJugadores(salas, apodos);
  const r = salas.unirse({ codigo, apodo: "Sobrante" });
  expect(r.ok).toBe(false);
  expect(r.error).toBe("sala-llena");
  expect(salas.obtener(codigo).jugadores).toHaveLength(LIMITES.jugadoresMax);
});

test("los apodos de una sala son siempre únicos", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana"]);
  for (const intento of ["Beto", "beto", "BETO", "Cami", "Beto ", "cami"]) {
    salas.unirse({ codigo, apodo: intento });
  }
  const claves = salas.obtener(codigo).jugadores.map((j) => j.apodo.toLowerCase());
  expect(new Set(claves).size).toBe(claves.length);
  expect(claves).toEqual(["ana", "beto", "cami"]);
});

// ---------- Privacidad de la vista ----------

test("la vista pública no filtra los ids secretos de los jugadores", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  salas.avanzarRonda({ codigo });
  const texto = JSON.stringify(salas.obtener(codigo));
  for (const id of Object.values(ids)) expect(texto).not.toContain(id);
  expect(texto).not.toContain("secreto");
});

test("modificar una vista no cambia la sala real", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana", "Beto"]);
  const vista = salas.obtener(codigo);
  vista.jugadores[0].apodo = "HACKEADO";
  vista.jugadores.pop();
  vista.estado = "terminada";
  const otra = salas.obtener(codigo);
  expect(otra.jugadores.map((j) => j.apodo)).toEqual(["Ana", "Beto"]);
  expect(otra.estado).toBe("esperando");
});

test("obtener devuelve null si la sala no existe", () => {
  expect(armar().salas.obtener("NOHAY")).toBeNull();
});

// ---------- Listo y arranque ----------

test("marcarListo: todosListos recién es true con 2 o más jugadores y todos listos", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana"]);
  expect(salas.marcarListo({ codigo, jugadorId: ids.Ana }).todosListos).toBe(false); // uno solo
  const beto = salas.unirse({ codigo, apodo: "Beto" }).jugadorId;
  expect(salas.marcarListo({ codigo, jugadorId: ids.Ana }).todosListos).toBe(false); // falta Beto
  const r = salas.marcarListo({ codigo, jugadorId: beto });
  expect(r.todosListos).toBe(true);
  expect(r.sala.jugadores.every((j) => j.listo)).toBe(true);
});

test("marcarListo: se puede desmarcar", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  const r = salas.marcarListo({ codigo, jugadorId: ids.Beto, listo: false });
  expect(r.todosListos).toBe(false);
});

test("marcarListo: un id ajeno o inventado no sirve", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana", "Beto"]);
  const otra = conJugadores(salas, ["Zoe"]);
  expect(salas.marcarListo({ codigo, jugadorId: "inventado" }).error).toBe("jugador-inexistente");
  expect(salas.marcarListo({ codigo, jugadorId: otra.ids.Zoe }).error).toBe("jugador-inexistente");
  expect(salas.marcarListo({ codigo: "NOHAY", jugadorId: "x" }).error).toBe("sala-inexistente");
});

test("a una sala que ya arrancó no se puede entrar ni marcarse listo", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  expect(salas.unirse({ codigo, apodo: "Tarde" }).error).toBe("ya-empezo");
  expect(salas.marcarListo({ codigo, jugadorId: ids.Ana }).error).toBe("estado-incorrecto");
});

test("arrancar: necesita 2 jugadores y que todos estén listos", () => {
  const { salas } = armar();
  const solo = conJugadores(salas, ["Ana"]);
  todosListos(salas, solo.codigo, solo.ids);
  expect(salas.arrancar({ codigo: solo.codigo }).error).toBe("faltan-jugadores");

  const { codigo, ids } = conJugadores(salas, ["Beto", "Cami"]);
  salas.marcarListo({ codigo, jugadorId: ids.Beto });
  expect(salas.arrancar({ codigo }).error).toBe("faltan-listos");
});

test("arrancar: crea la carrera con los apodos en orden y pasa a 'corriendo'", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"], 80);
  todosListos(salas, codigo, ids);
  const r = salas.arrancar({ codigo });
  expect(r.ok).toBe(true);
  expect(r.sala.estado).toBe("corriendo");
  expect(r.sala.carrera.meta).toBe(80);
  expect(r.sala.carrera.ronda).toBe(0);
  expect(r.sala.carrera.jugadores.map((j) => j.nombre)).toEqual(["Ana", "Beto", "Cami"]);
});

test("arrancar dos veces no vale", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  expect(salas.arrancar({ codigo }).error).toBe("estado-incorrecto");
});

// ---------- Configurar ----------

test("configurar: solo el anfitrión, y todos tienen que volver a marcarse listos", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  expect(salas.configurar({ codigo, jugadorId: ids.Beto, meta: 50 }).error).toBe("no-es-anfitrion");
  const r = salas.configurar({ codigo, jugadorId: ids.Ana, meta: 50 });
  expect(r.ok).toBe(true);
  expect(r.sala.meta).toBe(50);
  expect(r.sala.jugadores.every((j) => !j.listo)).toBe(true);
});

test("configurar: meta inválida o carrera ya empezada", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.configurar({ codigo, jugadorId: ids.Ana, meta: 7 }).error).toBe("meta-invalida");
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  expect(salas.configurar({ codigo, jugadorId: ids.Ana, meta: 50 }).error).toBe("estado-incorrecto");
});

// ---------- Carrera: el servidor tira los números ----------

test("avanzarRonda: solo si la sala está corriendo", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.avanzarRonda({ codigo }).error).toBe("estado-incorrecto");
  expect(salas.avanzarRonda({ codigo: "NOHAY" }).error).toBe("sala-inexistente");
});

test("avanzarRonda: cada ronda suma puntos entre 1 y 8 a cada caballo", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  const r = salas.avanzarRonda({ codigo });
  expect(r.sala.carrera.ronda).toBe(1);
  for (const j of r.sala.carrera.jugadores) {
    expect(j.puntos).toBeGreaterThanOrEqual(LIMITES.avanceMin);
    expect(j.puntos).toBeLessThanOrEqual(LIMITES.avanceMax);
  }
});

test("la carrera de la sala es EXACTAMENTE la del motor con la misma semilla", () => {
  const { salas } = armar({ semilla: 42 });
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami", "Dani"], 100);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  const final = correrHastaElFinal(salas, codigo);

  // Lo mismo, directo con el motor.
  const azar = mulberry32(42);
  let carrera = crearCarrera({ nombres: ["Ana", "Beto", "Cami", "Dani"], meta: 100 });
  while (!carrera.terminada) carrera = jugarRonda(carrera, azar);
  const esperado = calcularPodio(carrera).map(({ puesto, jugador }) => [puesto, jugador.nombre, jugador.puntos]);

  expect(final.terminada).toBe(true);
  expect(final.sala.carrera.ronda).toBe(carrera.ronda);
  expect(final.sala.podio.map((p) => [p.puesto, p.nombre, p.puntos])).toEqual(esperado);
});

test("la semilla se oculta mientras corre y se revela al terminar", () => {
  const { salas } = armar({ semilla: 42 });
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  expect(salas.arrancar({ codigo }).sala.semilla).toBeNull();
  expect(salas.avanzarRonda({ codigo }).sala.semilla).toBeNull();
  expect(salas.obtener(codigo).semilla).toBeNull();
  const final = correrHastaElFinal(salas, codigo);
  expect(final.sala.estado).toBe("terminada");
  expect(final.sala.semilla).toBe(42);
});

test("avanzarRonda avisa quién llegó en cada ronda", () => {
  const { salas } = armar({ semilla: 7 });
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"], 40);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  const todos = [];
  let r;
  do {
    r = salas.avanzarRonda({ codigo });
    todos.push(...r.llegaron);
  } while (!r.terminada);
  expect(todos.sort()).toEqual(["Ana", "Beto", "Cami"]); // cada uno llegó una sola vez
});

test("terminada: no se puede seguir avanzando", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  correrHastaElFinal(salas, codigo);
  expect(salas.avanzarRonda({ codigo }).error).toBe("estado-incorrecto");
});

test("el podio respeta D-001 y D-002 (lo calcula el motor)", () => {
  const { salas } = armar({ semilla: 5 });
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami", "Dani"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  const { sala } = correrHastaElFinal(salas, codigo);
  const llegadas = sala.podio.map((p) => p.llegada);
  expect(llegadas).toEqual([...llegadas].sort((a, b) => a - b)); // por orden de llegada
  expect(sala.podio).toHaveLength(4);
});

// ---------- Revancha ----------

test("nuevaCarrera: solo el anfitrión y solo cuando terminó; vuelve a esperar con los mismos jugadores", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.nuevaCarrera({ codigo, jugadorId: ids.Ana }).error).toBe("estado-incorrecto");
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  correrHastaElFinal(salas, codigo);

  expect(salas.nuevaCarrera({ codigo, jugadorId: ids.Beto }).error).toBe("no-es-anfitrion");
  const r = salas.nuevaCarrera({ codigo, jugadorId: ids.Ana });
  expect(r.ok).toBe(true);
  expect(r.sala.estado).toBe("esperando");
  expect(r.sala.carrera).toBeNull();
  expect(r.sala.podio).toEqual([]);
  expect(r.sala.semilla).toBeNull();
  expect(r.sala.jugadores.map((j) => [j.apodo, j.listo])).toEqual([["Ana", false], ["Beto", false]]);
});

// ---------- Salir ----------

test("salir: el anfitrión se va y pasa al siguiente jugador", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  const r = salas.salir({ codigo, jugadorId: ids.Ana });
  expect(r.ok).toBe(true);
  expect(r.sala.jugadores.map((j) => [j.apodo, j.anfitrion])).toEqual([["Beto", true], ["Cami", false]]);
});

test("salir: si no queda nadie, se borra la sala", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana"]);
  const r = salas.salir({ codigo, jugadorId: ids.Ana });
  expect(r.salaEliminada).toBe(true);
  expect(r.sala).toBeNull();
  expect(salas.obtener(codigo)).toBeNull();
  expect(salas.cantidad()).toBe(0);
});

test("salir: el apodo queda libre para otro", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  salas.salir({ codigo, jugadorId: ids.Beto });
  expect(salas.unirse({ codigo, apodo: "Beto" }).ok).toBe(true);
});

test("salir en plena carrera no frena la carrera", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  salas.salir({ codigo, jugadorId: ids.Cami });
  const final = correrHastaElFinal(salas, codigo);
  expect(final.terminada).toBe(true);
  expect(final.sala.podio).toHaveLength(3); // el caballo de Cami igual corrió
  expect(final.sala.jugadores.map((j) => j.apodo)).toEqual(["Ana", "Beto"]);
});

test("salir: no se puede sacar a alguien con un id que no es suyo", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.salir({ codigo, jugadorId: "inventado" }).error).toBe("jugador-inexistente");
  expect(salas.obtener(codigo).jugadores).toHaveLength(2);
});

// ---------- Desconexión y reconexión ----------

test("desconectar marca al jugador pero no lo saca; reconectar lo recupera", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.desconectar({ codigo, jugadorId: ids.Beto }).sala.jugadores[1].conectado).toBe(false);
  const r = salas.reconectar({ codigo, jugadorId: ids.Beto });
  expect(r.ok).toBe(true);
  expect(r.apodo).toBe("Beto");
  expect(r.sala.jugadores[1].conectado).toBe(true);
});

test("reconectar con un id desconocido falla", () => {
  const { salas } = armar();
  const { codigo } = conJugadores(salas, ["Ana", "Beto"]);
  expect(salas.reconectar({ codigo, jugadorId: "inventado" }).error).toBe("jugador-inexistente");
  expect(salas.reconectar({ codigo: "NOHAY", jugadorId: "x" }).error).toBe("sala-inexistente");
});

test("reconectar conserva el estado listo", () => {
  const { salas } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  salas.marcarListo({ codigo, jugadorId: ids.Beto });
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  const r = salas.reconectar({ codigo, jugadorId: ids.Beto });
  expect(r.sala.jugadores[1].listo).toBe(true);
});

test("limpiar: esperando, se saca a quien pasó la tolerancia y no antes", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  salas.desconectar({ codigo, jugadorId: ids.Beto });

  reloj.t += TOLERANCIA_DESCONEXION_MS - 1;
  expect(salas.limpiar()).toEqual([]);
  expect(salas.obtener(codigo).jugadores).toHaveLength(3);

  reloj.t += 1;
  expect(salas.limpiar()).toEqual([{ tipo: "jugador-expulsado", codigo, apodo: "Beto" }]);
  expect(salas.obtener(codigo).jugadores.map((j) => j.apodo)).toEqual(["Ana", "Cami"]);
  expect(salas.reconectar({ codigo, jugadorId: ids.Beto }).error).toBe("jugador-inexistente");
});

test("limpiar: volver a tiempo cancela la expulsión", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS - 1000;
  salas.reconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS * 5;
  expect(salas.limpiar()).toEqual([]);
  expect(salas.obtener(codigo).jugadores).toHaveLength(2);
});

test("limpiar: el apodo del expulsado queda libre", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS;
  salas.limpiar();
  expect(salas.unirse({ codigo, apodo: "Beto" }).ok).toBe(true);
});

test("limpiar: si el anfitrión desconectado es expulsado, pasa al que sigue conectado", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  salas.desconectar({ codigo, jugadorId: ids.Ana });
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS;
  salas.limpiar();
  expect(salas.obtener(codigo).jugadores.map((j) => [j.apodo, j.anfitrion])).toEqual([["Cami", true]]);
});

test("limpiar: si se van todos en la espera, se borra la sala", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  salas.desconectar({ codigo, jugadorId: ids.Ana });
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS;
  const eventos = salas.limpiar();
  expect(eventos.map((e) => e.tipo)).toEqual(["jugador-expulsado", "jugador-expulsado", "sala-eliminada"]);
  expect(salas.obtener(codigo)).toBeNull();
});

test("limpiar: en carrera nadie se saca, aunque se desconecte (el servidor tira los números)", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto", "Cami"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS * 10;
  expect(salas.limpiar()).toEqual([]);
  expect(salas.obtener(codigo).jugadores).toHaveLength(3);
  // y Beto puede volver y la carrera sigue
  expect(salas.reconectar({ codigo, jugadorId: ids.Beto }).ok).toBe(true);
  expect(salas.avanzarRonda({ codigo }).ok).toBe(true);
});

test("limpiar: en carrera, si TODOS se fueron más que la tolerancia, se borra la sala", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  salas.desconectar({ codigo, jugadorId: ids.Ana });
  salas.desconectar({ codigo, jugadorId: ids.Beto });
  reloj.t += TOLERANCIA_DESCONEXION_MS - 1;
  expect(salas.limpiar()).toEqual([]);
  reloj.t += 1;
  expect(salas.limpiar()).toEqual([{ tipo: "sala-eliminada", codigo }]);
  expect(salas.obtener(codigo)).toBeNull();
});

test("limpiar: si uno solo sigue conectado en carrera, la sala se mantiene", () => {
  const { salas, reloj } = armar();
  const { codigo, ids } = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, codigo, ids);
  salas.arrancar({ codigo });
  salas.desconectar({ codigo, jugadorId: ids.Ana });
  reloj.t += TOLERANCIA_DESCONEXION_MS * 3;
  expect(salas.limpiar()).toEqual([]);
  expect(salas.obtener(codigo)).not.toBeNull();
});

test("las salas no se pisan entre sí", () => {
  const { salas } = armar();
  const a = conJugadores(salas, ["Ana", "Beto"]);
  const b = conJugadores(salas, ["Ana", "Beto"]);
  todosListos(salas, a.codigo, a.ids);
  salas.arrancar({ codigo: a.codigo });
  salas.avanzarRonda({ codigo: a.codigo });
  expect(salas.obtener(a.codigo).estado).toBe("corriendo");
  expect(salas.obtener(b.codigo).estado).toBe("esperando");
  expect(salas.obtener(b.codigo).carrera).toBeNull();
  // el id de una sala no sirve en la otra
  expect(salas.marcarListo({ codigo: b.codigo, jugadorId: a.ids.Ana }).error).toBe("jugador-inexistente");
});
