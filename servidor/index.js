// index.js — arranca el servidor: `npm run servidor`
import { crearServidor } from "./app.js";

const PUERTO = Number(process.env.PORT) || 3000;

const servidor = crearServidor();
const puerto = await servidor.iniciar(PUERTO);
console.log(`Servidor escuchando en http://localhost:${puerto}  (probá /salud)`);

// Ctrl+C: cerrar prolijo.
process.on("SIGINT", async () => {
  await servidor.cerrar();
  process.exit(0);
});
