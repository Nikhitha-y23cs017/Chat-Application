import { env } from '../config/env.js';
import { userFromCookie, userFromSocketToken } from '../middleware/auth.js';
import { Conversation, User } from '../models/index.js';
import { deleteMessage, editMessage } from '../services/edit.js';
import { markStatus, membership, sendMessage } from '../services/chat.js';

// Presence goes only to people who chat with this user or saved them.
async function announce(io, userId, event, data) {
  const [chats, savers] = await Promise.all([
    Conversation.find({ participants: userId }).distinct('participants'),
    User.find({ contacts: userId }).distinct('_id'),
  ]);
  const rooms = [...new Set([...chats, ...savers].map(String))].filter((id) => id !== userId).map((id) => `user:${id}`);
  if (rooms.length) io.to(rooms).emit(event, data);
}

export function setupSocket(io) {
  const online = new Map(); // userId -> open connections

  io.use(async (socket, next) => {
    try {
      const user = socket.handshake.headers.origin && socket.handshake.headers.origin !== env.origin
        ? null
        : socket.handshake.auth?.token ? await userFromSocketToken(socket.handshake.auth.token) : await userFromCookie(socket.handshake.headers.cookie);
      if (!user) return next(new Error('unauthorized'));
      socket.data.userId = String(user._id);
      next();
    } catch { next(new Error('server error')); }
  });

  io.on('connection', (socket) => {
    const { userId } = socket.data;
    const joined = new Map(); // conversationId -> other participant
    let sends = [];
    socket.join(`user:${userId}`);
    online.set(userId, (online.get(userId) || 0) + 1);

    // Register handlers before any await so early events are not lost.
    const on = (event, handler) => socket.on(event, async (payload, ack) => {
      const reply = typeof ack === 'function' ? ack : () => {};
      try { reply({ ok: true, ...(await handler(payload || {})) }); }
      catch (error) {
        if (!error.status) console.error(error);
        reply({ ok: false, error: error.status ? error.message : 'Server error.' });
      }
    });

    on('join-conversation', async ({ conversationId }) => {
      joined.set(conversationId, (await membership(userId, conversationId)).peerId);
    });
    on('send-message', async (payload) => {
      sends = [...sends.filter((t) => Date.now() - t < 10000), Date.now()];
      if (sends.length > 30) throw Object.assign(new Error('You are sending too fast.'), { status: 429 });
      return { message: await sendMessage(io, userId, payload) };
    });
    for (const event of ['typing', 'stop-typing']) {
      on(event, async ({ conversationId }) => {
        const peer = joined.get(conversationId);
        if (peer) io.to(`user:${peer}`).emit(event, { conversationId, userId });
      });
    }
    on('edit-message', (payload) => editMessage(io, userId, payload));
    on('delete-message', (payload) => deleteMessage(io, userId, payload));
    on('message-delivered', (payload) => markStatus(io, userId, 'delivered', payload));
    on('message-read', (payload) => markStatus(io, userId, 'read', payload));

    socket.on('disconnect', async () => {
      for (const [conversationId, peer] of joined) io.to(`user:${peer}`).emit('stop-typing', { conversationId, userId });
      online.set(userId, online.get(userId) - 1);
      if (online.get(userId) > 0) return;
      online.delete(userId);
      const lastSeen = new Date();
      await User.updateOne({ _id: userId }, { isOnline: false, lastSeen }).catch(console.error);
      if (!online.has(userId)) await announce(io, userId, 'user-offline', { userId, lastSeen }).catch(console.error);
    });

    User.updateOne({ _id: userId }, { isOnline: true })
      .then(() => online.has(userId) && announce(io, userId, 'user-online', { userId }))
      .catch(console.error);
  });
}
