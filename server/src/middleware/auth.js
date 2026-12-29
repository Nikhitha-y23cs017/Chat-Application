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

// Short-lived token for the socket, which connects to another site and gets no cookie.
// It has its own key, so it cannot be used as a login cookie.
const socketKey = () => `${env.secret}:socket`;
export const createSocketToken = (user) => jwt.sign({ sub: String(user._id), v: user.tokenVersion }, socketKey(), { expiresIn: '60s' });
export async function userFromSocketToken(token) {
  let payload;
  try { payload = jwt.verify(String(token), socketKey(), { algorithms: ['HS256'] }); } catch { return null; }
  const user = await User.findById(payload.sub).select('+tokenVersion');
  return user && user.tokenVersion === payload.v ? user : null;
}

export async function requireAuth(req, res, next) {
  req.user = await userFromCookie(req.headers.cookie);
  if (!req.user) throw new AppError(401, 'Please sign in.');
  next();
}
