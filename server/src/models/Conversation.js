import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;
const schema = new mongoose.Schema({
  participants: [{ type: ObjectId, ref: 'User', required: true }],
  directKey: { type: String, unique: true, sparse: true }, // one chat per pair; unset for future groups
  lastMessage: { type: ObjectId, ref: 'Message' },
}, { timestamps: true, collection: 'phone_conversations' });
schema.index({ participants: 1, updatedAt: -1 });

export default mongoose.model('Conversation', schema);
