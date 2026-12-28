import { unlink } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { Message } from '../models/index.js';
import { AppError, id, text } from '../utils.js';
import { membership } from './chat.js';

async function find(userId, messageId) {
  const message = await Message.findById(id(messageId));
  if (!message) throw new AppError(404, 'Message not found.');
  await membership(userId, String(message.conversationId));
  return message;
}
const broadcast = async (io, message) => {
  await message.populate('replyTo', 'message senderId');
  io.to([`user:${message.senderId}`, `user:${message.receiverId}`]).emit('message-updated', message.toJSON());
};
const own = (message, userId) => {
  if (String(message.senderId) !== userId || message.deleted) throw new AppError(403, 'You cannot change this message.');
};

export async function editMessage(io, userId, { messageId, message: value }) {
  const message = await find(userId, messageId);
  own(message, userId);
  if (message.messageType !== 'text') throw new AppError(422, 'Only text messages can be edited.');
  message.message = text(value, 'Message', 4000);
  message.editedAt = new Date();
  await message.save();
  await broadcast(io, message);
}

export async function deleteMessage(io, userId, { messageId, forEveryone }) {
  const message = await find(userId, messageId);
  if (!forEveryone) {
    await Message.updateOne({ _id: message._id }, { $addToSet: { deletedFor: userId } });
    io.to(`user:${userId}`).emit('message-removed', { messageId });
    return;
  }
  own(message, userId);
  const stored = message.file?.stored;
  Object.assign(message, { deleted: true, message: 'This message was deleted', messageType: 'text', file: undefined, replyTo: undefined });
  await message.save();
  if (stored) await unlink(fileURLToPath(new URL(`../../uploads/${stored}`, import.meta.url))).catch(() => {});
  await broadcast(io, message);
}
