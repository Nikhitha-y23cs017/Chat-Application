import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { AppError } from '../utils.js';

export async function userFromCookie(header = '') {
  const token = header.match(/(?:^|;\s*)token=([^;]+)/)?.[1];
  if (!token) return null;
  let payload;
  try { payload = jwt.verify(token, env.secret, { algorithms: ['HS256'] }); } catch { return null; }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  return user && user.tokenVersion === payload.v ? user : null;
}

export async function requireAuth(req, res, next) {
  req.user = await userFromCookie(req.headers.cookie);
  if (!req.user) throw new AppError(401, 'Please sign in.');
  next();
}
