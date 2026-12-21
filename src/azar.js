// azar.js — números al azar REPRODUCIBLES.
// Misma semilla => misma secuencia de números. Así puedo repetir una carrera.

// mulberry32: generador chico y rápido. Devuelve una función que, cada vez
// que se la llama, da un número entre 0 (incluido) y 1 (excluido).
export function mulberry32(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Entero entre min y max, los dos incluidos, usando el generador que le pase.
export function entero(azar, min, max) {
  return min + Math.floor(azar() * (max - min + 1));
}

// Una semilla nueva cuando el usuario no elige ninguna.
// Es el ÚNICO lugar del proyecto donde se usa Math.random().
export function semillaAleatoria() {
  return Math.floor(Math.random() * 4294967296);
}
