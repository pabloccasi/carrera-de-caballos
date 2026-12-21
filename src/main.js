// main.js — pegamento. Crea el motor, el azar y la pantalla y los conecta.
// Acá vive el estado de la partida; las reglas siguen estando en motor.js.

import { mulberry32, semillaAleatoria } from "./azar.js";
import { LIMITES, crearCarrera, jugarRonda, calcularPodio, validarConfig } from "./motor.js";
import {
  mostrarPantalla,
  dibujarCamposNombres,
  leerConfig,
  mostrarErrores,
  dibujarCarrera,
  mostrarPodio,
  actualizarBotones,
} from "./pantalla.js";

// Velocidad 1 (lenta) a 5 (rápida) => milisegundos entre rondas.
const MS_POR_VELOCIDAD = { 1: 1500, 2: 1000, 3: 600, 4: 300, 5: 150 };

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

function proximaRonda() {
  carrera = jugarRonda(carrera, azar);
  if (carrera.terminada) detenerAuto();
  refrescar();
}

function detenerAuto() {
  clearInterval(temporizador);
  temporizador = null;
}

function alternarAuto() {
  if (temporizador !== null) {
    detenerAuto();
  } else {
    temporizador = setInterval(proximaRonda, MS_POR_VELOCIDAD[velocidadElegida]);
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

mostrarPantalla("config");
