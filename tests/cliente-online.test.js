// Pruebas del controlador del navegador (src/online.js) contra un servidor real.

import { test, expect } from "vitest";
import { io } from "socket.io-client";
import { crearServidor } from "../servidor/app.js";
import { crearOnline, normalizarUrl } from "../src/online.js";

const RAPIDO = { msPorRonda: 5, msAntesDeLargar: 0, intervaloLimpiezaMs: 10, toleranciaMs: 60_000 };

function almacenEnMemoria() {
  const d = new Map();
  return {
    getItem: (k) => (d.has(k) ? d.get(k) : null),
    setItem: (k, v) => void d.set(k, String(v)),
    removeItem: (k) => void d.delete(k),
  };
}

const crearSocket = (url) => io(url, { transports: ["websocket"], forceNew: true });

async function esperarHasta(condicion, descripcion, ms = 4000) {
  const limite = Date.now() + ms;
  while (Date.now() < limite) {
    if (condicion()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error(`Se agotó el tiempo esperando: ${descripcion}`);
}

async function conServidor(opciones, prueba) {
  const servidor = crearServidor({ origenes: ["http://localhost:8000"], ...RAPIDO, ...opciones });
  const puerto = await servidor.iniciar(0);
  const url = `http://127.0.0.1:${puerto}`;
  const controladores = [];
  // Cada "navegador" tiene su propio almacén, como cada pestaña con su sessionStorage.
  const navegador = (almacen = almacenEnMemoria()) => {
    const historial = [];
    const c = crearOnline({ crearSocket, almacen, alCambiar: (e) => historial.push(e), tiempoRespuestaMs: 1000 });
    controladores.push(c);
    return { c, almacen, historial };
  };
  try {
    await prueba({ servidor, url, navegador });
  } finally {
    controladores.forEach((c) => c.desconectar());
    await servidor.cerrar();
  }
}

// ---------- normalizarUrl ----------

test("normalizarUrl: completa el protocolo y quita barras y rutas", () => {
  expect(normalizarUrl("localhost:3000")).toBe("http://localhost:3000");
  expect(normalizarUrl("  http://localhost:3000/  ")).toBe("http://localhost:3000");
  expect(normalizarUrl("https://mi-juego.onrender.com/algo?x=1")).toBe("https://mi-juego.onrender.com");
});

test("normalizarUrl: rechaza lo que no es una dirección http(s)", () => {
  for (const mala of ["", "   ", null, undefined, 42, {}, "javascript:alert(1)", "ftp://x.com", "file:///etc/passwd", "http://"]) {
    expect(normalizarUrl(mala), String(mala)).toBeNull();
  }
});

// ---------- Flujo normal ----------

test("crear sala: queda en la sala y guarda la sesión", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const { c, almacen } = navegador();
    const r = await c.crearSala({ url, apodo: "  Ana ", meta: 60 });
    expect(r.ok).toBe(true);
    expect(c.estado.conexion).toBe("conectado");
    expect(c.estado.apodo).toBe("Ana"); // el apodo limpio que decidió el servidor
    expect(c.estado.codigo).toMatch(/^[A-Z2-9]{5}$/);
    expect(c.estado.sala.meta).toBe(60);
    expect(c.haySesion()).toBe(true);
    expect(JSON.parse(almacen.getItem("carrera-online-sesion")).codigo).toBe(c.estado.codigo);
  });
});

test("dos navegadores: uno crea, otro se une, los dos ven lo mismo y juegan la carrera", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador().c;
    const beto = navegador().c;
    await ana.crearSala({ url, apodo: "Ana", meta: 100 });
    expect((await beto.unirse({ url, codigo: ana.estado.codigo, apodo: "Beto" })).ok).toBe(true);

    await esperarHasta(() => ana.estado.sala.jugadores.length === 2, "que Ana vea a Beto");
    await ana.listo();
    await beto.listo();
    await esperarHasta(
      () => ana.estado.sala.estado === "terminada" && beto.estado.sala.estado === "terminada",
      "que termine la carrera"
    );
    expect(beto.estado.sala.podio).toEqual(ana.estado.sala.podio);
    expect(Number.isInteger(ana.estado.sala.semilla)).toBe(true);
  });
});

test("errores del servidor llegan como mensaje y no dejan la sala a medias", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const { c } = navegador();
    const r = await c.unirse({ url, codigo: "NOHAY", apodo: "Ana" });
    expect(r.error).toBe("sala-inexistente");
    expect(c.estado.mensaje).toMatch(/sala/i);
    expect(c.estado.sala).toBeNull();
    expect(c.haySesion()).toBe(false);
  });
});

test("servidor apagado: falla con un mensaje claro y sin quedar colgado", async () => {
  const { c } = (() => {
    const c = crearOnline({ crearSocket, almacen: almacenEnMemoria() });
    return { c };
  })();
  const r = await c.crearSala({ url: "http://127.0.0.1:1", apodo: "Ana" });
  expect(r.ok).toBe(false);
  expect(c.estado.conexion).toBe("desconectado");
  expect(c.estado.mensaje).toMatch(/conectar/i);
});

test("dirección inválida: no intenta conectarse", async () => {
  const c = crearOnline({ crearSocket, almacen: almacenEnMemoria() });
  const r = await c.crearSala({ url: "javascript:alert(1)", apodo: "Ana" });
  expect(r.ok).toBe(false);
  expect(c.estado.mensaje).toMatch(/dirección/i);
  expect(c.socket).toBeNull();
});

test("no se puede crear otra sala estando en una", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const { c } = navegador();
    await c.crearSala({ url, apodo: "Ana" });
    const r = await c.crearSala({ url, apodo: "Ana" });
    expect(r.error).toBe("ya-estas-en-sala");
  });
});

test("las acciones de sala sin estar en una sala devuelven error", async () => {
  const c = crearOnline({ crearSocket, almacen: almacenEnMemoria() });
  for (const accion of [() => c.listo(), () => c.configurar(50), () => c.nuevaCarrera()]) {
    expect((await accion()).error).toBe("no-estas-en-sala");
  }
});

test("salir: el controlador se limpia, borra la sesión y avisa a los demás", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador().c;
    const beto = navegador().c;
    await ana.crearSala({ url, apodo: "Ana" });
    await beto.unirse({ url, codigo: ana.estado.codigo, apodo: "Beto" });
    await beto.salir();
    expect(beto.estado.sala).toBeNull();
    expect(beto.haySesion()).toBe(false);
    await esperarHasta(() => ana.estado.sala.jugadores.length === 1, "que Ana vea que Beto se fue");
  });
});

test("revancha: solo el anfitrión, y la sala vuelve a esperar", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador().c;
    const beto = navegador().c;
    await ana.crearSala({ url, apodo: "Ana" });
    await beto.unirse({ url, codigo: ana.estado.codigo, apodo: "Beto" });
    await ana.listo();
    await beto.listo();
    await esperarHasta(() => beto.estado.sala.estado === "terminada", "fin de carrera");
    expect((await beto.nuevaCarrera()).error).toBe("no-es-anfitrion");
    expect((await ana.nuevaCarrera()).ok).toBe(true);
    await esperarHasta(() => beto.estado.sala.estado === "esperando", "volver a la espera");
  });
});

// ---------- Reconexión ----------

test("recargar la página: un controlador nuevo con el mismo almacén vuelve a la sala", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador().c;
    const { c: beto1, almacen } = navegador();
    await ana.crearSala({ url, apodo: "Ana" });
    await beto1.unirse({ url, codigo: ana.estado.codigo, apodo: "Beto" });
    beto1.desconectar(); // se cierra la pestaña

    const { c: beto2 } = navegador(almacen); // la página se vuelve a abrir
    expect(beto2.estado.sala).toBeNull();
    expect(await beto2.restaurar()).toBe(true);
    expect(beto2.estado.apodo).toBe("Beto");
    expect(beto2.estado.sala.codigo).toBe(ana.estado.codigo);
    await esperarHasta(() => ana.estado.sala.jugadores.find((j) => j.apodo === "Beto").conectado, "ver a Beto de vuelta");
  });
});

test("recargar cuando la sala ya no existe: limpia la sesión y avisa", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const { c: ana1, almacen } = navegador();
    await ana1.crearSala({ url, apodo: "Ana" });
    await ana1.salir(); // la sala se borra
    // la sesión vieja "reaparece" como si no se hubiera podido borrar
    almacen.setItem(
      "carrera-online-sesion",
      JSON.stringify({ url, codigo: "ABCDE", jugadorId: "viejo", apodo: "Ana" })
    );
    const { c: ana2 } = navegador(almacen);
    expect(await ana2.restaurar()).toBe(false);
    expect(ana2.haySesion()).toBe(false);
    expect(ana2.estado.mensaje).toMatch(/sala ya no existe/i);
  });
});

test("una sesión guardada corrupta o manipulada se ignora", async () => {
  for (const basura of ["no es json", "null", "42", "[]", '{"url":1}', '{"url":"javascript:x","codigo":"A","jugadorId":"b","apodo":"c"}']) {
    const almacen = almacenEnMemoria();
    almacen.setItem("carrera-online-sesion", basura);
    const c = crearOnline({ crearSocket, almacen });
    expect(c.haySesion(), basura).toBe(false);
    expect(await c.restaurar(), basura).toBe(false);
    expect(c.socket).toBeNull();
  }
});

test("si se corta la conexión, el cliente se reconecta solo y recupera la sala", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador().c;
    const { c: beto, historial } = navegador();
    await ana.crearSala({ url, apodo: "Ana" });
    await beto.unirse({ url, codigo: ana.estado.codigo, apodo: "Beto" });

    beto.socket.io.engine.close(); // se corta el cable (sin cerrar a propósito)
    await esperarHasta(() => historial.some((e) => e.conexion === "desconectado"), "notar la caída");
    await esperarHasta(
      () => beto.estado.conexion === "conectado" && ana.estado.sala.jugadores.find((j) => j.apodo === "Beto").conectado,
      "reconexión automática"
    );
    expect(beto.estado.sala.codigo).toBe(ana.estado.codigo);
  });
});

test("misma persona en otra pestaña: la vieja se queda sin sala y con un aviso", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const { c: pestana1, almacen } = navegador();
    await pestana1.crearSala({ url, apodo: "Ana" });
    const { c: pestana2 } = navegador(almacen); // copia de la sesión (otra pestaña)
    expect(await pestana2.restaurar()).toBe(true);
    await esperarHasta(() => pestana1.estado.sala === null, "que la pestaña vieja pierda la sala");
    expect(pestana1.estado.mensaje).toMatch(/otra pestaña/i);
    expect(pestana2.estado.sala).not.toBeNull();
  });
});

test("el id secreto de otro jugador nunca aparece en lo que recibe el cliente", async () => {
  await conServidor({}, async ({ url, navegador }) => {
    const ana = navegador();
    const beto = navegador();
    await ana.c.crearSala({ url, apodo: "Ana" });
    await beto.c.unirse({ url, codigo: ana.c.estado.codigo, apodo: "Beto" });
    await ana.c.listo();
    await beto.c.listo();
    await esperarHasta(() => ana.c.estado.sala.estado === "terminada", "fin");
    const idBeto = JSON.parse(beto.almacen.getItem("carrera-online-sesion")).jugadorId;
    expect(JSON.stringify(ana.historial)).not.toContain(idBeto);
  });
});
