# vendor/

`socket.io.esm.min.js` es el cliente de Socket.IO **4.8.4**, copiado tal cual de
`node_modules/socket.io-client/dist/socket.io.esm.min.js` (licencia MIT).

Está acá, y no en un CDN, para que el juego funcione desde GitHub Pages sin
cargar código de otro sitio. Para actualizarlo:

    npm install socket.io-client@latest --save-dev
    cp node_modules/socket.io-client/dist/socket.io.esm.min.js vendor/

Conviene que el cliente y el servidor (`socket.io` en package.json) tengan la
misma versión mayor.
