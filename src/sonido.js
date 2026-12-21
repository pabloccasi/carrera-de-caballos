// sonido.js — efectos de sonido generados con la Web Audio API (sin archivos).
//
// Dos ideas para estudiar:
//  1. Los navegadores NO dejan sonar nada hasta que la persona toca algo en la
//     página (política de autoplay). Por eso el AudioContext se crea recién al
//     primer sonido, y el primero siempre sale de un clic (el botón "Largar").
//  2. crearContexto y almacen se reciben por parámetro. En el navegador son los
//     reales; en los tests son falsos. Eso se llama inyección de dependencias.

const CLAVE_SILENCIO = "carrera.silencio";

function crearContextoReal() {
  const AC = globalThis.AudioContext ?? globalThis.webkitAudioContext;
  return AC ? new AC() : null;
}

// localStorage puede tirar error (modo privado, bloqueado por el usuario...).
// Si pasa, el sonido sigue andando; solo no se recuerda la elección.
function almacenSeguro() {
  return {
    getItem(clave) {
      try {
        return globalThis.localStorage.getItem(clave);
      } catch {
        return null;
      }
    },
    setItem(clave, valor) {
      try {
        globalThis.localStorage.setItem(clave, valor);
      } catch {
        /* no pasa nada */
      }
    },
  };
}

export function crearSonido({
  crearContexto = crearContextoReal,
  almacen = almacenSeguro(),
} = {}) {
  let contexto = null;
  let silenciado = almacen.getItem(CLAVE_SILENCIO) === "1";

  function obtenerContexto() {
    if (!contexto) contexto = crearContexto();
    if (contexto && contexto.state === "suspended") contexto.resume();
    return contexto;
  }

  // Un tono: oscilador -> volumen (que baja rápido para que no "corte" feo) -> parlantes.
  function tono({ frecuencia, inicio = 0, duracion = 0.1, tipo = "square", volumen = 0.12 }) {
    const c = obtenerContexto();
    if (!c) return; // el navegador no soporta audio
    const t0 = c.currentTime + inicio;
    const oscilador = c.createOscillator();
    const ganancia = c.createGain();
    oscilador.type = tipo;
    oscilador.frequency.setValueAtTime(frecuencia, t0);
    ganancia.gain.setValueAtTime(volumen, t0);
    ganancia.gain.exponentialRampToValueAtTime(0.0001, t0 + duracion);
    oscilador.connect(ganancia);
    ganancia.connect(c.destination);
    oscilador.start(t0);
    oscilador.stop(t0 + duracion);
  }

  // Cada efecto es una lista de tonos. Si está silenciado, no hace nada
  // (ni siquiera crea el AudioContext).
  function reproducir(tonos) {
    if (silenciado) return;
    tonos.forEach(tono);
  }

  return {
    get silenciado() {
      return silenciado;
    },

    // Devuelve el estado nuevo y lo guarda para la próxima vez.
    alternarSilencio() {
      silenciado = !silenciado;
      almacen.setItem(CLAVE_SILENCIO, silenciado ? "1" : "0");
      return silenciado;
    },

    // Como las luces de largada: tres pitidos iguales y uno más agudo y largo.
    sonarLargada() {
      reproducir([
        { frecuencia: 440, inicio: 0, duracion: 0.15 },
        { frecuencia: 440, inicio: 0.3, duracion: 0.15 },
        { frecuencia: 440, inicio: 0.6, duracion: 0.15 },
        { frecuencia: 880, inicio: 0.9, duracion: 0.45 },
      ]);
    },

    // "Clop clop": dos golpecitos graves y bajitos, uno por ronda.
    sonarAvance() {
      reproducir([
        { frecuencia: 190, inicio: 0, duracion: 0.05, tipo: "triangle", volumen: 0.2 },
        { frecuencia: 150, inicio: 0.07, duracion: 0.05, tipo: "triangle", volumen: 0.2 },
      ]);
    },

    // Arpegio de do-mi-sol cuando alguien cruza la meta.
    sonarLlegada() {
      reproducir([
        { frecuencia: 523, inicio: 0.1, duracion: 0.15, tipo: "triangle", volumen: 0.18 },
        { frecuencia: 659, inicio: 0.25, duracion: 0.15, tipo: "triangle", volumen: 0.18 },
        { frecuencia: 784, inicio: 0.4, duracion: 0.3, tipo: "triangle", volumen: 0.18 },
      ]);
    },
  };
}
