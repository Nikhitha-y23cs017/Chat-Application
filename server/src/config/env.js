export const env = {
  port: Number(process.env.PORT) || 4000,
  mongo: process.env.MONGODB_URI,
  secret: process.env.JWT_SECRET,
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:3000',
  prod: process.env.NODE_ENV === 'production',
};
if (!env.mongo || !env.secret || env.secret.length < 32) throw new Error('Set MONGODB_URI and JWT_SECRET (32+ characters) in server/.env');
