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
- [ ] Salas con código — reglas listas en `servidor/salas.js`; falta conectarlas con Socket.IO
- [ ] El servidor tira los números con `motor.js` — `avanzarRonda()` listo; falta el ritmo (temporizador) y el envío a los clientes
- [ ] Mensajes: crear-sala, unirse, listo, estado, fin
- [ ] Reconexión — reglas listas (`desconectar`, `reconectar`, `limpiar`); falta conectarlas con Socket.IO
- [ ] Tests del servidor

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
