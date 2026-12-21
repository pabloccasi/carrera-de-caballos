// main.js — pegamento. Crea el motor, el azar y la pantalla y los conecta.
// Acá vive el estado de la partida; las reglas siguen estando en motor.js.

import { mulberry32, semillaAleatoria } from "./azar.js";
import { almacenSeguro } from "./almacen.js";
import { crearOnline } from "./online.js";
import { crearSonido } from "./sonido.js";
import { crearHistorial, armarRegistro, ganadores } from "./historial.js";
import { calcularEstadisticas } from "./estadisticas.js";
import { crearBilletera, validarApuesta, describirResultado } from "./apuestas.js";
import { LIMITES, crearCarrera, jugarRonda, calcularPodio, validarConfig } from "./motor.js";
import {
  mostrarPantalla,
  mostrarSilencio,
  dibujarCamposNombres,
  leerConfig,
  cargarConfig,
  dibujarHistorial,
  dibujarEstadisticas,
  mostrarErrores,
  mostrarSaldo,
  actualizarOpcionesApuesta,
  bloquearApuesta,
  mostrarApuestaEnCurso,
  mostrarResultadoApuesta,
  prepararPista,
  fijarDuracion,
  dibujarCarrera,
  mostrarPodio,
  actualizarBotones,
  dibujarOnline,
  leerEntradaOnline,
  cargarEntradaOnline,
  leerMetaDeSala,
  ponerMetaDeSala,
  modoCarrera,
} from "./pantalla.js";

// Velocidad 1 (lenta) a 5 (rápida) => milisegundos entre rondas.
const MS_POR_VELOCIDAD = { 1: 1500, 2: 1000, 3: 600, 4: 300, 5: 150 };

// Duración de la animación de cada avance (ms).
const DURACION_MANUAL_MS = 450;
const DURACION_MAX_MS = 600;

const sonido = crearSonido();
const historial = crearHistorial();
const billetera = crearBilletera();

let carrera = null;
let azar = null;
let semilla = null;
let temporizador = null;
let velocidadElegida = 3;
let apuestaActual = null; // { monto, indice, nombre } mientras dura la carrera

const $ = (id) => document.getElementById(id);

function refrescar() {
  const podio = calcularPodio(carrera);
  dibujarCarrera(carrera, podio, semilla);
  mostrarPodio(carrera.terminada ? podio : []);
  actualizarBotones({ terminada: carrera.terminada, auto: temporizador !== null });
}

// Convierte los registros guardados en textos listos para mostrar.
function mostrarHistorial() {
  const medallas = { 1: "🥇", 2: "🥈", 3: "🥉" };
  dibujarHistorial(
    historial.listar().map((r) => ({
      fecha: new Date(r.fecha).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" }),
      resumen: `${ganadores(r).join(" y ")} ${ganadores(r).length > 1 ? "empataron" : "ganó"} · ${r.nombres.length} jugadores · meta ${r.meta} · ${r.rondas} rondas`,
      podio: r.podio
        .filter((p) => p.puesto <= 3)
        .map((p) => `${medallas[p.puesto]} ${p.nombre} (${p.puntos})`)
        .join("  "),
      semilla: r.semilla,
    }))
  );
}

function proximaRonda() {
  const yaEstabaTerminada = carrera.terminada;
  carrera = jugarRonda(carrera, azar);
  sonido.sonarAvance();
  // ¿Alguien cruzó la meta justo en esta ronda?
  if (carrera.jugadores.some((j) => j.llegada === carrera.ronda)) sonido.sonarLlegada();
  if (carrera.terminada) detenerAuto();
  // Se guarda una sola vez, justo en la ronda en que termina.
  if (carrera.terminada && !yaEstabaTerminada) {
    historial.agregar(armarRegistro({ carrera, podio: calcularPodio(carrera), semilla }));
    mostrarHistorial();
    liquidarApuesta();
  }
  refrescar();
}

// Cobra o pierde la apuesta según el puesto en que terminó el caballo elegido.
function liquidarApuesta() {
  if (!apuestaActual) return;
  const { monto, indice, nombre } = apuestaActual;
  const puesto = calcularPodio(carrera).find((p) => p.jugador.id === indice).puesto;
  const r = billetera.liquidar({ monto, puesto, cantidadJugadores: carrera.jugadores.length });
  mostrarResultadoApuesta(
    describirResultado({ nombre, monto, puesto, pago: r.pago, saldo: r.saldo, reiniciado: r.reiniciado })
  );
  mostrarSaldo(r.saldo);
  apuestaActual = null;
}

function detenerAuto() {
  clearInterval(temporizador);
  temporizador = null;
}

function alternarAuto() {
  if (temporizador !== null) {
    detenerAuto();
    fijarDuracion(DURACION_MANUAL_MS);
  } else {
    const ms = MS_POR_VELOCIDAD[velocidadElegida];
    fijarDuracion(Math.min(ms * 0.8, DURACION_MAX_MS)); // que termine antes de la próxima ronda
    temporizador = setInterval(proximaRonda, ms);
  }
  refrescar();
}

function largar(evento) {
  evento.preventDefault();
  const config = leerConfig();

  const resultado = validarConfig({ nombres: config.nombres, meta: config.meta });
  const errores = [...resultado.errores];
  if (
    config.semilla !== null &&
    (!Number.isInteger(config.semilla) || config.semilla < 0)
  ) {
    errores.push("La semilla tiene que ser un número entero positivo.");
  }
  // Con semilla fija no se apuesta (se sabría el resultado repitiendo la carrera).
  const quiereApostar = config.semilla === null && config.apuesta.monto !== 0;
  if (quiereApostar) {
    errores.push(
      ...validarApuesta({
        monto: config.apuesta.monto,
        saldo: billetera.saldo,
        indice: config.apuesta.indice,
        cantidadJugadores: config.nombres.length,
      }).errores
    );
  }
  mostrarErrores(errores);
  if (errores.length > 0) return;

  semilla = config.semilla ?? semillaAleatoria();
  azar = mulberry32(semilla);
  velocidadElegida = config.velocidad;
  carrera = crearCarrera({ nombres: config.nombres, meta: config.meta });

  // La apuesta se descuenta ahora; se cobra (o se pierde) al terminar.
  apuestaActual = null;
  if (quiereApostar) {
    billetera.apostar(config.apuesta.monto);
    apuestaActual = {
      monto: config.apuesta.monto,
      indice: config.apuesta.indice,
      nombre: carrera.jugadores[config.apuesta.indice].nombre,
    };
  }
  mostrarSaldo(billetera.saldo);
  mostrarApuestaEnCurso(
    apuestaActual ? `Apuesta: ${apuestaActual.monto} fichas a ${apuestaActual.nombre}` : null
  );
  mostrarResultadoApuesta(null);

  modoCarrera("solo");
  mostrarPantalla("carrera");
  sonido.sonarLargada(); // sale de un clic, así que el navegador deja sonar
  prepararPista(carrera);
  fijarDuracion(DURACION_MANUAL_MS);
  refrescar();
}

function nuevaCarrera() {
  if (
    apuestaActual &&
    !confirm(`Si salís ahora perdés la apuesta de ${apuestaActual.monto} fichas. ¿Salir igual?`)
  ) {
    return;
  }
  apuestaActual = null;
  detenerAuto();
  mostrarPantalla("config");
}

// ---------- Jugar online ----------

const SERVIDOR_POR_DEFECTO = "http://localhost:3000";
const preferencias = almacenSeguro(); // dirección y apodo: se recuerdan entre visitas

// El cliente de Socket.IO está copiado en vendor/ y se carga recién al jugar online.
async function crearSocketNavegador(url) {
  const { io } = await import("../vendor/socket.io.esm.min.js");
  return io(url);
}

let modoOnline = false; // true mientras la persona está en el flujo online
let carreraOnlinePreparada = false;
let ultimaRondaOnline = 0;

const online = crearOnline({
  crearSocket: crearSocketNavegador,
  almacen: almacenSeguro("sessionStorage"), // por pestaña: dos pestañas = dos jugadores
  alCambiar: (estado) => alCambiarOnline(estado),
});

function alCambiarOnline({ sala, apodo, codigo }) {
  dibujarOnline(online.estado);
  if (!modoOnline) return;

  if (!sala || sala.estado === "esperando") {
    carreraOnlinePreparada = false;
    ultimaRondaOnline = 0;
    if (sala) ponerMetaDeSala(sala.meta);
    mostrarPantalla("online");
    return;
  }

  // Hay carrera en marcha o terminada. El servidor manda nombres, no ids:
  // el id para la pista es la posición en la lista.
  const jugadores = sala.carrera.jugadores.map((j, i) => ({ id: i, ...j }));
  const vista = { ronda: sala.carrera.ronda, meta: sala.carrera.meta, jugadores };
  const podio = sala.podio.map((p) => ({
    puesto: p.puesto,
    jugador: { ...p, id: jugadores.findIndex((j) => j.nombre === p.nombre) },
  }));

  if (!carreraOnlinePreparada) {
    carreraOnlinePreparada = true;
    ultimaRondaOnline = sala.carrera.ronda;
    prepararPista(vista);
    fijarDuracion(DURACION_MAX_MS);
    mostrarPantalla("carrera");
    sonido.sonarLargada();
  } else if (sala.carrera.ronda > ultimaRondaOnline) {
    ultimaRondaOnline = sala.carrera.ronda;
    sonido.sonarAvance();
    if (jugadores.some((j) => j.llegada === sala.carrera.ronda)) sonido.sonarLlegada();
  }

  const yo = sala.jugadores.find((j) => j.apodo === apodo);
  modoCarrera("online", { esAnfitrion: Boolean(yo?.anfitrion), terminada: sala.estado === "terminada", codigo });
  dibujarCarrera(vista, podio, sala.semilla);
  mostrarPodio(sala.estado === "terminada" ? podio : []);
}

function abrirOnline() {
  modoOnline = true;
  cargarEntradaOnline({
    url: preferencias.getItem("carrera-online-url") ?? SERVIDOR_POR_DEFECTO,
    apodo: preferencias.getItem("carrera-online-apodo") ?? "",
    meta: LIMITES.metaPorDefecto,
  });
  $("online-meta").min = $("sala-meta-input").min = LIMITES.metaMin;
  $("online-meta").max = $("sala-meta-input").max = LIMITES.metaMax;
  dibujarOnline(online.estado);
  mostrarPantalla("online");
}

function recordarEntrada({ url, apodo }) {
  preferencias.setItem("carrera-online-url", url);
  preferencias.setItem("carrera-online-apodo", apodo);
}

async function crearSalaOnline(evento) {
  evento.preventDefault();
  const datos = leerEntradaOnline();
  const r = await online.crearSala(datos);
  if (r.ok) recordarEntrada(datos);
}

async function unirseOnline(evento) {
  evento.preventDefault();
  const datos = leerEntradaOnline();
  const r = await online.unirse(datos);
  if (r.ok) recordarEntrada(datos);
}

async function salirDeLaSalaOnline() {
  const enCarrera = online.estado.sala?.estado === "corriendo";
  if (enCarrera && !confirm("La carrera está en marcha. Si salís, dejás de participar. ¿Salir igual?")) return;
  await online.salir();
}

async function volverDeOnline() {
  await online.salir();
  online.desconectar();
  modoOnline = false;
  mostrarPantalla("config");
}

// ---------- Inicio ----------

const selector = $("cantidad");
for (let n = LIMITES.jugadoresMin; n <= LIMITES.jugadoresMax; n++) {
  selector.append(new Option(String(n), String(n)));
}
selector.value = "4";
dibujarCamposNombres(4);

$("meta").min = LIMITES.metaMin;
$("meta").max = LIMITES.metaMax;
$("meta").value = LIMITES.metaPorDefecto;

selector.addEventListener("change", () => {
  dibujarCamposNombres(Number(selector.value));
  actualizarOpcionesApuesta();
});
$("nombres").addEventListener("input", actualizarOpcionesApuesta);
$("semilla").addEventListener("input", () => bloquearApuesta($("semilla").value.trim() !== ""));
$("form-config").addEventListener("submit", largar);
$("btn-proxima").addEventListener("click", proximaRonda);
$("btn-auto").addEventListener("click", alternarAuto);
$("btn-nueva").addEventListener("click", nuevaCarrera);
$("lista-historial").addEventListener("click", (evento) => {
  const boton = evento.target.closest("button[data-indice]");
  if (!boton) return;
  const registro = historial.listar()[Number(boton.dataset.indice)];
  if (registro) {
    cargarConfig(registro);
    window.scrollTo({ top: 0 });
  }
});
$("btn-borrar-historial").addEventListener("click", () => {
  if (confirm("¿Borrar todo el historial? No se puede deshacer.")) {
    historial.borrar();
    mostrarHistorial();
  }
});
$("btn-estadisticas").addEventListener("click", () => {
  dibujarEstadisticas(calcularEstadisticas(historial.listar()));
  mostrarPantalla("estadisticas");
  window.scrollTo({ top: 0 });
});
$("btn-volver-stats").addEventListener("click", () => mostrarPantalla("config"));
$("btn-online").addEventListener("click", abrirOnline);
$("form-crear-sala").addEventListener("submit", crearSalaOnline);
$("form-unirse").addEventListener("submit", unirseOnline);
$("form-meta").addEventListener("submit", (evento) => {
  evento.preventDefault();
  online.configurar(leerMetaDeSala());
});
$("btn-listo").addEventListener("click", () => {
  const yo = online.estado.sala?.jugadores.find((j) => j.apodo === online.estado.apodo);
  online.listo(!yo?.listo);
});
$("btn-revancha").addEventListener("click", () => online.nuevaCarrera());
$("btn-salir-carrera").addEventListener("click", salirDeLaSalaOnline);
$("btn-volver-online").addEventListener("click", volverDeOnline);
$("btn-silencio").addEventListener("click", () => {
  mostrarSilencio(sonido.alternarSilencio());
  sonido.sonarAvance(); // se escucha solo si se acaba de reactivar
});

mostrarSilencio(sonido.silenciado);
mostrarSaldo(billetera.saldo);
actualizarOpcionesApuesta();
mostrarPantalla("config");
mostrarHistorial();

// Si se recargó la página estando en una sala, se vuelve a ella.
if (online.haySesion()) {
  abrirOnline();
  online.restaurar();
}
