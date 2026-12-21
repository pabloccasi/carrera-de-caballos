// pantalla.js — solo MUESTRA cosas y lee lo que escribe la persona.
// No decide reglas: eso es trabajo de motor.js.
// Se usa textContent (y no innerHTML) para que un nombre como "<b>hola</b>"
// se vea como texto y no se ejecute como HTML.

import { describirPagos } from "./apuestas.js";

const $ = (id) => document.getElementById(id);

function el(etiqueta, clase, texto) {
  const nodo = document.createElement(etiqueta);
  if (clase) nodo.className = clase;
  if (texto !== undefined) nodo.textContent = texto;
  return nodo;
}

export function mostrarPantalla(nombre) {
  $("pantalla-config").hidden = nombre !== "config";
  $("pantalla-carrera").hidden = nombre !== "carrera";
  $("pantalla-estadisticas").hidden = nombre !== "estadisticas";
  $("pantalla-online").hidden = nombre !== "online";
}

// Botón de silencio: aria-pressed dice si el sonido está silenciado,
// y aria-label/title le cuentan a un lector de pantalla qué hace el botón.
export function mostrarSilencio(silenciado) {
  const boton = $("btn-silencio");
  boton.textContent = silenciado ? "🔇" : "🔊";
  boton.setAttribute("aria-pressed", String(silenciado));
  const texto = silenciado ? "Activar sonido" : "Silenciar sonido";
  boton.setAttribute("aria-label", texto);
  boton.title = texto;
}

// ---------- Configuración ----------

// Dibuja un campo de nombre por jugador, conservando lo ya escrito.
export function dibujarCamposNombres(cantidad) {
  const contenedor = $("nombres");
  const anteriores = [...contenedor.querySelectorAll("input")].map(
    (i) => i.value
  );
  contenedor.replaceChildren();

  for (let i = 0; i < cantidad; i++) {
    const etiqueta = el("label", "campo");
    etiqueta.append(el("span", "", `Jugador ${i + 1}`));
    const input = el("input");
    input.type = "text";
    input.maxLength = 16;
    input.placeholder = `Caballo ${i + 1}`;
    input.value = anteriores[i] ?? "";
    etiqueta.append(input);
    contenedor.append(etiqueta);
  }
}

export function leerConfig() {
  const nombres = [...$("nombres").querySelectorAll("input")].map(
    (i) => i.value
  );
  const textoSemilla = $("semilla").value.trim();
  return {
    nombres,
    meta: Number($("meta").value),
    velocidad: Number($("velocidad").value),
    semilla: textoSemilla === "" ? null : Number(textoSemilla),
    apuesta: {
      monto: Number($("apuesta-monto").value),
      indice: Number($("apuesta-caballo").value),
    },
  };
}

export function mostrarErrores(errores) {
  const caja = $("errores");
  caja.replaceChildren(...errores.map((e) => el("p", "", e)));
  caja.hidden = errores.length === 0;
}

// Rellena el formulario con una carrera guardada (para repetirla).
export function cargarConfig({ nombres, meta, semilla }) {
  $("cantidad").value = String(nombres.length);
  dibujarCamposNombres(nombres.length);
  $("nombres")
    .querySelectorAll("input")
    .forEach((input, i) => {
      input.value = nombres[i];
    });
  $("meta").value = String(meta);
  $("semilla").value = String(semilla);
  actualizarOpcionesApuesta();
  bloquearApuesta(true); // la carrera tiene semilla fija
  mostrarErrores([]);
}

// ---------- Apuestas ----------

export function mostrarSaldo(saldo) {
  $("saldo-config").textContent = String(saldo);
  $("info-saldo").textContent = `Fichas: ${saldo}`;
  $("apuesta-monto").max = String(saldo);
}

// El menú de caballos copia los nombres que se están escribiendo.
export function actualizarOpcionesApuesta() {
  const select = $("apuesta-caballo");
  const elegido = select.value;
  const inputs = [...$("nombres").querySelectorAll("input")];
  select.replaceChildren(
    ...inputs.map(
      (input, i) => new Option(`${i + 1}. ${input.value.trim() || `Caballo ${i + 1}`}`, String(i))
    )
  );
  if (elegido !== "" && Number(elegido) < inputs.length) select.value = elegido;
  $("apuesta-info").textContent = describirPagos(inputs.length);
}

export function bloquearApuesta(bloqueada) {
  $("apuesta").disabled = bloqueada;
  $("apuesta-bloqueada").hidden = !bloqueada;
  if (bloqueada) $("apuesta-monto").value = "0";
}

export function mostrarApuestaEnCurso(texto) {
  const caja = $("info-apuesta");
  caja.textContent = texto ?? "";
  caja.hidden = !texto;
}

export function mostrarResultadoApuesta(texto) {
  const caja = $("resultado-apuesta");
  caja.textContent = texto ?? "";
  caja.hidden = !texto;
}

// ---------- Historial ----------

// Cada botón "Repetir" lleva data-indice; main.js lo escucha con un solo
// listener en la lista (delegación de eventos).
// Las entradas llegan con los textos ya armados (fecha, resumen, podio) para
// que esta función siga siendo solo dibujo.
export function dibujarHistorial(entradas) {
  const lista = $("lista-historial");
  lista.replaceChildren();

  entradas.forEach(({ fecha, resumen, podio, semilla }, indice) => {
    const item = el("li", "entrada");
    item.append(el("strong", "", fecha), el("p", "resumen", resumen), el("p", "podio-chico", podio));
    const boton = el("button", "repetir", `Repetir (semilla ${semilla})`);
    boton.type = "button";
    boton.dataset.indice = String(indice);
    item.append(boton);
    lista.append(item);
  });

  $("historial-vacio").hidden = entradas.length > 0;
  $("btn-borrar-historial").hidden = entradas.length === 0;
}

// ---------- Estadísticas ----------

function formatearFecha(iso) {
  return new Date(iso).toLocaleString("es-AR", { dateStyle: "short", timeStyle: "short" });
}

function tarjeta(titulo, valor, detalle) {
  const t = el("div", "tarjeta");
  t.append(el("span", "tarjeta-titulo", titulo), el("strong", "tarjeta-valor", valor));
  if (detalle) t.append(el("span", "tarjeta-detalle", detalle));
  return t;
}

function detalleCarrera(c) {
  return `${formatearFecha(c.fecha)} · ${c.ganadores.join(" y ")} · semilla ${c.semilla}`;
}

// Recibe el resultado de calcularEstadisticas() y lo dibuja.
export function dibujarEstadisticas(est) {
  const vacio = est.carreras === 0;
  $("stats-vacio").hidden = !vacio;
  $("stats-contenido").hidden = vacio;
  if (vacio) return;

  $("stats-tarjetas").replaceChildren(
    tarjeta("Carreras jugadas", String(est.carreras)),
    tarjeta("Promedio de rondas", est.promedioRondas.toLocaleString("es-AR")),
    tarjeta("Carrera más larga", `${est.masLarga.rondas} rondas`, detalleCarrera(est.masLarga)),
    tarjeta("Carrera más corta", `${est.masCorta.rondas} rondas`, detalleCarrera(est.masCorta))
  );

  const maximo = Math.max(...est.jugadores.map((j) => j.victorias), 1);
  $("stats-jugadores").replaceChildren(
    ...est.jugadores.map((j) => {
      const item = el("li", "stat-jugador");
      const cabecera = el("div", "cabecera");
      cabecera.append(el("strong", "", j.nombre));
      const victorias = `${j.victorias} ${j.victorias === 1 ? "victoria" : "victorias"}`;
      cabecera.append(
        el("span", "puntos", `${victorias} de ${j.carreras} (${j.porcentaje}%)`)
      );
      // La barra es decoración: el dato real ya está escrito en el texto.
      const barra = el("div", "barra");
      barra.setAttribute("aria-hidden", "true");
      const relleno = el("div", "relleno");
      relleno.style.width = `${(j.victorias / maximo) * 100}%`;
      barra.append(relleno);
      item.append(cabecera, barra);
      return item;
    })
  );
}

// ---------- Carrera ----------

// Referencias a las filas de la pista. Se crean UNA vez por carrera
// (prepararPista) y después solo se actualizan. Si se borraran y volvieran
// a crear en cada ronda, la transición de CSS no tendría nada que animar.
let filas = [];

export function prepararPista(carrera) {
  const pista = $("pista");
  pista.replaceChildren();
  filas = carrera.jugadores.map((j) => {
    const fila = el("div", "fila");

    const cabecera = el("div", "cabecera");
    cabecera.append(el("strong", "", j.nombre));
    const estado = el("span", "puntos");
    cabecera.append(estado);

    const carril = el("div", "carril");
    // La capa .recorrido ocupa todo el carril y es la que se desplaza
    // (transform); el caballo va adentro, dado vuelta para mirar a la meta.
    const recorrido = el("div", "recorrido");
    recorrido.style.setProperty("--avance", "0");
    recorrido.append(el("span", "caballo", "🐎"));
    carril.append(recorrido, el("span", "meta", "🏁"));

    fila.append(cabecera, carril);
    pista.append(fila);
    return { estado, recorrido, fila };
  });
}

// Cuánto dura la animación de cada avance, en milisegundos.
export function fijarDuracion(ms) {
  $("pista").style.setProperty("--duracion", `${ms}ms`);
}

export function dibujarCarrera(carrera, podio, semilla) {
  $("info-ronda").textContent = `Ronda ${carrera.ronda}`;
  $("info-meta").textContent = `Meta: ${carrera.meta}`;
  // En el modo online la semilla es secreta hasta que termina la carrera.
  $("info-semilla").textContent = semilla === null ? "Semilla: se revela al final" : `Semilla: ${semilla}`;

  const puestoDe = new Map(podio.map((p) => [p.jugador.id, p.puesto]));

  carrera.jugadores.forEach((j, i) => {
    const { estado, recorrido, fila } = filas[i];
    estado.textContent =
      j.llegada === null
        ? `${j.puntos} / ${carrera.meta}`
        : `${j.puntos} · llegó en la ronda ${j.llegada} (${puestoDe.get(j.id)}°)`;
    // 0 = al inicio, 1 = en la meta. El CSS convierte esto en desplazamiento.
    recorrido.style.setProperty("--avance", String(Math.min(j.puntos / carrera.meta, 1)));
    fila.classList.toggle("llego", j.llegada !== null);
  });
}

export function mostrarPodio(podio) {
  const caja = $("podio");
  caja.replaceChildren();
  if (podio.length === 0) {
    caja.hidden = true;
    return;
  }

  const medallas = { 1: "🥇", 2: "🥈", 3: "🥉" };
  caja.append(el("h2", "", "Podio"));
  const lista = el("ol", "lista-podio");
  for (const { puesto, jugador } of podio) {
    const item = el(
      "li",
      "",
      `${medallas[puesto] ?? ""} ${puesto}° ${jugador.nombre} — ${jugador.puntos} puntos (ronda ${jugador.llegada})`
    );
    lista.append(item);
  }
  caja.append(lista);
  caja.hidden = false;
}

export function actualizarBotones({ terminada, auto }) {
  $("btn-proxima").disabled = terminada || auto;
  $("btn-auto").disabled = terminada;
  $("btn-auto").textContent = auto ? "⏸ Pausar automático" : "▶ Modo automático";
  $("btn-auto").setAttribute("aria-pressed", String(auto));
}

// ---------- Online ----------

const TEXTOS_CONEXION = {
  desconectado: "Sin conexión con el servidor.",
  conectando: "Conectando…",
  conectado: "Conectado al servidor.",
};

// Recibe el estado del controlador (online.js) y dibuja la pantalla de entrada
// o la sala de espera, según corresponda.
export function dibujarOnline(estado) {
  const { sala, apodo, conexion, mensaje } = estado;

  $("online-estado").textContent = TEXTOS_CONEXION[conexion] ?? "";
  $("online-errores").replaceChildren(...(mensaje ? [el("p", "", mensaje)] : []));
  $("online-errores").hidden = !mensaje;

  $("online-entrada").hidden = sala !== null;
  $("online-sala").hidden = sala === null;
  for (const id of ["form-crear-sala", "form-unirse"]) {
    $(id).querySelector("button").disabled = conexion === "conectando";
  }
  if (!sala) return;

  const yo = sala.jugadores.find((j) => j.apodo === apodo);
  const esperando = sala.estado === "esperando";

  $("sala-codigo").textContent = sala.codigo;
  $("sala-meta").textContent = `Meta: ${sala.meta} puntos · ${sala.jugadores.length} de ${sala.maxJugadores} jugadores`;

  $("sala-jugadores").replaceChildren(
    ...sala.jugadores.map((j) => {
      const item = el("li", j.conectado ? "" : "desconectado");
      item.append(el("strong", "", j.apodo));
      if (j.apodo === apodo) item.append(el("span", "etiqueta", "vos"));
      if (j.anfitrion) item.append(el("span", "etiqueta", "👑 anfitrión"));
      item.append(el("span", "etiqueta", !j.conectado ? "⚠️ sin conexión" : j.listo ? "✅ listo" : "⏳ esperando"));
      return item;
    })
  );

  $("form-meta").hidden = !(yo?.anfitrion && esperando);
  $("btn-listo").hidden = !esperando;
  $("btn-listo").textContent = yo?.listo ? "Ya no estoy listo" : "Estoy listo";
  $("btn-listo").setAttribute("aria-pressed", String(Boolean(yo?.listo)));

  $("sala-aviso").textContent =
    sala.jugadores.length < 2
      ? `Faltan jugadores: pasales el código ${sala.codigo}. Hacen falta al menos 2.`
      : "La carrera arranca sola cuando todos están listos.";
}

export function leerEntradaOnline() {
  return {
    url: $("online-url").value,
    apodo: $("online-apodo").value,
    meta: Number($("online-meta").value),
    codigo: $("online-codigo").value.trim().toUpperCase(),
  };
}

export function cargarEntradaOnline({ url, apodo, meta }) {
  $("online-url").value = url;
  $("online-apodo").value = apodo;
  $("online-meta").value = String(meta);
}

export const leerMetaDeSala = () => Number($("sala-meta-input").value);
export const ponerMetaDeSala = (meta) => {
  // No pisar lo que se está escribiendo.
  if (document.activeElement !== $("sala-meta-input")) $("sala-meta-input").value = String(meta);
};

// La pantalla de carrera se usa en los dos modos: solo (con botones propios,
// fichas y apuestas) y online (la maneja el servidor).
export function modoCarrera(modo, { esAnfitrion = false, terminada = false, codigo = "" } = {}) {
  const online = modo === "online";
  $("botones-solo").hidden = online;
  $("botones-online").hidden = !online;
  $("btn-revancha").hidden = !(online && esAnfitrion && terminada);
  if (online) {
    $("info-saldo").textContent = `Sala ${codigo}`;
    mostrarApuestaEnCurso(null);
    mostrarResultadoApuesta(null);
  }
}
