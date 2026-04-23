const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const fs = require('fs');

const DATA_FILE = './data.json';
let gameState = { names: [], winners: [] };

// Load existing state
if (fs.existsSync(DATA_FILE)) {
  try {
    const data = fs.readFileSync(DATA_FILE, 'utf8');
    gameState = JSON.parse(data);
    console.log('Loaded state from data.json');
  } catch (e) {
    console.error('Error reading data.json:', e);
  }
}

function saveState() {
  fs.writeFileSync(DATA_FILE, JSON.stringify(gameState, null, 2));
}

const app = express();
const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Endpoint for Google Forms webhook
app.post('/add-name', (req, res) => {
  const { name } = req.body;
  if (!name) {
    return res.status(400).json({ error: 'Name is required' });
  }

  console.log('Received new name:', name);
  
  if (!gameState.names.includes(name) && !gameState.winners.includes(name)) {
    gameState.names.push(name);
    saveState();
    // Emit event to all connected frontend clients
    io.emit('new_name', name);
  }
  
  res.status(200).json({ success: true, message: 'Name added successfully' });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log('A user connected:', socket.id);
  
  // Send current state to newly connected client
  socket.emit('initial_state', gameState);
  
  socket.on('add_winner', (winnerName) => {
    gameState.names = gameState.names.filter(n => n !== winnerName);
    if (!gameState.winners.includes(winnerName)) {
      gameState.winners.push(winnerName);
    }
    saveState();
  });
  
  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id);
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});