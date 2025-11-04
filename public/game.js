// Conexión con el servidor
const socket = io();

// Elementos del DOM
const menu = document.getElementById('menu');
const game = document.getElementById('game');
const deathScreen = document.getElementById('deathScreen');
const usernameInput = document.getElementById('username');
const playButton = document.getElementById('playButton');
const respawnButton = document.getElementById('respawnButton');
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const minimapCanvas = document.getElementById('minimapCanvas');
const minimapCtx = minimapCanvas.getContext('2d');

// Estado del juego
let gameState = {
  players: [],
  food: [],
  specialFood: [],
  worldSize: 6000,
  leaderboard: []
};

let myPlayerId = null;
let mousePos = { x: 0, y: 0 };
let camera = { x: 0, y: 0, zoom: 1 };
let isPlaying = false;
let startTime = 0;

// Partículas para efectos visuales
let particles = [];

// Configuración del canvas
function resizeCanvas() {
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
}

resizeCanvas();
window.addEventListener('resize', resizeCanvas);

// Eventos de Socket.IO
socket.on('init', (data) => {
  myPlayerId = data.playerId;
  gameState = data.gameState;
  startGame();
});

socket.on('update', (data) => {
  gameState = data;
  updateLeaderboard();
});

socket.on('gameEvent', (eventData) => {
  showEventMessage(eventData);
  createEventParticles(eventData);
});

// Manejo del menú
playButton.addEventListener('click', joinGame);
respawnButton.addEventListener('click', joinGame);

usernameInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    joinGame();
  }
});

function joinGame() {
  const username = usernameInput.value.trim() || `Player${Math.floor(Math.random() * 1000)}`;
  socket.emit('join', username);
}

function startGame() {
  menu.style.display = 'none';
  deathScreen.style.display = 'none';
  game.style.display = 'block';
  isPlaying = true;
  startTime = Date.now();
  gameLoop();
}

function gameOver() {
  isPlaying = false;
  const playTime = Math.floor((Date.now() - startTime) / 1000);
  const minutes = Math.floor(playTime / 60);
  const seconds = playTime % 60;

  document.getElementById('finalScore').textContent = document.getElementById('score').textContent;
  document.getElementById('playTime').textContent = `${minutes}:${seconds.toString().padStart(2, '0')}`;

  deathScreen.style.display = 'flex';
}

// Controles del mouse
canvas.addEventListener('mousemove', (e) => {
  const rect = canvas.getBoundingClientRect();
  mousePos.x = e.clientX - rect.left;
  mousePos.y = e.clientY - rect.top;

  // Enviar posición al servidor en coordenadas del mundo
  const worldX = (mousePos.x - canvas.width / 2) / camera.zoom + camera.x;
  const worldY = (mousePos.y - canvas.height / 2) / camera.zoom + camera.y;

  socket.emit('move', { x: worldX, y: worldY });
});

// Controles de teclado
window.addEventListener('keydown', (e) => {
  if (!isPlaying) return;

  if (e.code === 'Space') {
    e.preventDefault();
    socket.emit('split');
  }

  if (e.code === 'KeyW') {
    e.preventDefault();
    socket.emit('boost');
    createBoostParticles();
  }
});

// Sistema de renderizado
function gameLoop() {
  if (!isPlaying) return;

  updateCamera();
  render();
  updateParticles();

  requestAnimationFrame(gameLoop);
}

function updateCamera() {
  const player = gameState.players.find(p => p.id === myPlayerId);

  if (!player || player.cells.length === 0) {
    if (isPlaying) {
      gameOver();
    }
    return;
  }

  // Centrar cámara en el jugador
  let totalX = 0, totalY = 0, totalMass = 0;

  player.cells.forEach(cell => {
    totalX += cell.x * cell.mass;
    totalY += cell.y * cell.mass;
    totalMass += cell.mass;
  });

  const targetX = totalX / totalMass;
  const targetY = totalY / totalMass;

  // Suavizar movimiento de cámara
  camera.x += (targetX - camera.x) * 0.1;
  camera.y += (targetY - camera.y) * 0.1;

  // Ajustar zoom basado en el tamaño del jugador
  const targetZoom = Math.max(0.4, Math.min(1, 1000 / (totalMass + 500)));
  camera.zoom += (targetZoom - camera.zoom) * 0.05;

  // Actualizar score
  document.getElementById('score').textContent = Math.floor(player.score);
}

function render() {
  // Limpiar canvas
  ctx.fillStyle = '#f0f0f0';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();

  // Aplicar transformación de cámara
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Renderizar grid
  renderGrid();

  // Renderizar comida
  gameState.food.forEach(food => renderFood(food));
  gameState.specialFood.forEach(food => renderSpecialFood(food));

  // Renderizar jugadores (primero los más grandes)
  const sortedPlayers = [...gameState.players].sort((a, b) => {
    const massA = a.cells.reduce((sum, c) => sum + c.mass, 0);
    const massB = b.cells.reduce((sum, c) => sum + c.mass, 0);
    return massA - massB;
  });

  sortedPlayers.forEach(player => {
    player.cells.forEach(cell => renderCell(cell, player));
  });

  // Renderizar partículas
  particles.forEach(p => renderParticle(p));

  ctx.restore();

  // Renderizar minimapa
  renderMinimap();
}

function renderGrid() {
  const gridSize = 100;
  const startX = Math.floor(camera.x - canvas.width / 2 / camera.zoom / gridSize) * gridSize;
  const startY = Math.floor(camera.y - canvas.height / 2 / camera.zoom / gridSize) * gridSize;
  const endX = camera.x + canvas.width / 2 / camera.zoom;
  const endY = camera.y + canvas.height / 2 / camera.zoom;

  ctx.strokeStyle = '#e0e0e0';
  ctx.lineWidth = 2 / camera.zoom;

  // Líneas verticales
  for (let x = startX; x < endX; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, endY);
    ctx.stroke();
  }

  // Líneas horizontales
  for (let y = startY; y < endY; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(endX, y);
    ctx.stroke();
  }

  // Borde del mundo
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 10 / camera.zoom;
  ctx.strokeRect(0, 0, gameState.worldSize, gameState.worldSize);
}

function renderFood(food) {
  ctx.fillStyle = food.color;
  ctx.shadowBlur = 5;
  ctx.shadowColor = food.color;

  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius, 0, Math.PI * 2);
  ctx.fill();

  ctx.shadowBlur = 0;
}

function renderSpecialFood(food) {
  ctx.save();

  // Efecto de brillo pulsante
  const time = Date.now() / 1000;
  const pulse = Math.sin(time * 3) * 0.2 + 1;

  ctx.fillStyle = food.color;
  ctx.shadowBlur = 20 * pulse;
  ctx.shadowColor = food.color;

  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Anillo exterior
  ctx.strokeStyle = food.color;
  ctx.lineWidth = 3;
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius * 1.5 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function renderCell(cell, player) {
  ctx.save();

  // Sombra
  ctx.shadowBlur = 20;
  ctx.shadowColor = 'rgba(0, 0, 0, 0.3)';

  // Cuerpo de la célula
  ctx.fillStyle = cell.color;
  ctx.beginPath();
  ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
  ctx.fill();

  // Borde
  ctx.strokeStyle = darkenColor(cell.color);
  ctx.lineWidth = Math.max(2, cell.radius * 0.05);
  ctx.stroke();

  ctx.shadowBlur = 0;

  // Efecto de brillo
  const gradient = ctx.createRadialGradient(
    cell.x - cell.radius * 0.3,
    cell.y - cell.radius * 0.3,
    0,
    cell.x,
    cell.y,
    cell.radius
  );

  gradient.addColorStop(0, 'rgba(255, 255, 255, 0.4)');
  gradient.addColorStop(0.5, 'rgba(255, 255, 255, 0.1)');
  gradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
  ctx.fill();

  // Nombre
  const fontSize = Math.max(14, cell.radius * 0.3);
  ctx.font = `bold ${fontSize}px Arial`;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 3;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeText(player.username, cell.x, cell.y - cell.radius * 0.1);
  ctx.fillText(player.username, cell.x, cell.y - cell.radius * 0.1);

  // Masa
  const mass = Math.floor(cell.mass);
  ctx.font = `${fontSize * 0.8}px Arial`;
  ctx.strokeText(mass, cell.x, cell.y + cell.radius * 0.3);
  ctx.fillText(mass, cell.x, cell.y + cell.radius * 0.3);

  // Indicador de bot
  if (player.isBot) {
    ctx.font = `${fontSize * 0.6}px Arial`;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.fillText('🤖', cell.x, cell.y - cell.radius - 15);
  }

  ctx.restore();
}

function renderMinimap() {
  const size = 200;
  const scale = size / gameState.worldSize;

  // Fondo
  minimapCtx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  minimapCtx.fillRect(0, 0, size, size);

  // Jugadores
  gameState.players.forEach(player => {
    player.cells.forEach(cell => {
      const x = cell.x * scale;
      const y = cell.y * scale;
      const radius = Math.max(2, cell.radius * scale);

      minimapCtx.fillStyle = player.id === myPlayerId ? '#FFD700' : cell.color;
      minimapCtx.beginPath();
      minimapCtx.arc(x, y, radius, 0, Math.PI * 2);
      minimapCtx.fill();
    });
  });

  // Posición de la cámara
  const camX = camera.x * scale;
  const camY = camera.y * scale;
  const camW = (canvas.width / camera.zoom) * scale;
  const camH = (canvas.height / camera.zoom) * scale;

  minimapCtx.strokeStyle = '#FFD700';
  minimapCtx.lineWidth = 2;
  minimapCtx.strokeRect(
    camX - camW / 2,
    camY - camH / 2,
    camW,
    camH
  );
}

function renderParticle(particle) {
  ctx.save();

  ctx.globalAlpha = particle.alpha;
  ctx.fillStyle = particle.color;

  ctx.beginPath();
  ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Sistema de partículas
function createBoostParticles() {
  const player = gameState.players.find(p => p.id === myPlayerId);
  if (!player) return;

  player.cells.forEach(cell => {
    for (let i = 0; i < 10; i++) {
      particles.push({
        x: cell.x + (Math.random() - 0.5) * cell.radius,
        y: cell.y + (Math.random() - 0.5) * cell.radius,
        vx: (Math.random() - 0.5) * 5,
        vy: (Math.random() - 0.5) * 5,
        size: Math.random() * 3 + 1,
        color: cell.color,
        alpha: 1,
        life: 1
      });
    }
  });
}

function createEventParticles(eventData) {
  for (let i = 0; i < 50; i++) {
    particles.push({
      x: Math.random() * gameState.worldSize,
      y: Math.random() * gameState.worldSize,
      vx: (Math.random() - 0.5) * 10,
      vy: (Math.random() - 0.5) * 10,
      size: Math.random() * 8 + 2,
      color: '#FFD700',
      alpha: 1,
      life: 1
    });
  }
}

function updateParticles() {
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];

    p.x += p.vx;
    p.y += p.vy;
    p.vy += 0.2; // Gravedad
    p.life -= 0.02;
    p.alpha = p.life;

    if (p.life <= 0) {
      particles.splice(i, 1);
    }
  }
}

// Leaderboard
function updateLeaderboard() {
  const list = document.getElementById('leaderboard-list');
  list.innerHTML = '';

  gameState.leaderboard.forEach((entry, index) => {
    const item = document.createElement('div');
    item.className = 'leaderboard-item';

    if (entry.username === usernameInput.value.trim() ||
        (!usernameInput.value.trim() && entry.username.startsWith('Player'))) {
      item.classList.add('you');
    }

    item.innerHTML = `
      <span class="leaderboard-rank">${index + 1}.</span>
      <span class="leaderboard-name">${entry.username}${entry.isBot ? '<span class="bot-indicator">🤖</span>' : ''}</span>
      <span class="leaderboard-score">${entry.score}</span>
    `;

    list.appendChild(item);
  });
}

// Mensajes de eventos
function showEventMessage(eventData) {
  const messageEl = document.getElementById('eventMessage');
  messageEl.textContent = eventData.message;
  messageEl.classList.add('active');

  setTimeout(() => {
    messageEl.classList.remove('active');
  }, eventData.duration || 5000);
}

// Utilidades
function darkenColor(color) {
  // Convertir hex a RGB y oscurecer
  const hex = color.replace('#', '');
  const r = Math.max(0, parseInt(hex.substr(0, 2), 16) - 40);
  const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - 40);
  const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - 40);

  return `rgb(${r}, ${g}, ${b})`;
}

// Actualizar contador de jugadores en el menú
setInterval(() => {
  if (!isPlaying) {
    const count = gameState.players ? gameState.players.length : 0;
    const playerCountEl = document.getElementById('playerCount');
    if (playerCountEl) {
      playerCountEl.textContent = count;
    }
  }
}, 1000);

console.log('🎮 Cliente Agar.io cargado');
