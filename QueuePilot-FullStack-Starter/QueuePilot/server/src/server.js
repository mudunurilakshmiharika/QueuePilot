
import 'dotenv/config';
import http from 'http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

import app from './app.js';
import { connectDB } from './config/db.js';

const server = http.createServer(app);

const PORT = process.env.PORT || 5000;

const allowedOrigins = [
  'https://queueview.netlify.app',
  'http://localhost:5173',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
];

const uniqueOrigins = [...new Set(allowedOrigins)];

// Socket.IO configuration
const io = new Server(server, {
  cors: {
    origin: uniqueOrigins,
    methods: ['GET', 'POST', 'PATCH']
  }
});

io.use((socket, next) => {
  try {
    const token = socket.handshake.auth?.token;

    if (!token) {
      return next(new Error('Authentication required'));
    }

    const payload = jwt.verify(token, process.env.JWT_SECRET);

    socket.userId = payload.id;

    next();
  } catch {
    next(new Error('Invalid socket token'));
  }
});

io.on('connection', socket => {
  socket.join(`user:${socket.userId}`);

  socket.on('join-business', id => {
    if (typeof id === 'string' && id.length < 100) {
      socket.join(`business:${id}`);
    }
  });

  socket.on('leave-business', id => {
    if (typeof id === 'string') {
      socket.leave(`business:${id}`);
    }
  });
});

app.set('io', io);

connectDB()
  .then(() => {
    server.listen(PORT, () => {
      console.log(`QueuePilot API listening on ${PORT}`);
    });
  })
  .catch(err => {
    console.error('Startup failed:', err.message);
    process.exit(1);
  });
