// pantalla.js — solo MUESTRA cosas y lee lo que escribe la persona.
// No decide reglas: eso es trabajo de motor.js.
// Se usa textContent (y no innerHTML) para que un nombre como "<b>hola</b>"
// se vea como texto y no se ejecute como HTML.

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
  };
}

export function mostrarErrores(errores) {
  const caja = $("errores");
  caja.replaceChildren(...errores.map((e) => el("p", "", e)));
  caja.hidden = errores.length === 0;
}

// ---------- Carrera ----------

export function dibujarCarrera(carrera, podio, semilla) {
  $("info-ronda").textContent = `Ronda ${carrera.ronda}`;
  $("info-meta").textContent = `Meta: ${carrera.meta}`;
  $("info-semilla").textContent = `Semilla: ${semilla}`;

  const puestoDe = new Map(podio.map((p) => [p.jugador.id, p.puesto]));
  const pista = $("pista");
  pista.replaceChildren();

  for (const j of carrera.jugadores) {
    const fila = el("div", "fila");

    const cabecera = el("div", "cabecera");
    cabecera.append(el("strong", "", j.nombre));
    const estado =
      j.llegada === null
        ? `${j.puntos} / ${carrera.meta}`
        : `${j.puntos} · llegó en la ronda ${j.llegada} (${puestoDe.get(j.id)}°)`;
    cabecera.append(el("span", "puntos", estado));

    const carril = el("div", "carril");
    const avance = Math.min(j.puntos / carrera.meta, 1);
    const caballo = el("span", "caballo", "🐎");
    // 0 = pegado al inicio, 1 = pegado a la meta (restando el ancho del caballo)
    caballo.style.left = `calc((100% - 2rem) * ${avance})`;
    carril.append(caballo, el("span", "meta", "🏁"));

    fila.append(cabecera, carril);
    pista.append(fila);
  }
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
