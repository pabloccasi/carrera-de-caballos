---
tags: [carrera-de-caballos, fase, fase-1]
creado: 2026-12-21
---

# Fase 1 · Ordenar y configurar

← [[03 Hoja de ruta]] · Siguiente: [[Fase 2 - Mejor experiencia]]

**Objetivo:** que el código quede ordenado, probado y configurable, sin cambiar cómo se juega. Es la base de todo lo demás ([[04 Arquitectura]]).

## Pasos

### 1. Repo en GitHub
- `git init`, `.gitignore` (con `node_modules/`) y primer commit con el `index.html` tal cual está.
- Crear el repo en GitHub y hacer `push`.

> [!tip] Por qué primero
> Con el primer commit hecho, cualquier error de los pasos siguientes se puede deshacer.

### 2. Separar archivos
- `index.html` (estructura), `estilos.css` (aspecto), `src/` (JS).
- Cargar el JS con `<script type="module">`.
- Probar que anda igual que antes.

### 3. Motor puro (`motor.js`)
Sacar toda la lógica que no necesita el DOM:
- crear la carrera (jugadores, meta)
- jugar una ronda
- detectar llegadas
- calcular el podio según [[06 Decisiones#D-001 Podio por orden de llegada|D-001]] y [[06 Decisiones#D-002 Llegadas en la misma ronda|D-002]]

```js
// idea de la forma de las funciones
export function crearCarrera({ jugadores, meta = 100, azar }) { /* ... */ }
export function jugarRonda(carrera) { /* devuelve el estado nuevo */ }
export function calcularPodio(carrera) { /* ... */ }
```

> [!warning] Regla
> `motor.js` no puede usar `document`, `window` ni `Math.random()`. El azar le llega como parámetro.

### 4. Azar con semilla (`azar.js`)
Usar **mulberry32**: un generador chico que da siempre la misma secuencia para la misma semilla.

```js
export function mulberry32(semilla) {
  let a = semilla >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// avance de 1 a 8
const azar = mulberry32(12345);
const avance = 1 + Math.floor(azar() * 8);
```

- Mostrar la semilla en pantalla para poder repetir una carrera.

### 5. Tests del motor
Primero resolver la decisión pendiente **Vitest vs Jest** ([[06 Decisiones]]). Casos mínimos:
- con la misma semilla, la carrera da el mismo resultado
- el avance siempre está entre 1 y 8
- llega primero el que pasa la meta antes
- misma ronda: va primero el de más puntos
- misma ronda e iguales puntos: empatan
- todos terminan antes de cerrar la carrera

### 6. Configuración
- De **2 a 8 jugadores** (nombres editables).
- **Meta** (por ejemplo 50 a 300).
- **Velocidad** del modo automático.
- Validar los valores (no aceptar 0 ni 100 jugadores).

### 7. GitHub Pages
- Activar Pages sobre la rama principal.
- Probar el link público y anotarlo en el `README.md`.

## Listo cuando

- [ ] El proyecto está en GitHub con commits claros
- [ ] Hay archivos separados y el juego anda igual que antes
- [ ] `motor.js` no usa DOM ni `Math.random()`
- [ ] Misma semilla = misma carrera
- [ ] Los tests del motor pasan (incluyendo D-001 y D-002)
- [ ] Se configuran 2 a 8 jugadores, meta y velocidad
- [ ] El juego está online en GitHub Pages

> [!note] Para estudiar
> Conceptos de esta fase: módulos ES (`import`/`export`), función pura, pseudoaleatorio, test unitario.

Siguiente: [[Fase 2 - Mejor experiencia]]
