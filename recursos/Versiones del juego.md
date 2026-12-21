---
tags: [carrera-de-caballos, recursos, versiones]
creado: 2026-12-21
---

# Versiones del juego

Volver a [[00 Inicio]] · Estado: [[01 Estado actual]]

## v0 — Python

- **Archivo:** `Juego de carreras.py`
- **Dónde está:** en mi OneDrive: `Desarrollo de Software/1er año/Introducción a la programación/prácticas con phyton`
- **Qué hace:** 4 jugadores (variables sueltas), cada ronda avanzan de 1 a 8 al azar, la meta está en 100.
- **Para qué la guardo:** es el origen del juego y sirve para comparar reglas con la versión web.

## v1 — Web

- **Archivo:** `index.html` (HTML + CSS + JS juntos)
- **Qué agregó respecto de v0:**
  - lista de jugadores en vez de variables sueltas
  - botón de próxima ronda y modo automático
  - caballos 🐎 dados vuelta para mirar a la meta
  - todos corren hasta la meta; podio por orden de llegada ([[06 Decisiones#D-001 Podio por orden de llegada|D-001]])
  - misma ronda: más puntos primero, iguales puntos empatan ([[06 Decisiones#D-002 Llegadas en la misma ronda|D-002]])
- **Limitaciones:** ver [[01 Estado actual]].

## Próximas versiones

| Versión | Fase | Novedad principal |
|---|---|---|
| v2 | [[Fase 1 - Ordenar y configurar]] | Código ordenado, tests, configurable |
| v3 | [[Fase 2 - Mejor experiencia]] | Animación, sonido, historial, fichas |
| v4 | [[Fase 3 - Multijugador online]] | Multijugador online |
| v5 | [[Fase 4 - Publicar y escalar]] | Publicado, con ranking y escalable |

> [!tip] Idea
> Guardar un tag de git por versión (`v1`, `v2`, ...) para poder volver a cada una.
