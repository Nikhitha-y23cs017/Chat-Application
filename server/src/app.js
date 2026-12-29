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
  const corsOptions = { origin: env.origin, credentials: true };
  const io = new Server(server, { cors: corsOptions, maxHttpBufferSize: 20000 });
  app.set('io', io);
  app.set('trust proxy', env.prod ? 1 : false);
  app.disable('x-powered-by');
  app.use(cors(corsOptions));
    app.use((req, res, next) => {
    const from = req.headers.origin;
    if (!from || from === env.origin) return next();
    console.log(`Blocked origin: ${from} | CLIENT_ORIGIN is: ${env.origin}`);
    res.status(403).json({ error: 'Origin not allowed.' });
  });
  app.use(express.json({ limit: '100kb' }));
  app.use('/api', routes);
  app.use(errorHandler);
  setupSocket(io);
  return { server, io };
}
