import { User } from '../models/index.js';
import { normalizePhone } from '../services/otp.js';
import { AppError } from '../utils.js';

// Matches numbers to registered users. Unmatched numbers are not stored.
export async function addContacts(req, res) {
  const input = req.body?.phones;
  if (!Array.isArray(input) || !input.length || input.length > 500) throw new AppError(422, 'Send 1 to 500 phone numbers.');
  const phones = [...new Set(input.map(normalizePhone).filter((p) => p && p !== req.user.phone))];
  const found = await User.find({ phone: { $in: phones } }).select('_id');
  await User.updateOne({ _id: req.user._id }, { $addToSet: { contacts: { $each: found.map((u) => u._id) } } });
  res.json({ added: found.length, notFound: phones.length - found.length });
}
