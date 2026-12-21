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

### 3. El servidor tira los números
- El cliente **nunca** genera avances. Solo avisa "estoy listo".
- Cuando todos están listos, el servidor crea la carrera con una semilla y juega las rondas.
- Así se evita la trampa ([[07 Riesgos]]).

### 4. Reconexión
- Cada jugador recibe un identificador al entrar y lo guarda en el navegador.
- Si se cae y vuelve, usa ese identificador y recupera su lugar.
- La sala espera un tiempo antes de sacar al jugador.

### 5. Mensajes

| Mensaje | Dirección | Qué lleva | Para qué |
|---|---|---|---|
| `crear-sala` | cliente → servidor | apodo, configuración (meta, jugadores) | Crear una sala nueva |
| `sala-creada` | servidor → cliente | código de sala, id de jugador | Confirmar y dar el código |
| `unirse` | cliente → servidor | código, apodo | Entrar a una sala |
| `listo` | cliente → servidor | código, id de jugador | Avisar que está listo para largar |
| `estado` | servidor → clientes | posiciones, ronda, jugadores | Actualizar la pantalla en cada ronda |
| `fin` | servidor → clientes | podio, semilla | Mostrar el resultado final |
| `error` | servidor → cliente | mensaje | Avisar sala llena, código inexistente, etc. |

```mermaid
sequenceDiagram
    participant A as Jugador A
    participant S as Servidor
    participant B as Jugador B
    A->>S: crear-sala
    S-->>A: sala-creada (código)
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

### 6. Tests
- Tests del motor (siguen pasando).
- Tests del servidor: crear sala, unirse, sala llena, código inválido, reconexión (por ejemplo con `socket.io-client` en el test).

## Listo cuando

- [ ] Dos navegadores distintos ven la misma carrera
- [ ] Las salas se crean y se entra con código
- [ ] Los números los tira el servidor, no el cliente
- [ ] Un jugador desconectado puede volver
- [ ] Están implementados `crear-sala`, `unirse`, `listo`, `estado` y `fin`
- [ ] Hay tests del servidor y pasan
- [ ] Las decisiones de servidor y usuarios están anotadas

> [!note] Para estudiar
> Conceptos: HTTP vs WebSocket, eventos, salas (rooms), autoridad del servidor, estado compartido.

Siguiente: [[Fase 4 - Publicar y escalar]]
