// almacen.js — acceso seguro a localStorage / sessionStorage.
// El almacenamiento puede tirar error (modo privado, bloqueado por el usuario,
// lleno...). Si pasa, la app sigue andando; solo no recuerda las cosas.
//
//   almacenSeguro()                  -> localStorage (queda guardado en el navegador)
//   almacenSeguro("sessionStorage")  -> sessionStorage (solo dura lo que la pestaña)

export function almacenSeguro(nombre = "localStorage") {
  const intentar = (accion, siFalla) => {
    try {
      return accion(globalThis[nombre]);
    } catch {
      return siFalla;
    }
  };
  return {
    getItem: (clave) => intentar((a) => a.getItem(clave), null),
    setItem: (clave, valor) => intentar((a) => a.setItem(clave, valor), undefined),
    removeItem: (clave) => intentar((a) => a.removeItem(clave), undefined),
  };
}
