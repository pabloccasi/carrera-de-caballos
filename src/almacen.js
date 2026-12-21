// almacen.js — acceso seguro a localStorage.
// localStorage puede tirar error (modo privado, bloqueado por el usuario,
// lleno...). Si pasa, la app sigue andando; solo no recuerda las cosas.

export function almacenSeguro() {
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
