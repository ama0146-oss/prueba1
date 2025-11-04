const EventEmitter = require('events');

class GameEngine extends EventEmitter {
  constructor() {
    super();

    // Configuración del mundo - MÁS PEQUEÑO Y RÁPIDO
    this.worldSize = 2500; // Más pequeño para más acción
    this.players = new Map();
    this.bots = new Map();
    this.food = [];
    this.specialFood = [];
    this.maxFood = 200; // Más comida para crecimiento rápido
    this.maxBots = 8; // Más bots para más acción

    // Configuración del juego - MODO RÁPIDO
    this.config = {
      playerStartMass: 15, // Empiezas más grande
      foodMass: 1,
      specialFoodMass: 5,
      boostCost: 1, // Turbo más barato
      boostSpeed: 5, // Turbo MUY rápido
      splitCooldown: 3000, // Split más rápido
      mergeCooldown: 8000, // Merge más rápido
      minSplitMass: 30, // Puedes dividir antes
      massLossRate: 0.001, // Pierdes masa más lento
      maxCells: 16,
      baseSpeed: 4 // Velocidad base aumentada
    };

    // Sistema de eventos - MÁS FRECUENTES
    this.eventTimer = 0;
    this.eventInterval = 1.5 * 60 * 1000; // 1.5 minutos
    this.activeEvent = null;

    this.init();
  }

  init() {
    // Generar comida inicial
    this.generateFood(this.maxFood);

    // Generar bots
    for (let i = 0; i < this.maxBots; i++) {
      this.addBot();
    }

    console.log('🎮 Motor del juego inicializado');
    console.log(`📍 Mundo: ${this.worldSize}x${this.worldSize}`);
    console.log(`🍔 Comida: ${this.food.length} unidades`);
    console.log(`🤖 Bots: ${this.bots.size}`);
  }

  // Agregar jugador
  addPlayer(id, username) {
    const player = {
      id,
      username: username || `Player${Math.floor(Math.random() * 1000)}`,
      cells: [{
        x: Math.random() * this.worldSize,
        y: Math.random() * this.worldSize,
        mass: this.config.playerStartMass,
        radius: this.massToRadius(this.config.playerStartMass),
        vx: 0,
        vy: 0,
        color: this.randomColor()
      }],
      target: { x: 0, y: 0 },
      score: this.config.playerStartMass,
      lastSplit: 0,
      isBoosting: false
    };

    this.players.set(id, player);
    console.log(`✅ Jugador unido: ${username} (${id})`);
  }

  // Agregar bot
  addBot() {
    const id = `bot_${Date.now()}_${Math.random()}`;
    const bot = {
      id,
      username: this.generateBotName(),
      isBot: true,
      cells: [{
        x: Math.random() * this.worldSize,
        y: Math.random() * this.worldSize,
        mass: this.config.playerStartMass + Math.random() * 20,
        radius: 0,
        vx: 0,
        vy: 0,
        color: this.randomColor()
      }],
      target: { x: 0, y: 0 },
      score: 0,
      lastSplit: 0,
      lastActionChange: Date.now(),
      actionDuration: 2000 + Math.random() * 3000
    };

    bot.cells[0].radius = this.massToRadius(bot.cells[0].mass);
    bot.score = bot.cells[0].mass;
    this.bots.set(id, bot);
  }

  removePlayer(id) {
    this.players.delete(id);
  }

  updatePlayerTarget(id, target) {
    const player = this.players.get(id);
    if (player) {
      player.target = target;
    }
  }

  playerBoost(id) {
    const player = this.players.get(id);
    if (!player) return;

    player.cells.forEach(cell => {
      if (cell.mass > this.config.boostCost + 5) { // Requisito más bajo
        cell.mass -= this.config.boostCost;
        cell.radius = this.massToRadius(cell.mass);

        // Expulsar masa con TURBO
        const angle = Math.atan2(player.target.y - cell.y, player.target.x - cell.x);
        this.food.push({
          x: cell.x + Math.cos(angle) * cell.radius * 2.5,
          y: cell.y + Math.sin(angle) * cell.radius * 2.5,
          mass: this.config.boostCost,
          radius: this.massToRadius(this.config.boostCost),
          color: cell.color,
          vx: Math.cos(angle) * 25, // Mucho más rápido
          vy: Math.sin(angle) * 25,
          ejected: true,
          turbo: true // Marcador para efectos visuales
        });
      }
    });
  }

  playerSplit(id) {
    const player = this.players.get(id);
    if (!player) return;

    const now = Date.now();
    if (now - player.lastSplit < this.config.splitCooldown) return;
    if (player.cells.length >= this.config.maxCells) return;

    const cellsToSplit = player.cells.filter(c => c.mass >= this.config.minSplitMass);
    if (cellsToSplit.length === 0) return;

    player.lastSplit = now;

    cellsToSplit.forEach(cell => {
      const newMass = cell.mass / 2;
      cell.mass = newMass;
      cell.radius = this.massToRadius(newMass);

      const angle = Math.atan2(player.target.y - cell.y, player.target.x - cell.x);
      const distance = cell.radius * 2;

      player.cells.push({
        x: cell.x + Math.cos(angle) * distance,
        y: cell.y + Math.sin(angle) * distance,
        mass: newMass,
        radius: this.massToRadius(newMass),
        vx: Math.cos(angle) * 20,
        vy: Math.sin(angle) * 20,
        color: cell.color,
        splitFrom: Date.now()
      });
    });
  }

  // Actualizar el juego
  update() {
    const delta = 1 / 30; // OPTIMIZADO a 30 FPS

    // Actualizar jugadores
    this.players.forEach(player => {
      this.updateEntity(player, delta);
    });

    // Actualizar bots
    this.bots.forEach(bot => {
      this.updateBot(bot, delta);
      this.updateEntity(bot, delta);
    });

    // Actualizar comida expulsada
    this.food.forEach(food => {
      if (food.ejected) {
        food.vx *= 0.95;
        food.vy *= 0.95;
        food.x += food.vx;
        food.y += food.vy;

        // Limites del mundo
        food.x = Math.max(0, Math.min(this.worldSize, food.x));
        food.y = Math.max(0, Math.min(this.worldSize, food.y));
      }
    });

    // Detectar colisiones
    this.detectCollisions();

    // Pérdida gradual de masa
    this.applyMassLoss();

    // Mantener comida
    if (this.food.length < this.maxFood) {
      this.generateFood(this.maxFood - this.food.length);
    }

    // Mantener bots
    if (this.bots.size < this.maxBots) {
      this.addBot();
    }

    // Sistema de eventos
    this.eventTimer += 1000 / 30; // OPTIMIZADO a 30 FPS
    if (this.eventTimer >= this.eventInterval) {
      this.triggerEvent();
      this.eventTimer = 0;
    }
  }

  updateEntity(entity, delta) {
    entity.cells.forEach((cell, index) => {
      // Calcular dirección hacia el target
      const dx = entity.target.x - cell.x;
      const dy = entity.target.y - cell.y;
      const distance = Math.sqrt(dx * dx + dy * dy);

      if (distance > 1) {
        const speed = this.getSpeed(cell.mass);
        const vx = (dx / distance) * speed;
        const vy = (dy / distance) * speed;

        cell.x += vx * delta * 30; // OPTIMIZADO a 30 FPS
        cell.y += vy * delta * 30;
      }

      // Aplicar velocidad de split
      if (cell.splitFrom && Date.now() - cell.splitFrom < 500) {
        cell.x += cell.vx * delta;
        cell.y += cell.vy * delta;
        cell.vx *= 0.9;
        cell.vy *= 0.9;
      }

      // Limites del mundo
      cell.x = Math.max(cell.radius, Math.min(this.worldSize - cell.radius, cell.x));
      cell.y = Math.max(cell.radius, Math.min(this.worldSize - cell.radius, cell.y));

      // Merge de células
      if (entity.cells.length > 1) {
        for (let i = index + 1; i < entity.cells.length; i++) {
          const other = entity.cells[i];
          const dist = this.distance(cell, other);

          if (dist < (cell.radius + other.radius) / 2 &&
              (!cell.splitFrom || Date.now() - cell.splitFrom > this.config.mergeCooldown)) {
            // Merge
            cell.mass += other.mass;
            cell.radius = this.massToRadius(cell.mass);
            entity.cells.splice(i, 1);
            i--;
          }
        }
      }
    });

    // Actualizar score
    entity.score = entity.cells.reduce((sum, cell) => sum + cell.mass, 0);
  }

  updateBot(bot, delta) {
    const now = Date.now();

    // Cambiar objetivo cada cierto tiempo
    if (now - bot.lastActionChange > bot.actionDuration) {
      bot.lastActionChange = now;
      bot.actionDuration = 2000 + Math.random() * 3000;

      // Decidir acción del bot
      const action = Math.random();

      if (action < 0.3) {
        // Buscar comida cercana
        const nearestFood = this.findNearestFood(bot.cells[0]);
        if (nearestFood) {
          bot.target = { x: nearestFood.x, y: nearestFood.y };
        }
      } else if (action < 0.5) {
        // Buscar jugador más pequeño
        const target = this.findWeakerTarget(bot);
        if (target) {
          bot.target = { x: target.x, y: target.y };
        } else {
          bot.target = {
            x: Math.random() * this.worldSize,
            y: Math.random() * this.worldSize
          };
        }
      } else {
        // Movimiento aleatorio
        bot.target = {
          x: Math.random() * this.worldSize,
          y: Math.random() * this.worldSize
        };
      }

      // Random split si es grande
      if (Math.random() < 0.05 && bot.cells[0].mass > this.config.minSplitMass) {
        this.playerSplit(bot.id);
      }
    }

    // Huir si hay peligro
    const threat = this.findThreat(bot);
    if (threat) {
      const dx = bot.cells[0].x - threat.x;
      const dy = bot.cells[0].y - threat.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      bot.target = {
        x: bot.cells[0].x + (dx / dist) * 1000,
        y: bot.cells[0].y + (dy / dist) * 1000
      };
    }
  }

  detectCollisions() {
    const allEntities = [...this.players.values(), ...this.bots.values()];

    // Colisiones entre células
    for (let i = 0; i < allEntities.length; i++) {
      const entity1 = allEntities[i];

      for (let j = i + 1; j < allEntities.length; j++) {
        const entity2 = allEntities[j];

        entity1.cells.forEach((cell1, idx1) => {
          entity2.cells.forEach((cell2, idx2) => {
            const dist = this.distance(cell1, cell2);
            const minDist = cell1.radius + cell2.radius;

            if (dist < minDist) {
              // Comer si uno es más grande
              if (cell1.mass > cell2.mass * 1.1) {
                cell1.mass += cell2.mass;
                cell1.radius = this.massToRadius(cell1.mass);
                entity2.cells.splice(idx2, 1);

                // Si se comió todas las células, eliminar entidad
                if (entity2.cells.length === 0) {
                  if (entity2.isBot) {
                    this.bots.delete(entity2.id);
                    setTimeout(() => this.addBot(), 5000);
                  }
                }
              } else if (cell2.mass > cell1.mass * 1.1) {
                cell2.mass += cell1.mass;
                cell2.radius = this.massToRadius(cell2.mass);
                entity1.cells.splice(idx1, 1);

                if (entity1.cells.length === 0) {
                  if (entity1.isBot) {
                    this.bots.delete(entity1.id);
                    setTimeout(() => this.addBot(), 5000);
                  }
                }
              }
            }
          });
        });
      }

      // Colisiones con comida
      entity1.cells.forEach(cell => {
        for (let f = this.food.length - 1; f >= 0; f--) {
          const food = this.food[f];
          const dist = this.distance(cell, food);

          if (dist < cell.radius + food.radius) {
            cell.mass += food.mass;
            cell.radius = this.massToRadius(cell.mass);
            this.food.splice(f, 1);
          }
        }

        // Comida especial
        for (let s = this.specialFood.length - 1; s >= 0; s--) {
          const special = this.specialFood[s];
          const dist = this.distance(cell, special);

          if (dist < cell.radius + special.radius) {
            cell.mass += special.mass;
            cell.radius = this.massToRadius(cell.mass);
            this.specialFood.splice(s, 1);
          }
        }
      });
    }
  }

  applyMassLoss() {
    const allEntities = [...this.players.values(), ...this.bots.values()];

    allEntities.forEach(entity => {
      entity.cells.forEach(cell => {
        if (cell.mass > this.config.playerStartMass) {
          cell.mass -= this.config.massLossRate;
          cell.radius = this.massToRadius(cell.mass);
        }
      });
    });
  }

  triggerEvent() {
    const events = ['foodRain', 'bigFood', 'speedBoost'];
    const event = events[Math.floor(Math.random() * events.length)];

    console.log(`🎉 Evento activado: ${event}`);

    switch(event) {
      case 'foodRain':
        // Lluvia de comida - REDUCIDO
        for (let i = 0; i < 50; i++) { // Reducido de 200
          this.food.push({
            x: Math.random() * this.worldSize,
            y: Math.random() * this.worldSize,
            mass: this.config.foodMass * 2,
            radius: this.massToRadius(this.config.foodMass * 2),
            color: '#FFD700'
          });
        }
        this.emit('event', {
          type: 'foodRain',
          message: '🌧️ ¡Lluvia de comida dorada!',
          duration: 20000
        });
        break;

      case 'bigFood':
        // Comida gigante - REDUCIDO
        for (let i = 0; i < 10; i++) { // Reducido de 20
          this.specialFood.push({
            x: Math.random() * this.worldSize,
            y: Math.random() * this.worldSize,
            mass: 50,
            radius: this.massToRadius(50),
            color: '#FF1493',
            glow: true
          });
        }
        this.emit('event', {
          type: 'bigFood',
          message: '⭐ ¡Comida gigante apareció!',
          duration: 30000
        });
        break;

      case 'speedBoost':
        this.emit('event', {
          type: 'speedBoost',
          message: '⚡ ¡Velocidad aumentada x2!',
          duration: 20000
        });
        break;
    }
  }

  // Utilidades
  generateFood(count) {
    for (let i = 0; i < count; i++) {
      this.food.push({
        x: Math.random() * this.worldSize,
        y: Math.random() * this.worldSize,
        mass: this.config.foodMass,
        radius: this.massToRadius(this.config.foodMass),
        color: this.randomColor()
      });
    }
  }

  findNearestFood(cell) {
    let nearest = null;
    let minDist = Infinity;

    this.food.forEach(food => {
      const dist = this.distance(cell, food);
      if (dist < minDist && dist < 500) {
        minDist = dist;
        nearest = food;
      }
    });

    return nearest;
  }

  findWeakerTarget(bot) {
    const allEntities = [...this.players.values(), ...this.bots.values()];
    let target = null;
    let minDist = Infinity;

    const botMass = bot.cells[0].mass;

    allEntities.forEach(entity => {
      if (entity.id === bot.id) return;

      entity.cells.forEach(cell => {
        if (cell.mass < botMass * 0.9) {
          const dist = this.distance(bot.cells[0], cell);
          if (dist < minDist && dist < 800) {
            minDist = dist;
            target = cell;
          }
        }
      });
    });

    return target;
  }

  findThreat(bot) {
    const allEntities = [...this.players.values(), ...this.bots.values()];
    const botMass = bot.cells[0].mass;

    for (const entity of allEntities) {
      if (entity.id === bot.id) continue;

      for (const cell of entity.cells) {
        if (cell.mass > botMass * 1.2) {
          const dist = this.distance(bot.cells[0], cell);
          if (dist < 400) {
            return cell;
          }
        }
      }
    }

    return null;
  }

  distance(a, b) {
    const dx = a.x - b.x;
    const dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  massToRadius(mass) {
    return Math.sqrt(mass) * 6;
  }

  getSpeed(mass) {
    // Velocidad base aumentada para juego más rápido
    return this.config.baseSpeed * Math.pow(mass, -0.35) + 3;
  }

  randomColor() {
    const colors = [
      '#FF6B6B', '#4ECDC4', '#45B7D1', '#FFA07A', '#98D8C8',
      '#F7DC6F', '#BB8FCE', '#85C1E2', '#F8B739', '#52B788',
      '#FF6B9D', '#C9ADA7', '#4A90E2', '#E76F51', '#2A9D8F'
    ];
    return colors[Math.floor(Math.random() * colors.length)];
  }

  generateBotName() {
    const prefixes = ['Pro', 'Master', 'Super', 'Mega', 'Ultra', 'Epic', 'Legend'];
    const names = ['Hunter', 'Killer', 'Beast', 'Ghost', 'Shadow', 'Dragon', 'Phoenix', 'Warrior'];
    const suffixes = ['2000', 'Pro', 'X', 'Prime', 'Elite', '99', 'Max'];

    return `${prefixes[Math.floor(Math.random() * prefixes.length)]}${names[Math.floor(Math.random() * names.length)]}${suffixes[Math.floor(Math.random() * suffixes.length)]}`;
  }

  getGameState() {
    const players = Array.from(this.players.values()).map(p => ({
      id: p.id,
      username: p.username,
      cells: p.cells,
      score: p.score
    }));

    const bots = Array.from(this.bots.values()).map(b => ({
      id: b.id,
      username: b.username,
      cells: b.cells,
      score: b.score,
      isBot: true
    }));

    return {
      players: [...players, ...bots],
      food: this.food,
      specialFood: this.specialFood,
      worldSize: this.worldSize,
      leaderboard: this.getLeaderboard()
    };
  }

  getLeaderboard() {
    const allEntities = [
      ...Array.from(this.players.values()),
      ...Array.from(this.bots.values())
    ];

    return allEntities
      .map(e => ({
        username: e.username,
        score: Math.floor(e.score),
        isBot: e.isBot
      }))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  }
}

module.exports = GameEngine;
