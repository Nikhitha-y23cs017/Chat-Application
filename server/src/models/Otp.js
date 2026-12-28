import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  phone: { type: String, required: true, unique: true },
  hash: String,
  attempts: Number,
  sentAt: Date,
  expiresAt: { type: Date, expires: 0 },
});

export default mongoose.model('Otp', schema);
