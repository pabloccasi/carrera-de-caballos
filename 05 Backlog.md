---
tags: [carrera-de-caballos, backlog]
creado: 2026-12-21
---

# 05 · Backlog

← [[04 Arquitectura]] · Siguiente: [[06 Decisiones]]

Todas las tareas, agrupadas por fase. El detalle está en cada nota de fase.

## Fase 1 — [[Fase 1 - Ordenar y configurar]]

- [x] Crear repo en GitHub y primer commit con el `index.html` actual
- [x] Separar en `index.html`, `estilos.css` y `src/`
- [x] Extraer `motor.js` sin DOM
- [x] Crear `azar.js` con mulberry32
- [x] Hacer que el motor reciba el azar como parámetro
- [x] Escribir tests del motor (podio, empates, llegada)
- [x] Pantalla de configuración: 2 a 8 jugadores
- [x] Configurar meta y velocidad
- [x] Publicar en GitHub Pages

## Fase 2 — [[Fase 2 - Mejor experiencia]]

- [x] Animación del avance de los caballos
- [x] Sonido con botón de silencio
- [x] Guardar historial en `localStorage`
- [x] Pantalla de estadísticas
- [x] Apuestas con fichas virtuales
- [x] Diseño adaptativo con media queries (sin versión aparte para celulares)

## Fase 3 — [[Fase 3 - Multijugador online]]

- [x] Servidor Node.js con Socket.IO
- [x] Salas con código (servidor) — falta la pantalla en el navegador
- [x] El servidor tira los números con `motor.js`
- [x] Mensajes: crear-sala, unirse, listo, estado, fin (más reconectar, configurar, nueva-carrera y salir)
- [ ] Reconexión — el servidor está listo; falta que el navegador guarde el id y se reconecte solo
- [x] Tests del servidor

## Fase 4 — [[Fase 4 - Publicar y escalar]]

- [ ] Deploy en Render, Railway o Fly.io
- [ ] PostgreSQL para historial
- [ ] Ranking
- [ ] Prueba de carga con 50 salas
- [ ] Redis para varias instancias
- [ ] Logs
- [ ] Ideas futuras: PWA, torneos

## Sueltas (sin fase todavía)

- [ ] Resolver las decisiones pendientes de [[06 Decisiones]]
- [ ] Revisar [[07 Riesgos]] al terminar cada fase
