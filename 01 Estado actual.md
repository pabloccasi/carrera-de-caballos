---
tags: [carrera-de-caballos, estado]
creado: 2026-12-21
---

# 01 · Estado actual

← [[00 Inicio]] · Siguiente: [[02 Objetivos de escalado]]

## Qué hay hoy

Una versión web (**v1**) en un solo `index.html` con HTML + CSS + JS juntos. Viene de la práctica en Python ([[Versiones del juego]]).

- Lista de jugadores en vez de variables sueltas
- Botón de **próxima ronda** y **modo automático**
- Caballos (emoji 🐎) dados vuelta para que miren a la meta
- Todos corren hasta llegar a la meta; el podio es por **orden de llegada** ([[06 Decisiones#D-001 Podio por orden de llegada|D-001]])
- Si varios llegan en la misma ronda, va primero el de más puntos; con iguales puntos, **empatan** ([[06 Decisiones#D-002 Llegadas en la misma ronda|D-002]])

Reglas base: 4 jugadores, cada ronda avanzan de 1 a 8 al azar, la meta está en 100.

## Qué limita el crecimiento

| # | Problema | Por qué molesta |
|---|---|---|
| 1 | **Todo en un archivo** | Cualquier cambio toca todo; cuesta encontrar cosas |
| 2 | **Lógica pegada al DOM** | No se puede probar la carrera sin abrir el navegador, ni reusarla en un servidor |
| 3 | **Valores fijos** | 4 jugadores, meta 100 y avance 1–8 están escritos en el código |
| 4 | **Azar no reproducible** | `Math.random()` no deja repetir una carrera ni testear con resultados conocidos |
| 5 | **Sin guardado** | Al cerrar la pestaña se pierde todo |
| 6 | **Sin tests ni repo** | Si rompo algo no me entero; no hay historial de cambios |
| 7 | **Una sola pantalla** | No hay menú, configuración ni historial |

> [!warning] El problema más importante
> El #2 (lógica pegada al DOM) bloquea casi todo lo demás: tests, multijugador y servidor. Es lo primero que hay que separar. Ver [[Fase 1 - Ordenar y configurar]].

## Cómo se conecta con el plan

- Los problemas 1, 2, 3, 4 y 6 se resuelven en la [[Fase 1 - Ordenar y configurar|Fase 1]].
- Los problemas 5 y 7 se resuelven en la [[Fase 2 - Mejor experiencia|Fase 2]].
- El multijugador necesita todo lo anterior: [[Fase 3 - Multijugador online|Fase 3]].
