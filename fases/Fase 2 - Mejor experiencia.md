---
tags: [carrera-de-caballos, fase, fase-2]
creado: 2026-12-21
---

# Fase 2 · Mejor experiencia

← [[Fase 1 - Ordenar y configurar]] · Siguiente: [[Fase 3 - Multijugador online]]

**Objetivo:** que el juego sea más lindo y más completo para jugar solo, sin tocar las reglas del motor.

## Pasos

### 1. Animación
- Mover los caballos con transiciones de CSS (`transform` + `transition`) en vez de saltos.
- Respetar la preferencia `prefers-reduced-motion`.

> [!tip] Lo que se aprendió
> Una transición solo anima un elemento que **ya existe** y cambia de valor. Antes la pista se borraba y se volvía a crear en cada ronda, y por eso no había nada que animar. Ahora `prepararPista()` crea las filas una vez y `dibujarCarrera()` solo cambia `--avance`. Ver `src/pantalla.js` y `estilos.css` (`.recorrido`).
> En modo automático la duración de la animación es el 80 % del tiempo entre rondas (máximo 600 ms), para que termine antes de la siguiente.

### 2. Sonido con silencio
- Sonidos cortos: largada, avance, llegada.
- Botón de **silencio** visible y que se recuerde la elección.
- Nada de sonido automático al abrir la página (los navegadores lo bloquean igual).

> [!tip] Lo que se aprendió
> - Los sonidos se **generan con la Web Audio API** (osciladores), así no hay archivos de audio ni derechos de autor. Ver `src/sonido.js`.
> - El `AudioContext` se crea con el primer sonido, que sale del clic en "Largar". Sin gesto de la persona, el navegador no deja sonar.
> - `crearSonido()` recibe el contexto de audio y el almacenamiento por parámetro (**inyección de dependencias**). Por eso los tests usan un audio y un `localStorage` falsos y corren sin navegador (`tests/sonido.test.js`).
> - El botón usa `aria-pressed` y `aria-label` para que un lector de pantalla entienda qué hace.
> - Sonidos: largada (3 pitidos y uno agudo), avance (clop clop, uno por ronda) y llegada (do-mi-sol cuando alguien cruza la meta).

### 3. Historial en localStorage
- Guardar cada carrera: fecha, semilla, jugadores, podio.
- Limitar la cantidad (por ejemplo las últimas 50).
- Como se guarda la semilla, se puede **repetir** una carrera ([[Fase 1 - Ordenar y configurar]]).

> [!tip] Lo que se aprendió
> - `localStorage` guarda solo **texto**: `JSON.stringify` para guardar y `JSON.parse` para leer. Ver `src/historial.js`.
> - Lo que se lee hay que **validarlo**: la persona (o una versión vieja del juego) pudo dejar datos rotos. `listar()` descarta lo que no tiene la forma esperada y nunca explota.
> - Se guarda lo mínimo para repetir la carrera: semilla, meta y nombres. Con eso el motor reproduce el mismo podio (hay un test que lo comprueba).
> - `almacenSeguro()` quedó en `src/almacen.js` y lo comparten el sonido y el historial.
> - En la pantalla se usó **delegación de eventos**: un solo `click` en la lista atiende a todos los botones "Repetir", aunque se creen después.

```js
localStorage.setItem("historial", JSON.stringify(lista));
const lista = JSON.parse(localStorage.getItem("historial") ?? "[]");
```

### 4. Estadísticas
- Victorias por jugador, promedio de rondas, carrera más larga y más corta.
- Se calculan a partir del historial.

> [!tip] Lo que se aprendió
> - `calcularEstadisticas(registros)` en `src/estadisticas.js` es una **función pura**: recibe la lista y devuelve números, sin leer `localStorage` ni tocar el DOM. Por eso se testea con registros armados a mano.
> - Se aplicó la regla D-002: si hay empate en el 1° puesto, **cada uno suma una victoria**.
> - Un jugador se identifica por su **nombre** (sin distinguir mayúsculas ni espacios). Los nombres por defecto ("Caballo 1") se mezclan entre carreras. Es una limitación hasta resolver la decisión pendiente de *registro de usuarios vs apodo* ([[06 Decisiones]]).
> - Las estadísticas se calculan con las últimas 50 carreras, porque el historial guarda solo esas.
> - Para verificar la pantalla se jugaron 3 carreras por la interfaz y se compararon los números con un cálculo hecho aparte con el motor y las mismas semillas.

### 5. Apuestas con fichas virtuales

> [!danger] Sin dinero real
> Solo fichas virtuales. No se compran con plata, no se canjean y se aclara en pantalla. Ver [[07 Riesgos]].

- Saldo inicial fijo, apuesta antes de largar, pago según el puesto.
- Si el saldo llega a 0, se reinicia.
- Guardar el saldo en `localStorage`.

> [!info] Cómo quedó
> Las reglas completas están en [[06 Decisiones#D-005 Apuestas con fichas virtuales|D-005]]. Saldo inicial de 100 fichas, una apuesta opcional por carrera, y no se puede apostar con semilla fija.

> [!tip] Lo que se aprendió
> - Las reglas de plata viven en `src/apuestas.js` (sin DOM) y tienen 22 tests: pagos, validación, billetera y textos. Lo difícil de equivocarse es el dinero, y por eso se testea más.
> - El saldo que viene de `localStorage` es **texto no confiable**: si está roto, negativo, en cero o absurdamente grande, se vuelve a 100.
> - La apuesta se descuenta **al largar** y se cobra al terminar. Así cerrar la pestaña a mitad de carrera no sirve para "recuperar" una apuesta perdida.
> - Si se pudiera apostar repitiendo una semilla, se sabría quién gana: es el riesgo de "trampa con el azar" de [[07 Riesgos]] aplicado a las apuestas. Por eso con semilla fija el bloque de apuestas se deshabilita.
> - Se verificó en el navegador comparando el saldo real con un cálculo independiente (el motor con la semilla que muestra la pantalla) en 4 carreras.

### 6. Diseño adaptativo (responsive)

> [!note] Sin versión aparte para celulares
> Por ahora hay **una sola web** que se adapta al tamaño de pantalla con media queries. No se hace una versión de celular separada ([[06 Decisiones#D-004 Web adaptativa, sin versión para celulares|D-004]]).

- Revisar `estilos.css` y ampliar las `@media` (hoy hay una sola, para pantallas de hasta 480 px).
- Probar varios anchos (por ejemplo 320, 480, 768 y 1024 px) con las herramientas de desarrollo del navegador.
- Botones y campos con tamaño cómodo para tocar con el dedo.
- Que la pista, el podio y el formulario no se corten ni obliguen a hacer scroll horizontal.
- Probar también en un celular real, no solo en el navegador de la compu.

> [!tip] Lo que se aprendió
> - **Medir antes de arreglar.** Se cargó el juego en pantallas de 320, 480, 768 y 1024 px y se midió: ¿hay scroll horizontal?, ¿algo se sale de la pantalla?, ¿los controles miden al menos 44 px? Resultado: no había desbordes, pero **todos los controles medían 36–40 px** (y los "Repetir" 29 px), muy chicos para el dedo.
> - **Zonas táctiles de 44 px:** `button, input, select { min-height: 2.75rem; }`.
> - **Tramos de ancho:** celular (hasta 480 px), tablet (desde 768 px) y compu (desde 1024 px). Se diseñó pensando primero en lo angosto y se mejora al haber más lugar (*mobile first*).
> - **Layouts que se acomodan solos**, sin media query: `grid-template-columns: repeat(auto-fit, minmax(...))` en los nombres de los jugadores y en las tarjetas de estadísticas, y `flex-wrap` en las cabeceras.
> - **Mirar, no solo medir:** las capturas mostraron cosas que los números no: el caballo tapaba la bandera 🏁 y las tarjetas quedaban 3 + 1 huérfana. Se corrigieron.
> - Detalles: `viewport-fit=cover` y `env(safe-area-inset-*)` para celulares con "notch", `text-size-adjust` contra el agrandado automático de texto, y un tramo para celular en horizontal (`orientation: landscape`).
> - Lo que **no** se probó: un celular real (se emuló el ancho en Chromium).

## Listo cuando

- [x] Los caballos se mueven con animación suave
- [x] El sonido se puede silenciar y se recuerda
- [x] El historial sobrevive a cerrar la pestaña
- [x] Hay una pantalla de estadísticas con datos correctos
- [x] Las apuestas usan solo fichas virtuales y está aclarado
- [x] La misma página se adapta a pantallas chicas y grandes con media queries, sin versión aparte
- [x] Los tests de la Fase 1 siguen pasando

> [!note] Para estudiar
> Conceptos: transiciones CSS, Web Storage, diseño responsive y media queries, serialización con JSON.

Siguiente: [[Fase 3 - Multijugador online]]
