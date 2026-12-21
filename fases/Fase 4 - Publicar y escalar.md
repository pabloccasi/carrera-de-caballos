---
tags: [carrera-de-caballos, fase, fase-4]
creado: 2026-12-21
---

# Fase 4 · Publicar y escalar

← [[Fase 3 - Multijugador online]] · Volver a [[03 Hoja de ruta]]

**Objetivo:** que el juego online esté publicado, guarde datos y aguante mucha gente. Diagrama final en [[04 Arquitectura]].

## Pasos

### 1. Deploy
- Elegir hosting: **Render, Railway o Fly.io** (decisión pendiente en [[06 Decisiones]]).
- Variables de entorno para configuración (puerto, URL de la base).
- Probar con gente real en celulares y compus distintas.

> [!warning] Costos
> Mirar los límites del plan gratis y poner alertas. Ver [[07 Riesgos]].

### 2. PostgreSQL
- Tablas básicas: jugadores, partidas, resultados.
- Guardar el resultado al terminar cada carrera, con su semilla.
- Migraciones simples (scripts SQL versionados en el repo).

### 3. Ranking
- Victorias, partidas jugadas, promedio de puesto.
- Pantalla de ranking que lea de PostgreSQL.

### 4. Prueba de carga con 50 salas
- Herramienta: **Artillery** o **k6**.
- Escenario: 50 salas simultáneas, varios jugadores por sala, carreras completas.
- Medir tiempo de respuesta, errores y uso de memoria.
- Anotar los resultados en una nota nueva de esta bóveda.

### 5. Redis
- Para correr **varias instancias** del servidor.
- Adaptador de Socket.IO sobre Redis para que las instancias se comuniquen.
- Estado de salas activas en Redis.
- Repetir la prueba de carga y comparar con el antes.

### 6. Logs
- Registrar creación de salas, errores, desconexiones y duración de carreras.
- Formato simple y con nivel (info, warn, error).
- No guardar datos personales de más.

### 7. Ideas para después
- **PWA**: instalable en el celular.
- **Torneos**: varias carreras con puntaje acumulado.
- Más tipos de pista o eventos en carrera.

## Listo cuando

- [ ] El servidor está publicado y se puede entrar con un link
- [ ] Las partidas terminadas se guardan en PostgreSQL
- [ ] Hay ranking visible
- [ ] La prueba de carga con 50 salas se hizo y está documentada
- [ ] Funciona con más de una instancia usando Redis
- [ ] Hay logs útiles para encontrar errores
- [ ] Revisé [[07 Riesgos]] y actualicé lo nuevo

> [!note] Para estudiar
> Conceptos: variables de entorno, SQL, pruebas de carga, escalado horizontal, caché y mensajería.

Fase anterior: [[Fase 3 - Multijugador online]]
