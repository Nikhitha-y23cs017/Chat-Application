import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import { parsePhoneNumberFromString } from 'libphonenumber-js/max';
import { env } from '../config/env.js';
import { Otp } from '../models/index.js';
import { AppError } from '../utils.js';

// Accepts "9876543210" (India by default) or a full "+..." number.
export function normalizePhone(value) {
  const parsed = typeof value === 'string' && value.length <= 30 ? parsePhoneNumberFromString(value, process.env.DEFAULT_COUNTRY || 'IN') : null;
  return parsed?.isValid() ? parsed.number : null;
}
export const requirePhone = (value) => {
  const phone = normalizePhone(value);
  if (!phone) throw new AppError(422, 'Enter a valid phone number.');
  return phone;
};
const hash = (phone, code) => createHmac('sha256', env.secret).update(`otp:${phone}:${code}`).digest('hex');

async function deliver(phone, code) {
  const { TWILIO_SID: sid, TWILIO_TOKEN: token, TWILIO_FROM: from } = process.env;
  if (sid) {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${sid}/Messages.json`, {
      method: 'POST',
      headers: { Authorization: `Basic ${Buffer.from(`${sid}:${token}`).toString('base64')}` },
      body: new URLSearchParams({ To: phone, From: from, Body: `Your chat code is ${code}. It expires in 5 minutes.` }),
    });
    if (!res.ok) { console.error(await res.text()); throw new AppError(422, 'The SMS could not be sent.'); }
    return;
  }
  // OTP_IN_LOGS is for demos only: whoever reads the logs can sign in as anyone.
  if (env.prod && process.env.OTP_IN_LOGS !== 'true') throw new Error('SMS is not configured');
  console.log(`\n>>> OTP for ${phone}: ${code}\n`); // test mode only
}

export async function sendOtp(phone) {
  const old = await Otp.findOne({ phone });
  if (old && Date.now() - old.sentAt < 30000) throw new AppError(429, 'Wait 30 seconds before asking again.');
  const code = String(randomInt(100000, 1000000));
  await Otp.updateOne({ phone }, { hash: hash(phone, code), attempts: 0, sentAt: new Date(), expiresAt: new Date(Date.now() + 300000) }, { upsert: true });
  await deliver(phone, code);
}

export async function checkOtp(phone, code) {
  const otp = await Otp.findOneAndUpdate({ phone, attempts: { $lt: 5 }, expiresAt: { $gt: new Date() } }, { $inc: { attempts: 1 } });
  if (!otp || !timingSafeEqual(Buffer.from(otp.hash), Buffer.from(hash(phone, String(code))))) throw new AppError(422, 'Wrong or expired code.');
  return otp;
}
