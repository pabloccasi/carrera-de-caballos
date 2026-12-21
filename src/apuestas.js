// apuestas.js — apuestas con FICHAS VIRTUALES. Sin DOM.
//
// IMPORTANTE (ver nota "07 Riesgos"): las fichas no valen dinero. No se
// compran, no se canjean y no se convierten en nada real. Si alguna vez se
// quisiera cambiar eso, hay que revisar las leyes de juegos de azar ANTES.
//
// Reglas (N = cantidad de jugadores de la carrera):
//   - Se apuesta a UN caballo, antes de largar. Es opcional.
//   - 1° puesto: te devuelven lo apostado x N (el pago justo si todos
//     tuvieran la misma chance). Ganás (N - 1) veces lo apostado.
//   - 2° puesto, solo con 4 o más jugadores: recuperás lo apostado.
//   - Cualquier otro puesto: perdés lo apostado.
//   - Si hay empate en el 1° (D-002), todos los empatados cuentan como 1°.
//   - Si te quedás sin fichas, el juego te da FICHAS_INICIALES de nuevo.
//   - Con semilla fija NO se apuesta: repitiendo una carrera ya sabrías
//     quién gana. (Eso se controla en main.js.)

import { almacenSeguro } from "./almacen.js";

export const FICHAS_INICIALES = 100;
export const JUGADORES_MINIMOS_PARA_SEGUNDO = 4;

const CLAVE = "carrera.fichas";
const SALDO_MAXIMO = 1_000_000_000; // tope para descartar datos absurdos

export function calcularPago({ monto, puesto, cantidadJugadores }) {
  let devuelto = 0;
  if (puesto === 1) {
    devuelto = monto * cantidadJugadores;
  } else if (puesto === 2 && cantidadJugadores >= JUGADORES_MINIMOS_PARA_SEGUNDO) {
    devuelto = monto;
  }
  return { devuelto, neto: devuelto - monto };
}

// Texto con las reglas, para mostrar en pantalla (así quedan en un solo lugar).
export function describirPagos(cantidadJugadores) {
  const partes = [
    `1° puesto: te devuelven lo apostado × ${cantidadJugadores} (ganás ${cantidadJugadores - 1} veces lo apostado).`,
  ];
  if (cantidadJugadores >= JUGADORES_MINIMOS_PARA_SEGUNDO) {
    partes.push("2° puesto: recuperás lo apostado.");
  }
  partes.push("Cualquier otro puesto: perdés lo apostado.");
  partes.push(`Si te quedás sin fichas, empezás de nuevo con ${FICHAS_INICIALES}.`);
  return partes.join(" ");
}

export function validarApuesta({ monto, saldo, indice, cantidadJugadores }) {
  const errores = [];
  if (!Number.isInteger(monto) || monto < 1) {
    errores.push("Las fichas a apostar tienen que ser un número entero de 1 o más.");
  } else if (monto > saldo) {
    errores.push(`No te alcanzan las fichas: tenés ${saldo}.`);
  }
  if (!Number.isInteger(indice) || indice < 0 || indice >= cantidadJugadores) {
    errores.push("Elegí a qué caballo apostás.");
  }
  return { ok: errores.length === 0, errores };
}

// Mensaje para mostrar cuando termina la carrera.
export function describirResultado({ nombre, monto, puesto, pago, saldo, reiniciado }) {
  let texto;
  if (pago.neto > 0) {
    texto = `🎉 ${nombre} llegó ${puesto}°: apostaste ${monto}, te devuelven ${pago.devuelto} (ganaste ${pago.neto} fichas).`;
  } else if (pago.neto === 0) {
    texto = `${nombre} llegó ${puesto}°: recuperás las ${monto} fichas que apostaste.`;
  } else {
    texto = `${nombre} llegó ${puesto}°: perdiste las ${monto} fichas apostadas.`;
  }
  if (reiniciado) {
    texto += ` Te quedaste sin fichas, así que empezás de nuevo con ${saldo} (son virtuales, no valen nada).`;
  } else {
    texto += ` Ahora tenés ${saldo} fichas.`;
  }
  return texto;
}

// El saldo se guarda en localStorage (texto). Si el dato está roto, es negativo,
// no es entero o es 0, se arranca de nuevo con FICHAS_INICIALES.
export function crearBilletera({ almacen = almacenSeguro(), inicial = FICHAS_INICIALES } = {}) {
  function leer() {
    const crudo = almacen.getItem(CLAVE);
    if (crudo === null) return inicial;
    const n = Number(crudo);
    return Number.isInteger(n) && n > 0 && n <= SALDO_MAXIMO ? n : inicial;
  }

  let saldo = leer();
  const guardar = () => almacen.setItem(CLAVE, String(saldo));

  return {
    get saldo() {
      return saldo;
    },

    // Descuenta la apuesta apenas se larga (si cerrás la pestaña a mitad de
    // carrera, la apuesta se pierde).
    apostar(monto) {
      if (!Number.isInteger(monto) || monto < 1 || monto > saldo) {
        throw new Error("Apuesta inválida");
      }
      saldo -= monto;
      guardar();
    },

    // Cobra según el puesto. Devuelve lo que pasó para poder mostrarlo.
    liquidar({ monto, puesto, cantidadJugadores }) {
      const pago = calcularPago({ monto, puesto, cantidadJugadores });
      saldo += pago.devuelto;
      let reiniciado = false;
      if (saldo <= 0) {
        saldo = inicial;
        reiniciado = true;
      }
      guardar();
      return { pago, saldo, reiniciado };
    },
  };
}
