---
tags: [carrera-de-caballos, roadmap]
creado: 2026-12-21
---

# 03 · Hoja de ruta

← [[02 Objetivos de escalado]] · Siguiente: [[04 Arquitectura]]

## Las 4 fases

| Fase | Nombre | Qué logro | Depende de |
|---|---|---|---|
| 1 | [[Fase 1 - Ordenar y configurar\|Ordenar y configurar]] | Repo, archivos separados, motor puro, azar con semilla, tests, configuración, GitHub Pages | — |
| 2 | [[Fase 2 - Mejor experiencia\|Mejor experiencia]] | Animación, sonido, historial, estadísticas, fichas virtuales, diseño adaptativo | Fase 1 |
| 3 | [[Fase 3 - Multijugador online\|Multijugador online]] | Node.js + Socket.IO, salas con código, reconexión, tests | Fase 1 (motor) |
| 4 | [[Fase 4 - Publicar y escalar\|Publicar y escalar]] | Deploy, PostgreSQL, ranking, prueba de carga, Redis, logs | Fase 3 |

## Diagrama

```mermaid
flowchart LR
    F0["v1 actual<br/>un solo index.html"] --> F1["Fase 1<br/>Ordenar y configurar"]
    F1 --> F2["Fase 2<br/>Mejor experiencia"]
    F1 --> F3["Fase 3<br/>Multijugador online"]
    F2 --> F3
    F3 --> F4["Fase 4<br/>Publicar y escalar"]
    F4 --> F5["Ideas futuras<br/>PWA, torneos"]
```

> [!note] Fase 2 y Fase 3
> La Fase 2 no es obligatoria antes de la 3: las dos dependen de la 1. Pero hacer la 2 primero me deja una interfaz más prolija para conectar al servidor. Si me aburro de la interfaz, puedo saltar a la 3.

> [!warning] Regla de oro
> Una fase a la vez. Ver [[07 Riesgos]] (querer hacer todo junto).

## Seguimiento

- [x] Fase 1 terminada
- [ ] Fase 2 terminada
- [ ] Fase 3 terminada
- [ ] Fase 4 terminada

Las tareas detalladas están en el [[05 Backlog]].
