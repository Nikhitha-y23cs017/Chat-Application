import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { createServer } from './app.js';

await connectDB(env.mongo);
createServer().server.listen(env.port, () => console.log(`API and Socket.IO on port ${env.port}`));
