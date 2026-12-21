// Pruebas del multijugador de punta a punta: un servidor real y varios clientes
// Socket.IO reales (como si fueran navegadores distintos).

import { test, expect } from "vitest";
import { io as clienteSocket } from "socket.io-client";
import { crearServidor } from "../servidor/app.js";
import { mulberry32 } from "../src/azar.js";
import { LIMITES, crearCarrera, jugarRonda, calcularPodio } from "../src/motor.js";

// ---------- Ayudas ----------

// Tiempos cortos para que los tests sean rápidos.
const RAPIDO = { msPorRonda: 5, msAntesDeLargar: 0, intervaloLimpiezaMs: 10, toleranciaMs: 60_000 };

// Conecta un cliente que va anotando todo lo que le llega.
function conectar(url) {
  const socket = clienteSocket(url, { transports: ["websocket"], forceNew: true });
  socket.estados = [];
  socket.fines = [];
  socket.errores = [];
  socket.on("estado", (e) => socket.estados.push(e));
  socket.on("fin", (f) => socket.fines.push(f));
  socket.on("error", (e) => socket.errores.push(e));
  return new Promise((resolver, rechazar) => {
    socket.once("connect", () => resolver(socket));
    socket.once("connect_error", rechazar);
  });
}

// Manda un mensaje y espera la respuesta (ack).
const pedir = (socket, evento, datos) => new Promise((resolver) => socket.emit(evento, datos, resolver));

async function esperarHasta(condicion, descripcion = "la condición", ms = 4000) {
  const limite = Date.now() + ms;
  while (Date.now() < limite) {
    if (condicion()) return;
    await new Promise((r) => setTimeout(r, 5));
  }
  throw new Error(`Se agotó el tiempo esperando: ${descripcion}`);
}

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// Levanta un servidor, corre la prueba y siempre limpia al final.
async function conServidor(opciones, prueba) {
  const servidor = crearServidor({ origenes: ["http://localhost:8000"], ...RAPIDO, ...opciones });
  const puerto = await servidor.iniciar(0);
  const url = `http://127.0.0.1:${puerto}`;
  const abiertos = [];
  const nuevoCliente = async () => {
    const s = await conectar(url);
    abiertos.push(s);
    return s;
  };
  try {
    await prueba({ servidor, url, cliente: nuevoCliente });
  } finally {
    abiertos.forEach((s) => s.close());
    await servidor.cerrar();
  }
}

// Ana crea la sala y Beto se une. Devuelve todo lo necesario para seguir.
async function salaDeDos(cliente, meta = 100) {
  const a = await cliente();
  const b = await cliente();
  const creada = await pedir(a, "crear-sala", { apodo: "Ana", meta });
  const unido = await pedir(b, "unirse", { codigo: creada.codigo, apodo: "Beto" });
  return { a, b, codigo: creada.codigo, idA: creada.jugadorId, idB: unido.jugadorId };
}

// El podio que debería salir con esa semilla, calculado directo con el motor.
function podioEsperado(nombres, meta, semilla) {
  const azar = mulberry32(semilla);
  let carrera = crearCarrera({ nombres, meta });
  while (!carrera.terminada) carrera = jugarRonda(carrera, azar);
  return calcularPodio(carrera).map(({ puesto, jugador }) => ({
    puesto,
    nombre: jugador.nombre,
    puntos: jugador.puntos,
    llegada: jugador.llegada,
  }));
}

// ---------- Crear sala y unirse ----------

test("crear-sala: devuelve el código, el id secreto y la sala con el creador como anfitrión", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    const r = await pedir(a, "crear-sala", { apodo: "Ana", meta: 60 });
    expect(r.ok).toBe(true);
    expect(r.codigo).toMatch(/^[A-Z2-9]{5}$/);
    expect(typeof r.jugadorId).toBe("string");
    expect(r.sala.estado).toBe("esperando");
    expect(r.sala.meta).toBe(60);
    expect(r.sala.jugadores).toEqual([{ apodo: "Ana", listo: false, conectado: true, anfitrion: true }]);
  });
});

test("unirse: los dos reciben el estado con los dos jugadores, y el id de cada uno es distinto", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b, idA, idB } = await salaDeDos(cliente);
    expect(idA).not.toBe(idB);
    await esperarHasta(() => a.estados.at(-1)?.jugadores.length === 2, "que Ana vea a Beto");
    await esperarHasta(() => b.estados.at(-1)?.jugadores.length === 2, "que Beto se vea en la sala");
    expect(a.estados.at(-1).jugadores.map((j) => j.apodo)).toEqual(["Ana", "Beto"]);
  });
});

test("errores por la función de respuesta: sala inexistente, apodo repetido, apodo inválido", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { codigo, b } = await salaDeDos(cliente);
    const c = await cliente();
    expect((await pedir(c, "unirse", { codigo: "NOHAY", apodo: "Cami" })).error).toBe("sala-inexistente");
    expect((await pedir(c, "unirse", { codigo, apodo: "beto" })).error).toBe("apodo-repetido");
    expect((await pedir(c, "unirse", { codigo, apodo: "   " })).error).toBe("apodo-invalido");
    expect((await pedir(c, "unirse", { codigo, apodo: "Cami" })).ok).toBe(true);
    expect(b.connected).toBe(true);
  });
});

test("sin función de respuesta, el error llega por el evento 'error'", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    a.emit("unirse", { codigo: "NOHAY", apodo: "Ana" });
    await esperarHasta(() => a.errores.length === 1, "el evento error");
    expect(a.errores[0].error).toBe("sala-inexistente");
    expect(typeof a.errores[0].mensaje).toBe("string");
  });
});

test("datos basura no tumban el servidor", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    for (const basura of [null, undefined, "texto", 42, [], [1, 2], true, { apodo: { x: 1 } }, { apodo: 5 }]) {
      for (const evento of ["crear-sala", "unirse", "reconectar", "listo", "configurar", "nueva-carrera", "salir"]) {
        const r = await pedir(a, evento, basura);
        expect(r.ok, `${evento} con ${JSON.stringify(basura)}`).toBe(false);
      }
    }
    const pong = await new Promise((resolver) => a.emit("ping", resolver));
    expect(pong.pong).toBe(true); // sigue vivo
  });
});

test("un cliente no puede estar en dos salas a la vez", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    await pedir(a, "crear-sala", { apodo: "Ana" });
    expect((await pedir(a, "crear-sala", { apodo: "Ana2" })).error).toBe("ya-estas-en-sala");
    expect((await pedir(a, "unirse", { codigo: "XXXXX", apodo: "Ana3" })).error).toBe("ya-estas-en-sala");
  });
});

test("los mensajes que necesitan sala fallan si no se entró a ninguna", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    for (const evento of ["listo", "configurar", "nueva-carrera", "salir"]) {
      expect((await pedir(a, evento, { meta: 50 })).error, evento).toBe("no-estas-en-sala");
    }
  });
});

test("sala llena: el noveno jugador no entra", async () => {
  await conServidor({}, async ({ cliente }) => {
    const anfitrion = await cliente();
    const { codigo } = await pedir(anfitrion, "crear-sala", { apodo: "J1" });
    for (let i = 2; i <= LIMITES.jugadoresMax; i++) {
      const c = await cliente();
      expect((await pedir(c, "unirse", { codigo, apodo: `J${i}` })).ok).toBe(true);
    }
    const sobrante = await cliente();
    expect((await pedir(sobrante, "unirse", { codigo, apodo: "Sobrante" })).error).toBe("sala-llena");
  });
});

// ---------- La carrera ----------

test("carrera completa: arranca sola, el servidor tira los números y todos reciben el mismo final", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente, 100);
    await pedir(a, "listo", {});
    expect(a.estados.some((e) => e.estado === "corriendo")).toBe(false); // falta Beto
    await pedir(b, "listo", {});
    await esperarHasta(() => a.fines.length === 1 && b.fines.length === 1, "que termine la carrera");

    // Las rondas llegan en orden, de a una, empezando en 0.
    const rondas = a.estados.filter((e) => e.carrera).map((e) => e.carrera.ronda);
    expect(rondas[0]).toBe(0);
    rondas.forEach((r, i) => expect(r).toBe(i));

    // Durante la carrera la semilla es secreta; en 'fin' se revela.
    const antesDelFin = a.estados.filter((e) => e.estado !== "terminada");
    expect(antesDelFin.every((e) => e.semilla === null)).toBe(true);
    expect(a.estados.at(-1).estado).toBe("terminada");
    const { semilla, podio, rondas: total } = a.fines[0];
    expect(Number.isInteger(semilla)).toBe(true);
    expect(total).toBe(rondas.at(-1));

    // Los dos clientes ven exactamente lo mismo.
    expect(b.fines[0]).toEqual(a.fines[0]);

    // Y es lo que da el motor con esa semilla (el servidor no inventó nada).
    expect(podio).toEqual(podioEsperado(["Ana", "Beto"], 100, semilla));

    // Nunca viaja el id secreto de otro jugador.
    expect(JSON.stringify(a.estados) + JSON.stringify(a.fines)).not.toContain(idB);
    expect(codigo).toBeTruthy();
  });
});

test("una sola persona lista no alcanza para arrancar", async () => {
  await conServidor({}, async ({ cliente, servidor }) => {
    const a = await cliente();
    const { codigo } = await pedir(a, "crear-sala", { apodo: "Ana" });
    await pedir(a, "listo", {});
    await pausa(80);
    expect(servidor.salas.obtener(codigo).estado).toBe("esperando");
    expect(a.fines).toHaveLength(0);
  });
});

test("listo: se puede desmarcar", async () => {
  await conServidor({}, async ({ cliente, servidor }) => {
    const { a, b, codigo } = await salaDeDos(cliente);
    await pedir(a, "listo", {});
    await pedir(a, "listo", { listo: false });
    await pedir(b, "listo", {});
    await pausa(80);
    expect(servidor.salas.obtener(codigo).estado).toBe("esperando"); // Ana ya no estaba lista
  });
});

test("a una carrera empezada no se puede entrar", async () => {
  await conServidor({ msPorRonda: 50 }, async ({ cliente }) => {
    const { a, b, codigo } = await salaDeDos(cliente, 300);
    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.estados.some((e) => e.estado === "corriendo"), "que arranque");
    const c = await cliente();
    expect((await pedir(c, "unirse", { codigo, apodo: "Tarde" })).error).toBe("ya-empezo");
  });
});

test("cada sala recibe solo lo suyo", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b } = await salaDeDos(cliente);
    const c = await cliente();
    await pedir(c, "crear-sala", { apodo: "Cami" }); // otra sala, esperando
    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.fines.length === 1, "que termine la carrera de la sala 1");
    await pausa(30);
    expect(c.estados).toHaveLength(0);
    expect(c.fines).toHaveLength(0);
  });
});

test("revancha: solo el anfitrión, y se puede correr otra carrera con los mismos jugadores", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b } = await salaDeDos(cliente);
    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.fines.length === 1, "la primera carrera");

    expect((await pedir(b, "nueva-carrera", {})).error).toBe("no-es-anfitrion");
    expect((await pedir(a, "nueva-carrera", {})).ok).toBe(true);
    await esperarHasta(() => a.estados.at(-1).estado === "esperando", "volver a esperar");
    expect(a.estados.at(-1).jugadores.every((j) => !j.listo)).toBe(true);
    expect(a.estados.at(-1).podio).toEqual([]);

    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.fines.length === 2 && b.fines.length === 2, "la segunda carrera");
    expect(a.fines[1].podio).toEqual(podioEsperado(["Ana", "Beto"], 100, a.fines[1].semilla));
  });
});

// ---------- Configurar y salir ----------

test("configurar: solo el anfitrión, avisa a todos y todos vuelven a 'no listo'", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b } = await salaDeDos(cliente);
    await pedir(b, "listo", {});
    expect((await pedir(b, "configurar", { meta: 50 })).error).toBe("no-es-anfitrion");
    expect((await pedir(a, "configurar", { meta: 3 })).error).toBe("meta-invalida");
    expect((await pedir(a, "configurar", { meta: 50 })).ok).toBe(true);
    await esperarHasta(() => b.estados.at(-1).meta === 50, "que Beto vea la meta nueva");
    expect(b.estados.at(-1).jugadores.every((j) => !j.listo)).toBe(true);
  });
});

test("salir: avisa a los demás, el anfitrión pasa al siguiente y se puede crear otra sala", async () => {
  await conServidor({}, async ({ cliente, servidor }) => {
    const { a, b } = await salaDeDos(cliente);
    expect((await pedir(a, "salir", {})).ok).toBe(true);
    await esperarHasta(() => b.estados.at(-1)?.jugadores.length === 1, "que Beto vea que Ana se fue");
    expect(b.estados.at(-1).jugadores).toEqual([{ apodo: "Beto", listo: false, conectado: true, anfitrion: true }]);

    // Ana ya no está en ninguna sala: no puede actuar, pero sí crear una nueva.
    expect((await pedir(a, "listo", {})).error).toBe("no-estas-en-sala");
    expect((await pedir(a, "crear-sala", { apodo: "Ana" })).ok).toBe(true);
    expect(servidor.salas.cantidad()).toBe(2);
  });
});

test("cuando sale el último, la sala se borra", async () => {
  await conServidor({}, async ({ cliente, servidor }) => {
    const a = await cliente();
    const { codigo } = await pedir(a, "crear-sala", { apodo: "Ana" });
    await pedir(a, "salir", {});
    expect(servidor.salas.obtener(codigo)).toBeNull();
    expect(servidor.salas.cantidad()).toBe(0);
  });
});

// ---------- Desconexión y reconexión ----------

test("si alguien se desconecta, los demás lo ven; con su id puede volver", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente);
    b.close();
    await esperarHasta(() => a.estados.at(-1)?.jugadores.find((j) => j.apodo === "Beto")?.conectado === false, "ver a Beto desconectado");

    const b2 = await cliente();
    const r = await pedir(b2, "reconectar", { codigo, jugadorId: idB });
    expect(r.ok).toBe(true);
    expect(r.apodo).toBe("Beto");
    await esperarHasta(() => a.estados.at(-1).jugadores.find((j) => j.apodo === "Beto").conectado === true, "ver a Beto de vuelta");
  });
});

test("reconectar con un id inventado o de otra sala falla", async () => {
  await conServidor({}, async ({ cliente }) => {
    const { codigo, idA } = await salaDeDos(cliente);
    const otro = await cliente();
    const otraSala = await pedir(otro, "crear-sala", { apodo: "Zoe" });
    const intruso = await cliente();
    expect((await pedir(intruso, "reconectar", { codigo, jugadorId: "inventado" })).error).toBe("jugador-inexistente");
    expect((await pedir(intruso, "reconectar", { codigo: otraSala.codigo, jugadorId: idA })).error).toBe("jugador-inexistente");
    expect((await pedir(intruso, "reconectar", { codigo: "NOHAY", jugadorId: idA })).error).toBe("sala-inexistente");
  });
});

test("alguien que se cae en plena carrera vuelve y recibe el final", async () => {
  await conServidor({ msPorRonda: 15 }, async ({ cliente }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente, 300);
    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.estados.some((e) => e.carrera?.ronda >= 3), "unas rondas de carrera");

    b.close();
    await esperarHasta(() => a.estados.at(-1).jugadores.find((j) => j.apodo === "Beto").conectado === false, "ver la caída");
    expect(a.fines).toHaveLength(0); // la carrera sigue sin él

    const b2 = await cliente();
    const r = await pedir(b2, "reconectar", { codigo, jugadorId: idB });
    expect(r.ok).toBe(true);
    expect(r.sala.estado).toBe("corriendo");
    expect(r.sala.carrera.ronda).toBeGreaterThanOrEqual(3);

    await esperarHasta(() => b2.fines.length === 1 && a.fines.length === 1, "que termine");
    expect(b2.fines[0]).toEqual(a.fines[0]);
    expect(b2.fines[0].podio).toEqual(podioEsperado(["Ana", "Beto"], 300, a.fines[0].semilla));
  });
});

test("misma persona en otra pestaña: la vieja queda desplazada y su cierre no la desconecta", async () => {
  await conServidor({}, async ({ cliente, servidor }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente);
    const b2 = await cliente(); // "otra pestaña" de Beto
    const r = await pedir(b2, "reconectar", { codigo, jugadorId: idB });
    expect(r.ok).toBe(true);

    await esperarHasta(() => b.errores.some((e) => e.error === "sesion-reemplazada"), "aviso a la pestaña vieja");
    expect((await pedir(b, "listo", {})).error).toBe("no-estas-en-sala"); // la vieja ya no manda

    b.close(); // se cierra la pestaña vieja
    await pausa(80);
    const beto = servidor.salas.obtener(codigo).jugadores.find((j) => j.apodo === "Beto");
    expect(beto.conectado).toBe(true); // sigue conectado por la pestaña nueva
    expect(a.estados.at(-1).jugadores.find((j) => j.apodo === "Beto").conectado).toBe(true);

    expect((await pedir(b2, "listo", {})).ok).toBe(true); // y la nueva sí puede actuar
  });
});

test("en la espera, quien no vuelve a tiempo es sacado y su apodo queda libre", async () => {
  await conServidor({ toleranciaMs: 40 }, async ({ cliente }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente);
    b.close();
    await esperarHasta(() => a.estados.at(-1)?.jugadores.length === 1, "que expulsen a Beto");

    const intruso = await cliente();
    expect((await pedir(intruso, "reconectar", { codigo, jugadorId: idB })).error).toBe("jugador-inexistente");
    expect((await pedir(intruso, "unirse", { codigo, apodo: "Beto" })).ok).toBe(true);
  });
});

test("volver dentro de la tolerancia evita que lo saquen", async () => {
  await conServidor({ toleranciaMs: 300 }, async ({ cliente, servidor }) => {
    const { a, b, codigo, idB } = await salaDeDos(cliente);
    b.close();
    await esperarHasta(() => a.estados.at(-1).jugadores.find((j) => j.apodo === "Beto").conectado === false, "la caída");
    const b2 = await cliente();
    expect((await pedir(b2, "reconectar", { codigo, jugadorId: idB })).ok).toBe(true);
    await pausa(450); // más que la tolerancia
    expect(servidor.salas.obtener(codigo).jugadores).toHaveLength(2);
  });
});

test("si se van todos de una carrera, la sala se borra y se frena el temporizador", async () => {
  await conServidor({ msPorRonda: 10, toleranciaMs: 40 }, async ({ cliente, servidor }) => {
    const { a, b, codigo } = await salaDeDos(cliente, 500);
    await pedir(a, "listo", {});
    await pedir(b, "listo", {});
    await esperarHasta(() => a.estados.some((e) => e.carrera?.ronda >= 2), "carrera en marcha");
    a.close();
    b.close();
    await esperarHasta(() => servidor.salas.obtener(codigo) === null, "que se borre la sala");
    expect(servidor.salas.cantidad()).toBe(0);
  });
});

// ---------- Defensas ----------

test("un mensaje enorme corta la conexión de quien lo manda (tope de tamaño)", async () => {
  await conServidor({}, async ({ cliente }) => {
    const a = await cliente();
    const cerrada = new Promise((resolver) => a.once("disconnect", resolver));
    a.emit("crear-sala", { apodo: "x".repeat(50_000) });
    await Promise.race([cerrada, pausa(3000).then(() => Promise.reject(new Error("no se cortó la conexión")))]);
    expect(a.connected).toBe(false);
  });
});

test("el servidor sigue andando después de cerrar todos los clientes", async () => {
  await conServidor({}, async ({ cliente, url }) => {
    const { a, b } = await salaDeDos(cliente);
    a.close();
    b.close();
    await pausa(50);
    const respuesta = await fetch(`${url}/salud`);
    expect(respuesta.status).toBe(200);
  });
});
