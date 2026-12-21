---
tags: [carrera-de-caballos, riesgos]
creado: 2026-12-21
---

# 07 · Riesgos

← [[06 Decisiones]] · Volver a [[00 Inicio]]

| Riesgo | Qué pasa | Cómo prevenirlo |
|---|---|---|
| **Trampa con el azar** | En multijugador, un jugador modifica el cliente y se da números altos | El servidor tira los números; el cliente solo muestra ([[Fase 3 - Multijugador online]]) |
| **Desconexiones** | Alguien pierde internet y la carrera se rompe o queda trabada | Reconexión con identificador de jugador y la sala espera un tiempo |
| **Romper lo que anda** | Al refactorizar, dejo de cumplir reglas como [[06 Decisiones#D-002 Llegadas en la misma ronda\|D-002]] | Tests del motor antes de tocar nada; commits chicos en git |
| **Bugs no reproducibles** | "Una vez falló y no sé por qué" | Azar con semilla: guardo la semilla y repito la carrera ([[Fase 1 - Ordenar y configurar]]) |
| **Costos** | Hosting, base de datos o Redis empiezan a cobrar | Usar planes gratis al principio, poner límites y revisar la factura ([[Fase 4 - Publicar y escalar]]) |
| **Apuestas que parezcan juego con plata** | Se confunden con apuestas reales o con juego de azar | Solo fichas virtuales, sin compra con dinero ni retiro; aclararlo en pantalla ([[Fase 2 - Mejor experiencia]]). ✅ Hecho: aviso fijo en el bloque de apuestas, sin compra ni canje, y sin apuestas con semilla fija |
| **Querer hacer todo junto** | Empiezo 5 cosas, no termino ninguna y me canso | Una fase a la vez; no avanzar sin completar "Listo cuando" ([[03 Hoja de ruta]]) |

> [!danger] Apuestas
> Nunca dinero real. Si alguna vez el juego se publica con apuestas, hay que revisar las leyes de juegos de azar. Mientras sean fichas virtuales sin valor, el riesgo es bajo, pero hay que dejarlo bien claro.

> [!tip] Revisión
> Al terminar cada fase, releer esta tabla y agregar lo nuevo que haya aparecido.
