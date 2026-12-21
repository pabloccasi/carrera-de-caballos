# 🐎 Carrera de caballos

Juego de carreras de caballos hecho con HTML, CSS y JavaScript (sin librerías).
Empezó como práctica de Python en 1er año. Plan de escalado en las notas `00 Inicio.md` a `07 Riesgos.md`.

**Jugalo online:** https://pabloccasi.github.io/carrera-de-caballos/

## Reglas

- De 2 a 8 jugadores. Cada ronda, cada caballo avanza de 1 a 8 puntos al azar.
- Gana quien llegue a la meta (por defecto 100). Todos siguen corriendo hasta llegar.
- El podio es por **orden de llegada** (D-001).
- Si varios llegan en la misma ronda, va primero el de más puntos; con iguales puntos, **empatan** (D-002).
- Cada carrera tiene una **semilla**: con la misma semilla sale la misma carrera.

## Estructura

```
index.html      estructura de la página
estilos.css     aspecto
src/motor.js    reglas del juego (sin DOM)
src/azar.js     azar con semilla (mulberry32)
src/sonido.js   efectos de sonido (Web Audio) y silencio
src/historial.js carreras guardadas en localStorage (últimas 50)
src/apuestas.js   fichas virtuales: pagos, validación y billetera (sin dinero real)
src/estadisticas.js números a partir del historial (función pura)
src/almacen.js  acceso seguro a localStorage / sessionStorage
src/online.js   cliente del multijugador: conexión, sala y reconexión (sin DOM)
vendor/         cliente de Socket.IO copiado (ver vendor/LEEME.md)
src/pantalla.js dibuja y lee del DOM
src/main.js     conecta todo
servidor/       servidor Node.js + Socket.IO (app.js lo arma, index.js lo arranca)
tests/          tests con Vitest (motor, azar, historial, apuestas, estadísticas, servidor...)
```

## Cómo usarlo

Los módulos ES no andan abriendo el archivo con doble clic; hace falta un servidor local:

```bash
npm install         # la primera vez (instala las dependencias)
npm start           # el juego en http://localhost:8000 (se adapta a celular, tablet y compu)
npm test            # corre los tests una vez
npm run test:watch  # los vuelve a correr al guardar
```

El multijugador online (Fase 3) necesita además un servidor propio de Node.js:

```bash
npm run servidor    # http://localhost:3000/salud
```

Para probarlo en tu compu: con el servidor y `npm start` andando, abrí
http://localhost:8000 en **dos pestañas**, tocá "🌐 Jugar online" en cada una
(dirección `http://localhost:3000`), creá una sala en una y entrá con el código
en la otra. Cada pestaña es un jugador distinto. Para jugar con otras personas
hace falta publicar el servidor (Fase 4).
