---
tags: [carrera-de-caballos, decisiones]
creado: 2026-12-21
---

# 06 · Decisiones

← [[05 Backlog]] · Siguiente: [[07 Riesgos]]

Para anotar una nueva usá [[Plantilla de decision]].

## Tomadas

### D-001 Podio por orden de llegada

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** todos corren hasta llegar a la meta. El podio se arma según **en qué ronda llegó** cada caballo (el primero que llega es 1°, etc.).
- **Por qué:** es más justo que cortar la carrera cuando llega el primero, y deja que todos terminen.
- **Afecta a:** `motor.js` ([[Fase 1 - Ordenar y configurar]])

### D-002 Llegadas en la misma ronda

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** si varios llegan a la meta en la misma ronda, va primero el que tenga **más puntos** (el que se pasó más de la meta). Si tienen **iguales puntos, empatan** y comparten el puesto.
- **Por qué:** evita desempatar al azar y se puede testear.
- **Afecta a:** cálculo del podio en `motor.js` y sus tests.

> [!example] Ejemplo
> Meta 100. En la misma ronda llegan A con 103, B con 101 y C con 103. Podio: A y C empatan en 1°, B es 3°.

### D-003 Vitest para los tests

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** usar **Vitest** (no Jest) para los tests del motor, del azar y más adelante del servidor.
- **Por qué:** es rápido, usa módulos ES sin configurar nada y tiene la misma forma de escribir tests que Jest (`test`, `expect`), así que lo que aprenda sirve para los dos.
- **Afecta a:** `tests/`, `package.json` ([[Fase 1 - Ordenar y configurar]])

### D-004 Web adaptativa, sin versión para celulares

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** por ahora **no hay versión para celulares**. La primera versión es una web adaptativa (responsive) con media queries: un solo código que se acomoda al tamaño de pantalla.
- **Por qué:** mantener dos versiones duplica el trabajo y los bugs; con una sola web alcanza para empezar.
- **Afecta a:** `estilos.css` ([[Fase 2 - Mejor experiencia]], paso 6). La idea de PWA queda para después ([[Fase 4 - Publicar y escalar]]).

### D-005 Apuestas con fichas virtuales

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:**
  - Las fichas son **virtuales**: sin dinero real, sin compra, sin canje ni retiro. Hay un aviso fijo en pantalla.
  - Saldo inicial de **100 fichas**, guardado en `localStorage`. Si llega a 0 se reinicia en 100.
  - Una apuesta **opcional** por carrera, a un solo caballo, antes de largar. Se descuenta al largar.
  - **1° puesto:** devuelve lo apostado × cantidad de jugadores (el pago justo si todos tienen la misma chance). **2° puesto**, solo con 4 o más jugadores: recupera lo apostado. **Otro puesto:** pierde lo apostado. Un empate en el 1° puesto paga como 1° a todos los empatados (D-002).
  - **Con semilla fija no se puede apostar.**
- **Por qué:** es una forma de practicar estado persistente y reglas con números, sin riesgo de que parezca juego con plata ([[07 Riesgos]]). Con semilla fija ya se sabría el resultado repitiendo la carrera.
- **Afecta a:** `src/apuestas.js` y su pantalla ([[Fase 2 - Mejor experiencia]]).

### D-006 Servidor propio (Node.js + Socket.IO)

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** hacer el multijugador con un **servidor propio** en Node.js + Socket.IO, y no con Supabase ni Firebase.
- **Por qué:** el objetivo es **aprender**: salas, eventos, estado compartido y reconexión son justo lo que se estudia. Además el servidor puede **reusar `motor.js` y `azar.js`** tal cual, así las reglas están en un solo lugar.
- **Contra:** hay que hospedarlo y mantenerlo (ver el hosting, que sigue pendiente). Con un servicio listo habría menos trabajo, pero se aprende menos.
- **Afecta a:** [[Fase 3 - Multijugador online]] y [[Fase 4 - Publicar y escalar]].

### D-007 Apodos, sin registro de usuarios

- **Fecha:** 2026-12-21
- **Estado:** ✅ tomada
- **Decisión:** se entra con un **apodo**, sin cuenta, sin contraseña y sin mail.
  - El apodo se limpia (sin espacios de más), tiene de 1 a 16 caracteres y **no puede repetirse dentro de la misma sala** (sin distinguir mayúsculas).
  - Para **reconectarse**, el navegador guarda un identificador al azar que el servidor entrega al entrar. Ese identificador es lo que identifica a la persona, no el apodo.
- **Por qué:** es lo más simple para empezar y no hay datos personales que cuidar.
- **Consecuencias:** cualquiera puede usar el apodo de otro (en salas distintas). No hay ranking global confiable por persona: en la [[Fase 4 - Publicar y escalar|Fase 4]] el ranking será por apodo. Las **fichas y apuestas** quedan fuera de la Fase 3 (hoy viven en el navegador y no sirven para jugar online).
- **Se podría cambiar después:** agregar cuentas más adelante sin rehacer las salas.

## Pendientes

| Tema | Opciones | Se decide en |
|---|---|---|
| Hosting del servidor | Render, Railway, Fly.io | [[Fase 4 - Publicar y escalar]] |

> [!tip] Cómo decidir
> Anotá opciones, ventajas y desventajas, y elegí con una fecha. Una decisión pendiente que no frena nada puede esperar.
