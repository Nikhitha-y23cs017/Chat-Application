import { createSocketToken } from '../middleware/auth.js';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { User } from '../models/index.js';
import { checkOtp, requirePhone, sendOtp } from '../services/otp.js';
import { image, text } from '../utils.js';

const cookie = { httpOnly: true, sameSite: 'lax', secure: env.prod, path: '/' };
export const publicUser = (u) => ({ _id: String(u._id), name: u.name, phone: u.phone, profileImage: u.profileImage, isOnline: u.isOnline, lastSeen: u.lastSeen, createdAt: u.createdAt });

function signIn(res, user, status = 200) {
  const token = jwt.sign({ sub: String(user._id), v: user.tokenVersion }, env.secret, { expiresIn: '7d' });
  res.cookie('token', token, { ...cookie, maxAge: 7 * 86400000 }).status(status).json({ user: publicUser(user) });
}
export async function requestOtp(req, res) {
  await sendOtp(requirePhone(req.body?.phone));
  res.json({ ok: true });
}

// Signs in an existing number, or creates the account once a name is given.
export async function verifyOtp(req, res) {
  const phone = requirePhone(req.body?.phone);
  const otp = await checkOtp(phone, req.body?.code);
  let user = await User.findOne({ phone }).select('+tokenVersion');
  if (!user && !req.body?.name) return res.json({ needName: true });
  user ??= await User.create({ phone, name: text(req.body.name, 'Name', 50, 2), profileImage: image(req.body.profileImage) });
  await otp.deleteOne();
  signIn(res, user);
}

export async function logout(req, res) {
  await User.updateOne({ _id: req.user._id }, { $inc: { tokenVersion: 1 } });
  req.app.get('io').in(`user:${req.user._id}`).disconnectSockets(true);
  res.clearCookie('token', cookie).json({ ok: true });
}

export const me = (req, res) => res.json({ user: publicUser(req.user) });

export const socketToken = (req, res) => res.set('Cache-Control', 'no-store').json({ token: createSocketToken(req.user) });
