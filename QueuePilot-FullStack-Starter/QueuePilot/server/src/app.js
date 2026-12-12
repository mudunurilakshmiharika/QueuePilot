
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import notificationRoutes from './routes/notifications.js';

import authRoutes from './routes/auth.js';
import businessRoutes from './routes/businesses.js';
import serviceRoutes from './routes/services.js';
import appointmentRoutes from './routes/appointments.js';
import queueRoutes from './routes/queue.js';
import analyticsRoutes from './routes/analytics.js';

import {
  notFound,
  errorHandler
} from './middleware/errors.js';

const app = express();

// Allowed frontend origins
const allowedOrigins = [
  'https://queueview.netlify.app',
  'http://localhost:5173',
  ...(process.env.CLIENT_URL || '')
    .split(',')
    .map(origin => origin.trim())
    .filter(Boolean)
];

const uniqueOrigins = [...new Set(allowedOrigins)];

app.use(helmet());

// CORS configuration for API requests
app.use(cors({
  origin: uniqueOrigins,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization']
}));

app.use(express.json({ limit: '1mb' }));

app.use('/api', rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  standardHeaders: true,
  legacyHeaders: false
}));

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'QueuePilot API'
  });
});

app.use((req, res, next) => {
  req.io = app.get('io');
  next();
});

app.use('/api/auth', authRoutes);
app.use('/api/businesses', businessRoutes);
app.use('/api/services', serviceRoutes);
app.use('/api/appointments', appointmentRoutes);
app.use('/api/queue', queueRoutes);
app.use('/api/analytics', analyticsRoutes);
app.use('/api/notifications', notificationRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
