const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
const path = require('path');

const GameEngine = require('./GameEngine');
const gameEngine = new GameEngine();

const PORT = process.env.PORT || 3000;

// Servir archivos estáticos
app.use(express.static(path.join(__dirname, '../public')));

app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Manejar conexiones de Socket.IO
io.on('connection', (socket) => {
  console.log(`Nuevo jugador conectado: ${socket.id}`);

  // Jugador se une con username
  socket.on('join', (username) => {
    gameEngine.addPlayer(socket.id, username);
    socket.emit('init', {
      playerId: socket.id,
      gameState: gameEngine.getGameState()
    });
  });

  // Actualizar dirección del movimiento
  socket.on('move', (target) => {
    gameEngine.updatePlayerTarget(socket.id, target);
  });

  // Boost
  socket.on('boost', () => {
    gameEngine.playerBoost(socket.id);
  });

  // Split
  socket.on('split', () => {
    gameEngine.playerSplit(socket.id);
  });

  // Desconexión
  socket.on('disconnect', () => {
    console.log(`Jugador desconectado: ${socket.id}`);
    gameEngine.removePlayer(socket.id);
  });
});

// Loop del juego - actualizar 60 veces por segundo
setInterval(() => {
  gameEngine.update();
  io.emit('update', gameEngine.getGameState());
}, 1000 / 60);

// Enviar eventos especiales
gameEngine.on('event', (eventData) => {
  io.emit('gameEvent', eventData);
});

// Iniciar servidor
http.listen(PORT, () => {
  console.log(`🎮 Servidor Agar.io ejecutándose en http://localhost:${PORT}`);
});
