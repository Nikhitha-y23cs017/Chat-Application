import { Conversation, Message } from '../models/index.js';
import * as chat from '../services/chat.js';
import { id } from '../utils.js';
import { publicUser } from './auth.js';

export async function listConversations(req, res) {
  const me = String(req.user._id);
  const items = await Conversation.find({ participants: req.user._id }).populate('participants').populate('lastMessage').sort({ updatedAt: -1 });
  res.json({ conversations: await Promise.all(items.map(async (c) => ({
    _id: c._id, lastMessage: c.lastMessage?.deletedFor?.some((u) => String(u) === me) ? null : c.lastMessage, updatedAt: c.updatedAt,
    peer: publicUser(c.participants.find((p) => String(p._id) !== me)),
    unread: await Message.countDocuments({ conversationId: c._id, receiverId: me, status: { $ne: 'read' }, deletedFor: { $ne: me }, deleted: { $ne: true } }),
  }))) });
}

export async function createConversation(req, res) {
  const conversation = await chat.openConversation(req.user._id, req.body?.userId);
  res.json({ conversationId: conversation._id });
}

export async function getMessages(req, res) {
  await chat.membership(req.user._id, req.params.id);
  const filter = { conversationId: req.params.id, deletedFor: { $ne: req.user._id } };
  if (req.query.before) filter._id = { $lt: id(req.query.before) };
  const found = await Message.find(filter).sort({ _id: -1 }).limit(51).populate('replyTo', 'message senderId');
  res.json({ messages: found.slice(0, 50).reverse(), hasMore: found.length > 50 });
}

export async function postMessage(req, res) {
  const message = await chat.sendMessage(req.app.get('io'), req.user._id, { ...req.body, conversationId: req.params.id });
  res.status(201).json({ message });
}

export async function updateStatus(req, res) {
  await chat.markStatus(req.app.get('io'), req.user._id, req.body?.status, { ...req.body, conversationId: req.params.id });
  res.json({ ok: true });
}
