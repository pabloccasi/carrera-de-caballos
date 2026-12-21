// main.js — pegamento. Crea el motor, el azar y la pantalla y los conecta.
// Acá vive el estado de la partida; las reglas siguen estando en motor.js.

import { mulberry32, semillaAleatoria } from "./azar.js";
import { crearSonido } from "./sonido.js";
import { crearHistorial, armarRegistro, ganadores } from "./historial.js";
import { calcularEstadisticas } from "./estadisticas.js";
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
  prepararPista,
  fijarDuracion,
  dibujarCarrera,
  mostrarPodio,
  actualizarBotones,
} from "./pantalla.js";

// Velocidad 1 (lenta) a 5 (rápida) => milisegundos entre rondas.
const MS_POR_VELOCIDAD = { 1: 1500, 2: 1000, 3: 600, 4: 300, 5: 150 };

// Duración de la animación de cada avance (ms).
const DURACION_MANUAL_MS = 450;
const DURACION_MAX_MS = 600;

const sonido = crearSonido();
const historial = crearHistorial();

let carrera = null;
let azar = null;
let semilla = null;
let temporizador = null;
let velocidadElegida = 3;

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
  }
  refrescar();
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
  mostrarErrores(errores);
  if (errores.length > 0) return;

  semilla = config.semilla ?? semillaAleatoria();
  azar = mulberry32(semilla);
  velocidadElegida = config.velocidad;
  carrera = crearCarrera({ nombres: config.nombres, meta: config.meta });

  mostrarPantalla("carrera");
  sonido.sonarLargada(); // sale de un clic, así que el navegador deja sonar
  prepararPista(carrera);
  fijarDuracion(DURACION_MANUAL_MS);
  refrescar();
}

function nuevaCarrera() {
  detenerAuto();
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

selector.addEventListener("change", () => dibujarCamposNombres(Number(selector.value)));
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
$("btn-silencio").addEventListener("click", () => {
  mostrarSilencio(sonido.alternarSilencio());
  sonido.sonarAvance(); // se escucha solo si se acaba de reactivar
});

mostrarSilencio(sonido.silenciado);
mostrarPantalla("config");
mostrarHistorial();
