// Shared by REST and sockets. The sender is always the authenticated user.
import { Conversation, Message, User } from '../models/index.js';
import { AppError, id, text } from '../utils.js';

export async function membership(userId, conversationId) {
  const conversation = await Conversation.findOne({ _id: id(conversationId), participants: userId });
  if (!conversation) throw new AppError(404, 'Conversation not found.');
  return { conversation, peerId: String(conversation.participants.find((p) => String(p) !== String(userId))) };
}

export async function openConversation(userId, otherId) {
  const other = id(otherId);
  if (other === String(userId) || !(await User.exists({ _id: other }))) throw new AppError(422, 'Choose another user.');
  const directKey = [String(userId), other].sort().join(':');
  return Conversation.findOneAndUpdate({ directKey }, { $setOnInsert: { participants: [userId, other] } }, { upsert: true, returnDocument: 'after' });
}

export async function sendMessage(io, userId, { conversationId, message, clientId, replyTo } = {}, extra = {}) {
  // "extra" is set only by the server, never taken from the client.
  const { conversation, peerId } = await membership(userId, conversationId);
  const data = { conversationId: conversation._id, senderId: userId, receiverId: peerId, message: text(message, 'Message', 4000), clientId: text(clientId, 'Client ID', 64), ...extra };
  if (replyTo) {
    if (!(await Message.exists({ _id: id(replyTo), conversationId: conversation._id }))) throw new AppError(422, 'Cannot reply to that message.');
    data.replyTo = replyTo;
  }
  let saved;
  try {
    saved = await Message.create(data);
  } catch (error) {
    if (error.code !== 11000) throw error;
    return Message.findOne({ senderId: userId, clientId: data.clientId, conversationId: conversation._id });
  }
  await Conversation.updateOne({ _id: conversation._id }, { lastMessage: saved._id });
  await saved.populate('replyTo', 'message senderId');
  io.to([`user:${peerId}`, `user:${userId}`]).emit('receive-message', saved.toJSON());
  return saved;
}

// Marks messages addressed to this user, up to the newest one their device reports.
export async function markStatus(io, userId, status, { conversationId, upTo } = {}) {
  if (!['delivered', 'read'].includes(status)) throw new AppError(422, 'Invalid status.');
  const { peerId } = await membership(userId, conversationId);
  const filter = { conversationId, receiverId: userId, _id: { $lte: id(upTo) }, status: status === 'read' ? { $ne: 'read' } : 'sent' };
  const result = await Message.updateMany(filter, { status, ...(status === 'read' && { readAt: new Date() }) });
  if (result.modifiedCount) io.to([`user:${peerId}`, `user:${userId}`]).emit(`message-${status}`, { conversationId, upTo, readerId: String(userId) });
}
