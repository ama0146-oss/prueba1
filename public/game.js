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
  worldSize: 2500, // Mundo más pequeño
  leaderboard: []
};

let myPlayerId = null;
let mousePos = { x: 0, y: 0 };
let camera = { x: 0, y: 0, zoom: 1 };
let isPlaying = false;
let startTime = 0;

// Partículas MEJORADAS
let particles = [];
const MAX_PARTICLES = 100; // Más partículas para efectos guapos
let trails = []; // Efectos de trail
const MAX_TRAILS = 30;

// Actualización del leaderboard con throttle
let lastLeaderboardUpdate = 0;
const LEADERBOARD_UPDATE_INTERVAL = 1000; // 1 segundo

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

  // Actualizar leaderboard con throttle
  const now = Date.now();
  if (now - lastLeaderboardUpdate > LEADERBOARD_UPDATE_INTERVAL) {
    updateLeaderboard();
    lastLeaderboardUpdate = now;
  }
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
  particles = []; // Limpiar partículas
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

// Controles del mouse con throttle
let lastMouseMove = 0;
canvas.addEventListener('mousemove', (e) => {
  const now = Date.now();
  if (now - lastMouseMove < 16) return; // Max 60 FPS
  lastMouseMove = now;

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

// Sistema de renderizado OPTIMIZADO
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
  // Limpiar canvas - FONDO OSCURO
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.save();

  // Aplicar transformación de cámara
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(camera.zoom, camera.zoom);
  ctx.translate(-camera.x, -camera.y);

  // Calcular viewport para culling
  const viewportLeft = camera.x - canvas.width / 2 / camera.zoom;
  const viewportRight = camera.x + canvas.width / 2 / camera.zoom;
  const viewportTop = camera.y - canvas.height / 2 / camera.zoom;
  const viewportBottom = camera.y + canvas.height / 2 / camera.zoom;

  // Renderizar grid simplificado
  renderGrid(viewportLeft, viewportRight, viewportTop, viewportBottom);

  // Renderizar comida con culling
  gameState.food.forEach(food => {
    if (isInViewport(food, viewportLeft, viewportRight, viewportTop, viewportBottom)) {
      renderFood(food);
    }
  });

  gameState.specialFood.forEach(food => {
    if (isInViewport(food, viewportLeft, viewportRight, viewportTop, viewportBottom)) {
      renderSpecialFood(food);
    }
  });

  // Renderizar jugadores (primero los más pequeños)
  const sortedPlayers = [...gameState.players].sort((a, b) => {
    const massA = a.cells.reduce((sum, c) => sum + c.mass, 0);
    const massB = b.cells.reduce((sum, c) => sum + c.mass, 0);
    return massA - massB;
  });

  sortedPlayers.forEach(player => {
    player.cells.forEach(cell => {
      if (isInViewport(cell, viewportLeft, viewportRight, viewportTop, viewportBottom)) {
        renderCell(cell, player);
      }
    });
  });

  // Renderizar partículas visibles
  particles.forEach(p => {
    if (isInViewport(p, viewportLeft, viewportRight, viewportTop, viewportBottom)) {
      renderParticle(p);
    }
  });

  ctx.restore();

  // Renderizar minimapa
  renderMinimap();
}

function isInViewport(obj, left, right, top, bottom) {
  const margin = 100; // Margen extra
  return obj.x + (obj.radius || 0) > left - margin &&
         obj.x - (obj.radius || 0) < right + margin &&
         obj.y + (obj.radius || 0) > top - margin &&
         obj.y - (obj.radius || 0) < bottom + margin;
}

function renderGrid(left, right, top, bottom) {
  const gridSize = 100;
  const startX = Math.floor(left / gridSize) * gridSize;
  const startY = Math.floor(top / gridSize) * gridSize;

  ctx.strokeStyle = '#1a1a1a'; // Grid oscuro
  ctx.lineWidth = 1 / camera.zoom;

  // Líneas verticales
  for (let x = startX; x < right; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x, startY);
    ctx.lineTo(x, bottom);
    ctx.stroke();
  }

  // Líneas horizontales
  for (let y = startY; y < bottom; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(startX, y);
    ctx.lineTo(right, y);
    ctx.stroke();
  }

  // Borde del mundo
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 10 / camera.zoom;
  ctx.strokeRect(0, 0, gameState.worldSize, gameState.worldSize);
}

function renderFood(food) {
  // Comida turbo con trail effect
  if (food.turbo && (food.vx || food.vy)) {
    ctx.save();
    ctx.globalAlpha = 0.3;
    ctx.fillStyle = food.color;

    // Trail detrás de la comida turbo
    const speed = Math.sqrt(food.vx * food.vx + food.vy * food.vy);
    if (speed > 5) {
      const trailLength = Math.min(speed * 2, 40);
      const angle = Math.atan2(food.vy, food.vx);

      for (let i = 0; i < 3; i++) {
        const offset = (i + 1) * trailLength / 3;
        const alpha = 0.3 - i * 0.1;
        ctx.globalAlpha = alpha;
        ctx.beginPath();
        ctx.arc(
          food.x - Math.cos(angle) * offset,
          food.y - Math.sin(angle) * offset,
          food.radius * (1 - i * 0.2),
          0, Math.PI * 2
        );
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Comida normal con pequeño glow
  ctx.fillStyle = food.color;
  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius, 0, Math.PI * 2);
  ctx.fill();

  // Borde para comida turbo
  if (food.turbo) {
    ctx.strokeStyle = '#00ffff';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function renderSpecialFood(food) {
  ctx.save();

  // Efecto de brillo pulsante SIMPLIFICADO
  const time = Date.now() / 1000;
  const pulse = Math.sin(time * 3) * 0.15 + 1;

  ctx.fillStyle = food.color;
  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius * pulse, 0, Math.PI * 2);
  ctx.fill();

  // Anillo exterior simplificado
  ctx.strokeStyle = food.color;
  ctx.lineWidth = 2;
  ctx.globalAlpha = 0.4;
  ctx.beginPath();
  ctx.arc(food.x, food.y, food.radius * 1.3 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function renderCell(cell, player) {
  ctx.save();

  // Efecto especial para tu jugador
  const isMyPlayer = player.id === myPlayerId;
  if (isMyPlayer) {
    // Anillo pulsante cyan para tu jugador
    const pulse = Math.sin(Date.now() / 200) * 0.2 + 1;
    ctx.strokeStyle = 'rgba(0, 255, 255, 0.4)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cell.x, cell.y, cell.radius * 1.1 * pulse, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cuerpo de la célula
  ctx.fillStyle = cell.color;
  ctx.beginPath();
  ctx.arc(cell.x, cell.y, cell.radius, 0, Math.PI * 2);
  ctx.fill();

  // Borde más visible
  ctx.strokeStyle = isMyPlayer ? '#00ffff' : darkenColor(cell.color);
  ctx.lineWidth = Math.max(2, cell.radius * 0.05);
  ctx.stroke();

  // Brillo mejorado
  if (cell.radius > 15) {
    ctx.fillStyle = isMyPlayer ? 'rgba(0, 255, 255, 0.2)' : 'rgba(255, 255, 255, 0.15)';
    ctx.beginPath();
    ctx.arc(cell.x - cell.radius * 0.25, cell.y - cell.radius * 0.25, cell.radius * 0.4, 0, Math.PI * 2);
    ctx.fill();
  }

  // Nombre
  const fontSize = Math.max(12, cell.radius * 0.3);
  ctx.font = `bold ${fontSize}px Arial`;
  ctx.fillStyle = '#fff';
  ctx.strokeStyle = '#000';
  ctx.lineWidth = 2;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  ctx.strokeText(player.username, cell.x, cell.y - cell.radius * 0.1);
  ctx.fillText(player.username, cell.x, cell.y - cell.radius * 0.1);

  // Masa
  const mass = Math.floor(cell.mass);
  ctx.font = `${fontSize * 0.7}px Arial`;
  ctx.strokeText(mass, cell.x, cell.y + cell.radius * 0.3);
  ctx.fillText(mass, cell.x, cell.y + cell.radius * 0.3);

  // Indicador de bot (solo si es grande)
  if (player.isBot && cell.radius > 15) {
    ctx.font = `${fontSize * 0.5}px Arial`;
    ctx.fillText('🤖', cell.x, cell.y - cell.radius - 10);
  }

  ctx.restore();
}

function renderMinimap() {
  const size = 200;
  const scale = size / gameState.worldSize;

  // Fondo oscuro
  minimapCtx.fillStyle = 'rgba(10, 10, 10, 0.8)';
  minimapCtx.fillRect(0, 0, size, size);

  // Border
  minimapCtx.strokeStyle = '#333';
  minimapCtx.lineWidth = 2;
  minimapCtx.strokeRect(0, 0, size, size);

  // Jugadores - solo puntos simples
  gameState.players.forEach(player => {
    player.cells.forEach(cell => {
      const x = cell.x * scale;
      const y = cell.y * scale;
      const radius = Math.max(1.5, cell.radius * scale * 0.5);

      minimapCtx.fillStyle = player.id === myPlayerId ? '#0ff' : cell.color;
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

  minimapCtx.strokeStyle = '#0ff';
  minimapCtx.lineWidth = 1;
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

  // Efecto de glow para partículas especiales
  if (particle.glow) {
    ctx.shadowBlur = 15;
    ctx.shadowColor = particle.color;
  }

  ctx.fillStyle = particle.color;
  ctx.beginPath();
  ctx.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// Sistema de partículas MEJORADO
function createBoostParticles() {
  const player = gameState.players.find(p => p.id === myPlayerId);
  if (!player) return;

  player.cells.forEach(cell => {
    // Crear partículas de turbo en la dirección contraria al movimiento
    const angle = Math.atan2(
      mousePos.y - canvas.height / 2,
      mousePos.x - canvas.width / 2
    );

    for (let i = 0; i < 8; i++) {
      if (particles.length >= MAX_PARTICLES) return;

      const spread = (Math.random() - 0.5) * 0.5;
      const particleAngle = angle + Math.PI + spread;
      const speed = 5 + Math.random() * 3;

      particles.push({
        x: cell.x,
        y: cell.y,
        vx: Math.cos(particleAngle) * speed,
        vy: Math.sin(particleAngle) * speed,
        size: Math.random() * 3 + 2,
        color: '#00ffff',
        alpha: 1,
        life: 1,
        glow: true
      });
    }
  });
}

function createEventParticles(eventData) {
  // Reducido de 50 a 15
  for (let i = 0; i < 15; i++) {
    if (particles.length >= MAX_PARTICLES) break;

    particles.push({
      x: Math.random() * gameState.worldSize,
      y: Math.random() * gameState.worldSize,
      vx: (Math.random() - 0.5) * 8,
      vy: (Math.random() - 0.5) * 8,
      size: Math.random() * 5 + 2,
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
    p.vy += 0.2;
    p.life -= 0.03;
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
  const hex = color.replace('#', '');
  const r = Math.max(0, parseInt(hex.substr(0, 2), 16) - 40);
  const g = Math.max(0, parseInt(hex.substr(2, 2), 16) - 40);
  const b = Math.max(0, parseInt(hex.substr(4, 2), 16) - 40);
  return `rgb(${r}, ${g}, ${b})`;
}

// Actualizar contador de jugadores
setInterval(() => {
  if (!isPlaying) {
    const count = gameState.players ? gameState.players.length : 0;
    const playerCountEl = document.getElementById('playerCount');
    if (playerCountEl) {
      playerCountEl.textContent = count;
    }
  }
}, 2000); // Cada 2 segundos en lugar de 1

console.log('🎮 Cliente Agar.io OPTIMIZADO cargado');
