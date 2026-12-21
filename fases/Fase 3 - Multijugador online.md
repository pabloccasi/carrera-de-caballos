---
tags: [carrera-de-caballos, fase, fase-3]
creado: 2026-12-21
---

# Fase 3 · Multijugador online

← [[Fase 2 - Mejor experiencia]] · Siguiente: [[Fase 4 - Publicar y escalar]]

**Objetivo:** que varias personas, desde navegadores distintos, corran la misma carrera. Arquitectura en [[04 Arquitectura]].

> [!success] Decisiones tomadas
> - **Servidor propio** con Node.js + Socket.IO: [[06 Decisiones#D-006 Servidor propio (Node.js + Socket.IO)|D-006]]
> - **Apodos, sin registro**: [[06 Decisiones#D-007 Apodos, sin registro de usuarios|D-007]]
>
> Sigue pendiente el hosting del servidor, que se decide en la [[Fase 4 - Publicar y escalar|Fase 4]]. En esta fase todo corre en tu compu.

## Pasos

### 1. Servidor Node.js + Socket.IO
- `npm init`, instalar `express` y `socket.io`.
- El servidor **importa `motor.js` y `azar.js`** (por eso el motor no puede tener DOM).
- Un evento de prueba (`ping`/`pong`) para confirmar la conexión.

> [!tip] Lo que se aprendió
> - **Dos archivos para el servidor:** `servidor/app.js` lo *arma* (`crearServidor()`) y `servidor/index.js` lo *arranca*. Separarlos permite levantarlo en los tests en un puerto libre (`iniciar(0)`).
> - **El motor se comparte:** `app.js` importa `../src/motor.js`, el mismo archivo que usa el navegador. `/salud` devuelve los límites que lee del motor, y un test lo comprueba.
> - **ack:** en `socket.emit("ping", respuesta)` el último argumento es una función con la que el servidor contesta. Lo que llega de afuera no es confiable, así que se verifica que sea una función antes de llamarla.
> - **CORS:** el navegador solo deja conectar desde las páginas permitidas (`localhost:8000` y GitHub Pages). Se cambia con la variable de entorno `ORIGENES_PERMITIDOS`. Se comprobó que un sitio cualquiera no recibe la cabecera `Access-Control-Allow-Origin`.
> - Se apagó `x-powered-by` para no anunciar que es Express.
> - Cómo probarlo: `npm run servidor` y abrir `http://localhost:3000/salud`. Los tests están en `tests/servidor.test.js`.

### 2. Salas con código
- Al crear una sala se genera un código corto (por ejemplo 5 letras).
- Otros jugadores entran escribiendo el código.
- Máximo 8 jugadores por sala (igual que en la [[Fase 1 - Ordenar y configurar|Fase 1]]).

> [!tip] Lo que se aprendió (reglas en `servidor/salas.js`)
> - **Separar reglas de red:** `salas.js` no sabe nada de Socket.IO. Se testea llamando funciones, como el motor. Después `app.js` solo conectará los mensajes con estas funciones.
> - **Resultados sin excepciones:** cada función devuelve `{ ok: true, ... }` o `{ ok: false, error, mensaje }`, porque los datos que llegan de afuera pueden venir mal y eso no es un bug del servidor.
> - **Un id secreto por jugador:** sirve para reconectarse (D-007) y por eso **nunca** sale en lo que se manda a todos. A los demás se los identifica por el apodo, único dentro de la sala. Un test comprueba que ningún id aparezca en la vista pública.
> - **Vistas como copias:** `obtener()` devuelve una copia nueva, así que quien la reciba no puede modificar la sala real (también testeado).
> - **Códigos de sala** de 5 caracteres sin `0`, `O`, `1`, `I` ni `L`, que se confunden al dictarlos.
> - **Apodos:** sin espacios de más, de 1 a 16 caracteres (un emoji cuenta 1) y sin caracteres invisibles. Comparados sin distinguir mayúsculas.
> - **Tope de salas** abiertas (500), para que nadie llene la memoria del servidor creando salas.
> - **Cómo se probó que los tests sirven:** se rompieron 5 reglas a propósito (filtrar ids, mostrar la semilla, repetir apodos, saltear el tope de 8, expulsar en carrera) y cada rotura hizo fallar al menos un test. Es *mutation testing* hecho a mano.

### 3. El servidor tira los números
- El cliente **nunca** genera avances. Solo avisa "estoy listo".
- Cuando todos están listos, el servidor crea la carrera con una semilla y juega las rondas.
- Así se evita la trampa ([[07 Riesgos]]).

> [!tip] Lo que se aprendió
> - `arrancar()` elige la **semilla en el servidor** y `avanzarRonda()` juega con el `motor.js` de siempre. Un test comprueba que la carrera de una sala da **exactamente** el mismo podio que el motor corrido directamente con esa semilla.
> - La **semilla se oculta mientras la carrera corre** y se revela al terminar: con la semilla se podrían predecir todos los números que faltan.
> - Los jugadores no mandan nada durante la carrera, así que una desconexión en pleno juego no la afecta: los caballos corren igual.

### 4. Reconexión
- Cada jugador recibe un identificador al entrar y lo guarda en el navegador.
- Si se cae y vuelve, usa ese identificador y recupera su lugar.
- La sala espera un tiempo antes de sacar al jugador.

> [!tip] Reglas ya escritas en `salas.js` (falta conectarlas con Socket.IO)
> - `desconectar()` marca al jugador pero no lo saca; `reconectar()` le devuelve su lugar con su id secreto.
> - `limpiar()` se llama cada tanto: en la espera saca a quien pasó los 30 segundos desconectado (y libera su apodo); en carrera no saca a nadie y solo borra la sala si **todos** se fueron.
> - Si se va el anfitrión, pasa al primero que siga conectado.

### 5. Mensajes

> [!info] Cómo se contestan los pedidos
> El cliente manda cada pedido con una función de respuesta (el **ack**), y el servidor contesta ahí mismo con `{ ok: true, ... }` o `{ ok: false, error, mensaje }`. Por eso no hay un evento `sala-creada` aparte: la respuesta de `crear-sala` ya trae el código. Si el cliente no manda la función, los errores llegan por el evento `error`.

| Mensaje | Dirección | Qué lleva | Para qué |
|---|---|---|---|
| `crear-sala` | cliente → servidor | `{ apodo, meta }` | Crear una sala. Responde `{ codigo, jugadorId, sala }` |
| `unirse` | cliente → servidor | `{ codigo, apodo }` | Entrar a una sala. Responde `{ codigo, jugadorId, sala }` |
| `reconectar` | cliente → servidor | `{ codigo, jugadorId }` | Volver con el id secreto (o desde otra pestaña) |
| `listo` | cliente → servidor | `{ listo }` (por defecto `true`) | Marcarse listo; cuando todos lo están, la carrera arranca sola |
| `configurar` | cliente → servidor | `{ meta }` | Cambiar la meta (solo el anfitrión, mientras se espera) |
| `nueva-carrera` | cliente → servidor | — | Revancha (solo el anfitrión, al terminar) |
| `salir` | cliente → servidor | — | Irse de la sala |
| `estado` | servidor → toda la sala | la vista de la sala | Cada vez que algo cambia y en cada ronda |
| `fin` | servidor → toda la sala | `{ podio, semilla, rondas }` | Al terminar; recién acá se revela la semilla |
| `error` | servidor → un cliente | `{ error, mensaje }` | Errores de pedidos sin ack, o `sesion-reemplazada` |

Después de entrar, el cliente **no vuelve a mandar su `jugadorId`**: el servidor lo guarda en el socket (`socket.data`). Así nadie puede actuar en nombre de otro.

```mermaid
sequenceDiagram
    participant A as Jugador A
    participant S as Servidor
    participant B as Jugador B
    A->>S: crear-sala
    S-->>A: respuesta con el código y el id
    B->>S: unirse (código)
    S-->>A: estado (lobby)
    A->>S: listo
    B->>S: listo
    loop cada ronda
        S-->>A: estado
        S-->>B: estado
    end
    S-->>A: fin (podio)
    S-->>B: fin (podio)
```

> [!tip] Lo que se aprendió (cableado en `servidor/app.js`)
> - **Quién es cada socket:** `socket.data` guarda `codigo` y `jugadorId` después de entrar. Se usa eso y no lo que mande el cliente.
> - **Salas de Socket.IO:** `socket.join(codigo)` y `io.to(codigo).emit(...)` mandan solo a ese grupo. Un test con dos salas comprueba que no se mezclan.
> - **El ritmo lo marca el servidor:** `setInterval` por sala, con una pausa inicial (`msAntesDeLargar`) para que los clientes muestren la largada. Todos los tiempos (`msPorRonda`, tolerancia, intervalo de limpieza) se reciben por parámetro, así los tests corren en milisegundos.
> - **Pestañas duplicadas:** si alguien se reconecta desde otra pestaña, la vieja se desplaza (`sesion-reemplazada`) y su cierre posterior no cuenta como desconexión.
> - **Datos de afuera = no confiables:** los mensajes pueden no ser objetos o faltar el ack. Un test les manda 9 tipos de basura a los 7 mensajes. El tamaño máximo de un mensaje es 10 KB (`maxHttpBufferSize`).
> - **Probar con clientes reales:** `tests/online.test.js` levanta un servidor y varios clientes Socket.IO de verdad (26 pruebas: carrera completa, desconexión en plena carrera, reconexión, pestañas duplicadas, sala llena...). Se corrió 3 veces seguidas para descartar tests inestables.
> - **Límite de lo que prueban los tests:** al romper defensas a propósito, dos de tres roturas no fallaron ningún test porque son capas redundantes (la pestaña vieja ya tiene `socket.data` vacío, y el temporizador de una sala borrada se frena solo en el siguiente tick). Se dejaron igual como defensa en profundidad.
> - **Qué faltaba:** la parte del navegador. Ya está (ver abajo).

> [!tip] Lo que se aprendió (cliente en el navegador)
> - **Mismo patrón que el resto:** `src/online.js` decide y no toca el DOM; `pantalla.js` dibuja; `main.js` conecta. Recibe `crearSocket` y el almacén por parámetro, así se prueba con el servidor real (17 tests en `tests/cliente-online.test.js`).
> - **Cliente copiado en `vendor/`:** en vez de cargar un script desde la dirección que escriba la persona (eso sería ejecutar código ajeno), el cliente de Socket.IO viaja con el juego y se carga con `import()` recién al entrar a "Jugar online". Además funciona desde GitHub Pages.
> - **`sessionStorage` y no `localStorage` para la sesión:** `sessionStorage` es por pestaña, así que dos pestañas son dos jugadores (se puede probar solo) y al recargar una pestaña se vuelve a su sala. La dirección del servidor y el apodo sí se recuerdan en `localStorage`.
> - **No hace falta el evento `fin` en el cliente:** la vista de la sala ya trae podio y semilla, así que quien se reconecta tarde igual ve el final.
> - **La semilla es secreta durante la carrera** y se muestra al terminar; los dos clientes ven la misma.
> - **Pestañas duplicadas:** la vieja recibe `sesion-reemplazada`, pierde la sala y muestra un aviso.
> - **Los datos guardados también son "de afuera":** la sesión se valida al leerla (un JSON corrupto o una URL tipo `javascript:` se ignoran).
> - **Error de prueba, no de código:** una carrera con meta 300 dura ~50 s; la prueba esperaba 40 s y parecía un cuelgue. Antes de culpar al código, se calculó cuánto debía tardar.
> - **Limitación:** se probó en Chromium de escritorio con dos pestañas, no en un celular real ni con otras personas por internet. Desde GitHub Pages (https) solo se puede conectar a `localhost` o a un servidor https: eso se resuelve al publicar el servidor en la Fase 4.

### 6. Tests
- Tests del motor (siguen pasando).
- Tests del servidor: crear sala, unirse, sala llena, código inválido, reconexión (por ejemplo con `socket.io-client` en el test).

## Listo cuando

- [x] Dos navegadores distintos ven la misma carrera *(probado con dos pestañas de Chromium: mismo podio y misma semilla)*
- [x] Las salas se crean y se entra con código
- [x] Los números los tira el servidor, no el cliente
- [x] Un jugador desconectado puede volver *(corte de red y recarga de página, probados)*
- [x] Están implementados `crear-sala`, `unirse`, `listo`, `estado` y `fin`
- [x] Hay tests del servidor y pasan
- [x] Las decisiones de servidor y usuarios están anotadas *(D-006 y D-007; el hosting queda para la Fase 4)*

> [!note] Para estudiar
> Conceptos: HTTP vs WebSocket, eventos, salas (rooms), autoridad del servidor, estado compartido.

Siguiente: [[Fase 4 - Publicar y escalar]]
