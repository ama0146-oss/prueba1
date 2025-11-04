# 🎮 Agar.io Clone - Multijugador Online

Clon completo y funcional del popular juego Agar.io con multijugador en tiempo real, bots inteligentes, sistema de eventos y gráficos mejorados.

## ✨ Características

### 🎯 Características Principales
- **Multijugador Online en Tiempo Real** - Juega con otros usuarios conectados simultáneamente
- **15 Bots Inteligentes con IA** - Los bots buscan comida, atacan jugadores más pequeños y huyen del peligro
- **Sistema de Eventos Cada 5 Minutos**:
  - 🌧️ Lluvia de comida dorada
  - ⭐ Aparición de comida gigante
  - ⚡ Boost de velocidad temporal
- **Gráficos Mejorados**:
  - Efectos de sombras y brillos
  - Sistema de partículas
  - Animaciones suaves
  - Interfaz moderna con efectos glassmorphism

### 🎮 Mecánicas de Juego
- **Movimiento**: Sigue el cursor del mouse
- **Dividir**: Presiona ESPACIO para dividir tu célula
- **Expulsar Masa**: Presiona W para lanzar masa
- **Fusión Automática**: Las células se fusionan después de 10 segundos
- **Pérdida Gradual de Masa**: Células grandes pierden masa lentamente
- **Sistema de Zoom Dinámico**: La cámara se ajusta según tu tamaño

### 📊 Características Adicionales
- Leaderboard en tiempo real (Top 10)
- Minimapa con vista del mundo completo
- Sistema de puntuación
- Estadísticas al morir
- Indicadores de bots
- Mundo de 6000x6000 unidades
- Hasta 500 unidades de comida simultáneas

## 🚀 Instalación

### Requisitos Previos
- Node.js (v14 o superior)
- npm o yarn

### Pasos de Instalación

1. **Clonar o descargar el proyecto**
   ```bash
   cd agar-io-clone
   ```

2. **Instalar dependencias**
   ```bash
   npm install
   ```

3. **Iniciar el servidor**
   ```bash
   npm start
   ```

   Para desarrollo con auto-reinicio:
   ```bash
   npm run dev
   ```

4. **Abrir en el navegador**
   ```
   http://localhost:3000
   ```

## 🎮 Cómo Jugar

1. **Inicia el Juego**
   - Ingresa tu nombre (o deja en blanco para uno aleatorio)
   - Presiona "JUGAR"

2. **Controles**
   - **Mouse**: Mover tu célula
   - **ESPACIO**: Dividir tu célula en dos (requiere mínimo 36 de masa)
   - **W**: Expulsar masa (cuesta 2 de masa)

3. **Objetivo**
   - Come las bolitas de colores para crecer
   - Come células más pequeñas (deben ser al menos 10% más pequeñas que tú)
   - Evita células más grandes
   - Llega al Top 1 del leaderboard

4. **Estrategias**
   - Divide para alcanzar objetivos rápidos
   - Usa W para alimentar tu otra célula
   - Escapa dividiendo en dirección opuesta
   - Busca comida especial durante eventos

## 🏗️ Estructura del Proyecto

```
agar-io-clone/
├── server/
│   ├── index.js          # Servidor principal con Socket.IO
│   └── GameEngine.js     # Motor del juego (física, colisiones, IA)
├── public/
│   ├── index.html        # Interfaz del juego
│   ├── style.css         # Estilos modernos
│   └── game.js           # Cliente del juego (renderizado, controles)
├── package.json
└── README.md
```

## 🔧 Configuración del Juego

Puedes ajustar la configuración del juego en `server/GameEngine.js`:

```javascript
this.config = {
  playerStartMass: 10,      // Masa inicial del jugador
  foodMass: 1,              // Valor de comida normal
  specialFoodMass: 5,       // Valor de comida especial
  boostCost: 2,             // Costo de expulsar masa
  boostSpeed: 2.5,          // Velocidad de boost
  splitCooldown: 5000,      // Cooldown de split (ms)
  mergeCooldown: 10000,     // Tiempo para fusión (ms)
  minSplitMass: 36,         // Masa mínima para dividir
  massLossRate: 0.002,      // Tasa de pérdida de masa
  maxCells: 16              // Máximo de células por jugador
};
```

## 🌐 Despliegue en Producción

### Opción 1: Heroku

1. Crear app en Heroku
2. Conectar repositorio
3. Agregar buildpack de Node.js
4. Deploy

### Opción 2: VPS (DigitalOcean, Linode, etc.)

1. Subir archivos al servidor
2. Instalar Node.js
3. Instalar dependencias: `npm install`
4. Usar PM2 para mantener el servidor activo:
   ```bash
   npm install -g pm2
   pm2 start server/index.js --name agar-io
   pm2 save
   pm2 startup
   ```

### Opción 3: Docker

Crear `Dockerfile`:
```dockerfile
FROM node:16
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
EXPOSE 3000
CMD ["npm", "start"]
```

Construir y ejecutar:
```bash
docker build -t agar-io-clone .
docker run -p 3000:3000 agar-io-clone
```

## 🎨 Personalización

### Cambiar Colores
Edita los colores en `server/GameEngine.js` método `randomColor()`:
```javascript
const colors = [
  '#FF6B6B', '#4ECDC4', '#45B7D1', // Agrega más colores aquí
];
```

### Ajustar Tamaño del Mundo
En `server/GameEngine.js`:
```javascript
this.worldSize = 6000; // Cambia el tamaño del mundo
```

### Modificar Frecuencia de Eventos
En `server/GameEngine.js`:
```javascript
this.eventInterval = 5 * 60 * 1000; // 5 minutos en ms
```

## 🐛 Solución de Problemas

### El servidor no inicia
- Verifica que el puerto 3000 esté disponible
- Asegúrate de haber instalado las dependencias: `npm install`

### Los jugadores no se conectan
- Revisa la configuración del firewall
- Verifica que Socket.IO esté funcionando correctamente

### Lag en el juego
- Reduce el número de bots en `GameEngine.js`: `this.maxBots`
- Reduce la cantidad de comida: `this.maxFood`
- Optimiza el rendimiento del servidor

## 📝 Tecnologías Utilizadas

- **Backend**:
  - Node.js
  - Express.js
  - Socket.IO (WebSockets en tiempo real)

- **Frontend**:
  - HTML5 Canvas (renderizado 2D)
  - Vanilla JavaScript (ES6+)
  - CSS3 (animaciones y efectos)

## 🤝 Contribuciones

Las contribuciones son bienvenidas. Para cambios importantes:

1. Fork el proyecto
2. Crea una rama para tu característica
3. Commit tus cambios
4. Push a la rama
5. Abre un Pull Request

## 📜 Licencia

MIT License - Siéntete libre de usar este proyecto para aprender o crear tu propia versión.

## 🎯 Roadmap Futuro

- [ ] Sistema de skins personalizadas
- [ ] Chat en vivo
- [ ] Modos de juego especiales (FFA, Teams, Experimental)
- [ ] Sistema de cuentas y estadísticas
- [ ] Replay de partidas
- [ ] Torneos automatizados
- [ ] Powerups adicionales
- [ ] Versión móvil optimizada

## 👨‍💻 Autor

Creado con ❤️ para la comunidad de desarrolladores

---

¡Disfruta del juego! 🎮✨
