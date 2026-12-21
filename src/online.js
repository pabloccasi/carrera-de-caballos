// online.js — el "controlador" del multijugador en el navegador.
// Habla con el servidor (Socket.IO) y guarda lo que sabe: en qué sala está,
// quién es y cómo está la conexión. NO toca el DOM: avisa cada cambio con
// alCambiar(estado) y main.js / pantalla.js se ocupan de dibujarlo.
//
// Se le pasan por parámetro las cosas del mundo exterior (crearSocket y el
// almacén), así los tests lo usan con un servidor real sin necesitar navegador.

const CLAVE_SESION = "carrera-online-sesion";
const TIEMPO_RESPUESTA_MS = 5000;

const fallo = (error, mensaje) => ({ ok: false, error, mensaje });

// Acepta "localhost:3000" o "http://localhost:3000/" y devuelve "http://localhost:3000".
// Devuelve null si no es una dirección http(s) usable.
export function normalizarUrl(texto) {
  if (typeof texto !== "string") return null;
  let t = texto.trim();
  if (t === "") return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(t)) t = `http://${t}`;
  try {
    const u = new URL(t);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    return u.origin;
  } catch {
    return null;
  }
}

// La sesión guardada es input no confiable (alguien pudo tocar el almacenamiento).
function sesionValida(s) {
  return (
    s !== null &&
    typeof s === "object" &&
    typeof s.url === "string" &&
    normalizarUrl(s.url) === s.url &&
    typeof s.codigo === "string" &&
    typeof s.jugadorId === "string" &&
    typeof s.apodo === "string"
  );
}

const MENSAJES_RECONEXION = {
  "sala-inexistente": "La sala ya no existe.",
  "jugador-inexistente": "Te sacaron de la sala por estar desconectado mucho tiempo.",
};

export function crearOnline({
  crearSocket,
  almacen,
  alCambiar = () => {},
  tiempoRespuestaMs = TIEMPO_RESPUESTA_MS,
}) {
  let socket = null;
  let generacion = 0; // cada conexión nueva invalida a las anteriores
  let reconexion = Promise.resolve();

  // conexion: "desconectado" | "conectando" | "conectado"
  let estado = { conexion: "desconectado", url: null, apodo: null, codigo: null, sala: null, mensaje: null };

  function cambiar(parche) {
    estado = { ...estado, ...parche };
    alCambiar(estado);
  }

  // ---------- Sesión guardada (para volver a la sala si se recarga la página) ----------

  function leerSesion() {
    try {
      const s = JSON.parse(almacen.getItem(CLAVE_SESION));
      return sesionValida(s) ? s : null;
    } catch {
      return null;
    }
  }
  const guardarSesion = (s) => almacen.setItem(CLAVE_SESION, JSON.stringify(s));
  const borrarSesion = () => almacen.removeItem(CLAVE_SESION);

  function salirDeLaSalaLocal(mensaje = null) {
    borrarSesion();
    cambiar({ sala: null, codigo: null, mensaje });
  }

  // ---------- Conexión ----------

  // Pedido con respuesta. Si el servidor no contesta a tiempo, no queda colgado.
  function pedir(evento, datos) {
    return new Promise((resolver) => {
      if (!socket || !socket.connected) {
        resolver(fallo("sin-conexion", "No hay conexión con el servidor."));
        return;
      }
      let terminado = false;
      const timer = setTimeout(() => {
        if (terminado) return;
        terminado = true;
        resolver(fallo("sin-respuesta", "El servidor no respondió."));
      }, tiempoRespuestaMs);
      socket.emit(evento, datos, (respuesta) => {
        if (terminado) return;
        terminado = true;
        clearTimeout(timer);
        resolver(respuesta);
      });
    });
  }

  // Al (re)conectarse, si había sesión, se vuelve a entrar con el id secreto.
  async function volverALaSala() {
    const ses = leerSesion();
    if (!ses) return;
    const r = await pedir("reconectar", { codigo: ses.codigo, jugadorId: ses.jugadorId });
    if (r.ok) {
      cambiar({ codigo: r.codigo, apodo: r.apodo, sala: r.sala, mensaje: null });
    } else if (r.error === "sin-conexion" || r.error === "sin-respuesta") {
      cambiar({ mensaje: r.mensaje }); // se conserva la sesión: se reintenta al reconectar
    } else {
      salirDeLaSalaLocal(MENSAJES_RECONEXION[r.error] ?? r.mensaje ?? "No se pudo volver a la sala.");
    }
  }

  function cerrarSocket() {
    generacion++;
    if (socket) {
      socket.removeAllListeners();
      socket.close();
      socket = null;
    }
  }

  // Se conecta (o reutiliza la conexión si ya está en esa dirección).
  // Devuelve true si quedó conectado.
  async function conectar(texto) {
    const url = normalizarUrl(texto);
    if (!url) {
      cambiar({ mensaje: "La dirección del servidor no es válida." });
      return false;
    }
    if (socket && estado.url === url && socket.connected) return true;

    cerrarSocket();
    const mia = generacion;
    cambiar({ conexion: "conectando", url, mensaje: null });

    let s;
    try {
      s = await crearSocket(url);
    } catch {
      if (mia === generacion) cambiar({ conexion: "desconectado", mensaje: "No se pudo preparar la conexión." });
      return false;
    }
    if (mia !== generacion) {
      s.close();
      return false;
    }
    socket = s;

    s.on("estado", (vista) => {
      if (mia === generacion && vista && vista.codigo === estado.codigo) cambiar({ sala: vista });
    });
    s.on("error", (e) => {
      if (mia !== generacion || !e) return;
      if (e.error === "sesion-reemplazada") salirDeLaSalaLocal(e.mensaje);
      else cambiar({ mensaje: e.mensaje ?? "Error del servidor." });
    });
    s.on("disconnect", () => {
      if (mia === generacion) cambiar({ conexion: "desconectado" });
    });

    return new Promise((resolver) => {
      let primera = true;
      s.on("connect", () => {
        if (mia !== generacion) return;
        cambiar({ conexion: "conectado", mensaje: null });
        reconexion = volverALaSala(); // no hace nada si no hay sesión
        if (primera) {
          primera = false;
          resolver(true);
        }
      });
      s.on("connect_error", () => {
        if (mia !== generacion) return;
        cambiar({ conexion: "desconectado", mensaje: "No se pudo conectar con el servidor." });
        if (primera) {
          primera = false;
          if (!leerSesion()) cerrarSocket(); // sin sala que recuperar, no se insiste
          resolver(false);
        }
      });
    });
  }

  // ---------- Acciones ----------

  async function entrar(evento, url, datos) {
    if (estado.sala) return fallo("ya-estas-en-sala", "Ya estás en una sala.");
    if (!(await conectar(url))) {
      return fallo("sin-conexion", estado.mensaje ?? "No se pudo conectar con el servidor.");
    }
    const r = await pedir(evento, datos);
    if (!r.ok) {
      cambiar({ mensaje: r.mensaje });
      return r;
    }
    guardarSesion({ url: estado.url, codigo: r.codigo, jugadorId: r.jugadorId, apodo: r.apodo });
    cambiar({ codigo: r.codigo, apodo: r.apodo, sala: r.sala, mensaje: null });
    return r;
  }

  // Para los pedidos que ya van dentro de una sala.
  async function enSala(evento, datos = {}) {
    if (!estado.sala) return fallo("no-estas-en-sala", "No estás en una sala.");
    const r = await pedir(evento, datos);
    if (!r.ok) cambiar({ mensaje: r.mensaje });
    return r;
  }

  return {
    get estado() {
      return estado;
    },
    get socket() {
      return socket; // solo para tests
    },
    haySesion: () => leerSesion() !== null,
    conectar,
    crearSala: ({ url, apodo, meta }) => entrar("crear-sala", url, { apodo, meta }),
    unirse: ({ url, codigo, apodo }) => entrar("unirse", url, { codigo, apodo }),
    listo: (valor = true) => enSala("listo", { listo: valor }),
    configurar: (meta) => enSala("configurar", { meta }),
    nuevaCarrera: () => enSala("nueva-carrera"),
    async salir() {
      const r = estado.sala ? await pedir("salir", {}) : { ok: true };
      // Aunque el servidor no conteste, localmente nos vamos: la sala se limpia sola.
      salirDeLaSalaLocal();
      return r;
    },
    // Después de recargar la página: vuelve a la sala guardada (si todavía existe).
    async restaurar() {
      const ses = leerSesion();
      if (!ses) return false;
      cambiar({ apodo: ses.apodo, codigo: ses.codigo });
      if (!(await conectar(ses.url))) return false;
      await reconexion;
      return estado.sala !== null;
    },
    desconectar() {
      cerrarSocket();
      cambiar({ conexion: "desconectado", mensaje: null });
    },
    descartarMensaje: () => cambiar({ mensaje: null }),
  };
}
