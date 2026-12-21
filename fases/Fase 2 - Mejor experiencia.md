---
tags: [carrera-de-caballos, fase, fase-2]
creado: 2026-12-21
---

# Fase 2 · Mejor experiencia

← [[Fase 1 - Ordenar y configurar]] · Siguiente: [[Fase 3 - Multijugador online]]

**Objetivo:** que el juego sea más lindo y más completo para jugar solo, sin tocar las reglas del motor.

## Pasos

### 1. Animación
- Mover los caballos con transiciones de CSS (`transform` + `transition`) en vez de saltos.
- Respetar la preferencia `prefers-reduced-motion`.

### 2. Sonido con silencio
- Sonidos cortos: largada, avance, llegada.
- Botón de **silencio** visible y que se recuerde la elección.
- Nada de sonido automático al abrir la página (los navegadores lo bloquean igual).

### 3. Historial en localStorage
- Guardar cada carrera: fecha, semilla, jugadores, podio.
- Limitar la cantidad (por ejemplo las últimas 50).
- Como se guarda la semilla, se puede **repetir** una carrera ([[Fase 1 - Ordenar y configurar]]).

```js
localStorage.setItem("historial", JSON.stringify(lista));
const lista = JSON.parse(localStorage.getItem("historial") ?? "[]");
```

### 4. Estadísticas
- Victorias por jugador, promedio de rondas, carrera más larga y más corta.
- Se calculan a partir del historial.

### 5. Apuestas con fichas virtuales

> [!danger] Sin dinero real
> Solo fichas virtuales. No se compran con plata, no se canjean y se aclara en pantalla. Ver [[07 Riesgos]].

- Saldo inicial fijo, apuesta antes de largar, pago según el puesto.
- Si el saldo llega a 0, se reinicia.
- Guardar el saldo en `localStorage`.

### 6. Versión celular
- Diseño que se adapte a pantalla angosta (`@media`, `flex`).
- Botones grandes para el dedo.
- Probar en el celular real, no solo en el navegador de la compu.

## Listo cuando

- [ ] Los caballos se mueven con animación suave
- [ ] El sonido se puede silenciar y se recuerda
- [ ] El historial sobrevive a cerrar la pestaña
- [ ] Hay una pantalla de estadísticas con datos correctos
- [ ] Las apuestas usan solo fichas virtuales y está aclarado
- [ ] Se juega bien desde el celular
- [ ] Los tests de la Fase 1 siguen pasando

> [!note] Para estudiar
> Conceptos: transiciones CSS, Web Storage, diseño responsive, serialización con JSON.

Siguiente: [[Fase 3 - Multijugador online]]
