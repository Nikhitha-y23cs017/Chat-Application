import mongoose from 'mongoose';

const schema = new mongoose.Schema({
  name: { type: String, required: true, maxlength: 50 },
  phone: { type: String, required: true, unique: true },
  contacts: { type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], select: false },
  profileImage: { type: String, default: '', maxlength: 60000 },
  isOnline: { type: Boolean, default: false },
  lastSeen: { type: Date, default: Date.now },
  tokenVersion: { type: Number, default: 0, select: false },
}, { timestamps: true, collection: 'phone_users' });

export default mongoose.model('User', schema);
