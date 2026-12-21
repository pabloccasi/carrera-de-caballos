---
tags: [carrera-de-caballos, arquitectura]
creado: 2026-12-21
---

# 04 · Arquitectura

← [[03 Hoja de ruta]] · Siguiente: [[05 Backlog]]

## Estructura de archivos después de la Fase 1

```text
carrera-de-caballos/
├── index.html          # solo la estructura de la página
├── estilos.css         # solo el aspecto
├── src/
│   ├── motor.js        # reglas del juego, SIN DOM
│   ├── azar.js         # generador con semilla (mulberry32)
│   ├── pantalla.js     # dibuja en el DOM y maneja botones
│   └── main.js         # une todo
├── tests/
│   ├── motor.test.js
│   └── azar.test.js
├── package.json
└── README.md
```

| Archivo | Responsabilidad | Regla |
|---|---|---|
| `motor.js` | Estado de la carrera, avanzar rondas, calcular podio | Nunca usa `document` ni `window` |
| `azar.js` | Números al azar reproducibles | Misma semilla → misma secuencia |
| `pantalla.js` | Mostrar el estado y capturar clics | No decide reglas, solo muestra |
| `main.js` | Crea el motor, el azar y la pantalla | Pegamento, casi sin lógica |

> [!tip] Por qué sirve separar así
> Como `motor.js` no toca el DOM, el mismo archivo corre en el navegador, en los tests y más adelante en el servidor Node.js de la [[Fase 3 - Multijugador online|Fase 3]].

Detalle de pasos: [[Fase 1 - Ordenar y configurar]].

## Archivos del servidor (Fase 3)

```text
servidor/
├── index.js    # arranca el servidor (npm run servidor)
├── app.js      # arma Express + Socket.IO: conecta mensajes con salas.js
└── salas.js    # REGLAS de las salas, sin Socket.IO (importa motor.js y azar.js)
```

Es el mismo reparto que en el navegador: `salas.js` decide (como `motor.js`), `app.js` conecta (como `main.js`).

## Archivos del cliente online (Fase 3)

```text
src/
├── online.js      # controlador: conexión, sala, sesión guardada y reconexión (sin DOM)
├── almacen.js     # ahora también sirve para sessionStorage
├── pantalla.js    # + dibujarOnline() y modoCarrera('solo' | 'online')
└── main.js        # + conecta los botones y reacciona a los cambios del controlador
vendor/
└── socket.io.esm.min.js   # cliente de Socket.IO copiado (se carga recién al jugar online)
```

`online.js` sigue el mismo patrón que el resto: no toca el DOM, recibe todo lo externo por parámetro (`crearSocket`, `almacen`, `alCambiar`) y por eso se prueba contra el servidor real en `tests/cliente-online.test.js`.

## Arquitectura online (Fase 3)

```mermaid
flowchart LR
    N1["Navegador 1<br/>pantalla.js"] <-->|WebSocket| S
    N2["Navegador 2<br/>pantalla.js"] <-->|WebSocket| S
    N3["Navegador 3<br/>pantalla.js"] <-->|WebSocket| S
    S["Servidor Node.js<br/>Socket.IO + salas<br/>reusa motor.js"] <--> DB[("Base de datos")]
```

- El cliente **pide** (crear sala, unirse, listo) y el servidor **decide** (tira los números con `motor.js`).
- Los navegadores solo dibujan el estado que les llega.

Mensajes y detalle: [[Fase 3 - Multijugador online]].

## Arquitectura con varias instancias (Fase 4)

```mermaid
flowchart TB
    U["Navegadores"] --> LB["Balanceador de carga"]
    LB --> A["Instancia A<br/>Node.js"]
    LB --> B["Instancia B<br/>Node.js"]
    LB --> C["Instancia C<br/>Node.js"]
    A <--> R[("Redis<br/>mensajes entre instancias<br/>y estado de salas")]
    B <--> R
    C <--> R
    A --> P[("PostgreSQL<br/>usuarios, historial, ranking")]
    B --> P
    C --> P
```

> [!note] Para qué Redis
> Si dos jugadores de la misma sala caen en instancias distintas, las instancias necesitan avisarse entre sí. Redis hace de "centro de mensajes" (con el adaptador de Socket.IO) y guarda el estado de las salas activas. PostgreSQL guarda lo que tiene que durar: usuarios, partidas terminadas y ranking.

Detalle: [[Fase 4 - Publicar y escalar]].

## Preguntas para estudiar

- ¿Por qué el servidor tira los números y no el cliente? (ver [[07 Riesgos]])
- ¿Qué pasa si dos instancias no comparten estado?
- ¿Qué diferencia hay entre HTTP y WebSocket?
