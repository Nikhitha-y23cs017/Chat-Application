import mongoose from 'mongoose';
import { User, Conversation, Message, Otp } from '../models/index.js';

export async function connectDB(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 8000 });
  await Promise.all([User.init(), Conversation.init(), Message.init(), Otp.init()]);
  await User.updateMany({ isOnline: true }, { isOnline: false, lastSeen: new Date() });
}
