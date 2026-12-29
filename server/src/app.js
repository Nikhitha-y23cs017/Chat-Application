
import http from 'node:http';
import express from 'express';
import cors from 'cors';
import { Server } from 'socket.io';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.js';
import { setupSocket } from './socket/index.js';

export function createServer() {
  const app = express();
  const server = http.createServer(app);

  const corsOptions = {
    origin: env.origin,
    credentials: true,
  };

  const io = new Server(server, {
    cors: corsOptions,
    maxHttpBufferSize: 20000,
  });

  app.set('io', io);
  app.set('trust proxy', env.prod ? 1 : false);
  app.disable('x-powered-by');

  // CORS configuration
  app.use(cors(corsOptions));

  // Origin validation with diagnostic logs
  app.use((req, res, next) => {
    const requestOrigin = req.headers.origin;

    console.log('Request Origin:', requestOrigin);
    console.log('Allowed Origin:', env.origin);

    if (requestOrigin && requestOrigin !== env.origin) {
      console.log('Blocked request due to origin mismatch');

      return res.status(403).json({
        error: 'Origin not allowed.',
      });
    }

    next();
  });

  app.use(express.json({ limit: '100kb' }));

  // API routes
  app.use('/api', routes);

  // Error handling
  app.use(errorHandler);

  // Socket.IO setup
  setupSocket(io);

  return { server, io };
}
