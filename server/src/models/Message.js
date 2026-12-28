import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  conversationId: { type: ObjectId, ref: 'Conversation', required: true },
  senderId: { type: ObjectId, ref: 'User', required: true },
  receiverId: { type: ObjectId, ref: 'User', required: true },
  message: { type: String, required: true, maxlength: 4000 },
  messageType: { type: String, enum: ['text', 'file'], default: 'text' },
  file: { type: { stored: String, name: String, size: Number, image: Boolean, audio: Boolean }, default: undefined, _id: false },
  status: { type: String, enum: ['sent', 'delivered', 'read'], default: 'sent' },
  clientId: { type: String, required: true, maxlength: 64 }, // makes retries safe
  readAt: Date,
  replyTo: { type: ObjectId, ref: 'Message' },
  editedAt: Date,
  deleted: Boolean,
  deletedFor: [ObjectId],
}, { timestamps: true, collection: 'phone_messages', toJSON: { transform: (_doc, out) => { delete out.deletedFor; if (out.file) delete out.file.stored; return out; } } });
schema.index({ conversationId: 1, _id: -1 });
schema.index({ receiverId: 1, status: 1 });
schema.index({ senderId: 1, clientId: 1 }, { unique: true });

export default mongoose.model('Message', schema);
