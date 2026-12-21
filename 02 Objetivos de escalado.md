---
tags: [carrera-de-caballos, objetivos]
creado: 2026-12-21
---

# 02 · Objetivos de escalado

← [[01 Estado actual]] · Siguiente: [[03 Hoja de ruta]]

"Escalar" acá significa tres cosas distintas. Cada una tiene criterios de éxito para saber cuándo la cumplí.

## 1. Escalar el código

Que se pueda seguir agregando cosas sin que todo se rompa.

- [x] La lógica del juego vive en un módulo sin DOM (`motor.js`)
- [x] Hay tests automáticos del motor y pasan
- [x] Una carrera con la misma semilla da siempre el mismo resultado
- [x] El proyecto está en GitHub con commits claros
- [x] Puedo cambiar la cantidad de jugadores sin tocar el motor

## 2. Escalar el juego

Que haya más para hacer y que sea más lindo jugar.

- [x] Se configuran de 2 a 8 jugadores, la meta y la velocidad
- [x] Hay animación y sonido (con botón de silencio)
- [ ] El historial y las estadísticas se guardan entre sesiones — historial listo, faltan las estadísticas
- [ ] Se puede apostar con fichas virtuales (sin dinero real)
- [ ] Se juega cómodo en pantallas chicas y grandes (una sola web adaptativa con media queries)

## 3. Escalar los usuarios

Que juegue más gente al mismo tiempo, no solo yo.

- [ ] Dos personas en navegadores distintos ven la misma carrera
- [ ] El servidor tira los números, no el cliente
- [ ] Si alguien se desconecta, puede volver a la sala
- [ ] Aguanta 50 salas simultáneas en una prueba de carga
- [ ] Hay ranking guardado en una base de datos

> [!example] Ejemplo de criterio bien escrito
> Mal: "que ande rápido". Bien: "50 salas simultáneas con respuesta menor a 200 ms en la prueba de carga". Un criterio tiene que poder medirse.

## Relación con las fases

| Objetivo | Fases principales |
|---|---|
| Código | [[Fase 1 - Ordenar y configurar\|Fase 1]] |
| Juego | [[Fase 2 - Mejor experiencia\|Fase 2]] |
| Usuarios | [[Fase 3 - Multijugador online\|Fase 3]] y [[Fase 4 - Publicar y escalar\|Fase 4]] |
