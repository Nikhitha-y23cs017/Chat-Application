'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { API, api } from './api';

const rank = { sent: 0, delivered: 1, read: 2 };

function beep() {
  try {
    const audio = new AudioContext();
    const tone = audio.createOscillator();
    const gain = audio.createGain();
    gain.gain.value = 0.08;
    tone.frequency.value = 880;
    tone.connect(gain).connect(audio.destination);
    tone.start();
    tone.stop(audio.currentTime + 0.15);
    tone.onended = () => audio.close();
  } catch {}
}
const merge = (list, incoming) => {
  const map = new Map(list.map((m) => [m.clientId + m.senderId, m]));
  for (const m of incoming) {
    const key = m.clientId + m.senderId;
    const old = map.get(key);
    // Never let an older copy lower a tick.
    map.set(key, old && rank[old.status] > rank[m.status] ? { ...m, status: old.status } : m);
  }
  return [...map.values()].sort((a, b) => (a._id || '~').localeCompare(b._id || '~'));
};

export function useChat() {
  const [me, setMe] = useState(null);
  const [users, setUsers] = useState([]);
  const [conversations, setConversations] = useState(null);
  const [active, setActive] = useState(null); // { id, peerId }
  const [chat, setChat] = useState({ messages: [], hasMore: false, loading: false });
  const [typing, setTyping] = useState({});
  const [connected, setConnected] = useState(false);
  const [toast, setToast] = useState('');
  const socket = useRef(null);
  const activeRef = useRef(null);
  const meRef = useRef(null);
  const timers = useRef({});
  const names = useRef({});

  const fail = useCallback((e) => (e.status === 401 ? window.location.replace('/login') : setToast(e.message)), []);

  const refresh = useCallback(async () => {
    try {
      const [c, u] = await Promise.all([api('/conversations'), api('/users')]);
      setConversations(c.conversations);
      for (const { peer } of c.conversations) names.current[peer._id] = peer.name;
      setUsers(u.users);
      for (const { _id, lastMessage: m } of c.conversations) {
        if (m?.receiverId === meRef.current && m.status === 'sent') socket.current?.emit('message-delivered', { conversationId: _id, upTo: m._id });
      }
    } catch (e) { fail(e); }
  }, [fail]);

  const load = useCallback(async (id, before) => {
    setChat((c) => ({ ...c, loading: true }));
    try {
      const data = await api(`/conversations/${id}/messages${before ? `?before=${before}` : ''}`);
      if (activeRef.current?.id !== id) return;
      setChat((c) => ({ messages: merge(c.messages, data.messages), hasMore: before || !c.messages.length ? data.hasMore : c.hasMore, loading: false }));
    } catch (e) { setChat((c) => ({ ...c, loading: false })); fail(e); }
  }, [fail]);

  useEffect(() => {
    let s;
    let cancelled = false;
    api('/auth/me').then(({ user }) => {
      if (cancelled) return;
      setMe(user);
      meRef.current = user._id;
      s = socket.current = io(API, {
        // A fresh token for every connection attempt.
        auth: (done) => api('/auth/socket-token').then(({ token }) => done({ token }), () => done({})),
      });
      const presence = (userId, patch) => {
        const apply = (u) => (u._id === userId ? { ...u, ...patch } : u);
        setUsers((list) => list.map(apply));
        setConversations((list) => list?.map((c) => ({ ...c, peer: apply(c.peer) })));
      };
      s.on('connect', () => { // also runs after reconnecting, to catch up
        setConnected(true);
        refresh();
        const current = activeRef.current;
        if (current) { s.emit('join-conversation', { conversationId: current.id }); load(current.id); }
      });
      s.on('disconnect', (reason) => { setConnected(false); setTyping({}); if (reason === 'io server disconnect') window.location.replace('/login'); });
      s.on('connect_error', (e) => {
        if (e.message !== 'unauthorized') return;
        api('/auth/me').then(() => setTimeout(() => !cancelled && s.connect(), 3000)).catch(fail);
      });
      s.on('user-online', ({ userId }) => presence(userId, { isOnline: true }));
      s.on('user-offline', ({ userId, lastSeen }) => presence(userId, { isOnline: false, lastSeen }));
      s.on('typing', ({ conversationId }) => {
        clearTimeout(timers.current[conversationId]);
        setTyping((t) => ({ ...t, [conversationId]: true }));
        timers.current[conversationId] = setTimeout(() => setTyping((t) => ({ ...t, [conversationId]: false })), 4000);
      });
      s.on('stop-typing', ({ conversationId }) => setTyping((t) => ({ ...t, [conversationId]: false })));
      s.on('receive-message', (m) => {
        if (m.receiverId === meRef.current) s.emit('message-delivered', { conversationId: m.conversationId, upTo: m._id });
        if (activeRef.current?.id === m.conversationId) setChat((c) => ({ ...c, messages: merge(c.messages, [m]) }));
        if (m.receiverId === meRef.current && (activeRef.current?.id !== m.conversationId || document.hidden)) {
          const title = names.current[m.senderId] || 'New message';
          beep();
          setToast(`${title}: ${m.message.slice(0, 60)}`);
          if (document.hidden && window.Notification?.permission === 'granted') new Notification(title, { body: m.message.slice(0, 100), tag: m.conversationId });
        }
        refresh();
      });
      s.on('message-updated', (m) => {
        setChat((c) => ({ ...c, messages: c.messages.map((old) => {
          if (old._id === m._id) return { ...m, status: rank[old.status] > rank[m.status] ? old.status : m.status };
          return old.replyTo?._id === m._id ? { ...old, replyTo: { ...old.replyTo, message: m.message } } : old;
        }) }));
        refresh();
      });
      s.on('message-removed', ({ messageId }) => {
        setChat((c) => ({ ...c, messages: c.messages.filter((m) => m._id !== messageId) }));
        refresh();
      });
      for (const status of ['delivered', 'read']) {
        s.on(`message-${status}`, ({ conversationId, upTo, readerId }) => {
          setChat((c) => ({ ...c, messages: c.messages.map((m) => (m.conversationId === conversationId && m.receiverId === readerId && m._id <= upTo && rank[status] > rank[m.status] ? { ...m, status } : m)) }));
          refresh();
        });
      }
    }).catch(() => window.location.replace('/login'));
    return () => { cancelled = true; s?.disconnect(); };
  }, [refresh, load, fail]);

  // Read receipts only while the conversation is open and the tab is visible.
  useEffect(() => {
    const markRead = () => {
      if (!active || !connected || document.visibilityState !== 'visible') return;
      const last = chat.messages.findLast((m) => m.receiverId === me?._id && m.conversationId === active.id);
      if (last && last.status !== 'read') socket.current.emit('message-read', { conversationId: active.id, upTo: last._id });
    };
    markRead();
    document.addEventListener('visibilitychange', markRead);
    return () => document.removeEventListener('visibilitychange', markRead);
  }, [chat.messages, active, me, connected]);

  function show(next) {
    if (activeRef.current) socket.current.emit('stop-typing', { conversationId: activeRef.current.id });
    activeRef.current = next;
    setActive(next);
    setChat({ messages: [], hasMore: false, loading: false });
    if (next) { socket.current.emit('join-conversation', { conversationId: next.id }); load(next.id); }
  }

  async function openUser(peerId) {
    try {
      const { conversationId } = await api('/conversations', { body: { userId: peerId } });
      show({ id: conversationId, peerId });
      refresh();
    } catch (e) { fail(e); }
  }

  // Not randomUUID: it is unavailable over plain http on a LAN address.
  async function send(text, clientId = `${Date.now()}-${Math.random().toString(36).slice(2)}`, reply) {
    const { id, peerId } = activeRef.current;
    const draft = { clientId, senderId: me._id, receiverId: peerId, conversationId: id, message: text, replyTo: reply, status: 'sent', createdAt: new Date().toISOString(), pending: true };
    const apply = (m) => activeRef.current?.id === id && setChat((c) => ({ ...c, messages: merge(c.messages, [m]) }));
    apply(draft);
    try {
      const result = await socket.current.timeout(8000).emitWithAck('send-message', { conversationId: id, message: text, clientId, replyTo: reply?._id });
      if (!result.ok) throw new Error(result.error);
      apply(result.message);
    } catch (e) {
      apply({ ...draft, pending: false, failed: true });
      setToast(e.message.includes('timed out') ? 'Message not sent. Check your connection.' : e.message);
    }
  }

  async function sendFile(file) {
    const { id } = activeRef.current;
    if (!file.size || file.size > 10 * 1024 * 1024) return setToast('Choose a file between 1 byte and 10 MB.');
    try {
      const res = await fetch(`/api/conversations/${id}/files?name=${encodeURIComponent(file.name)}`, { method: 'POST', headers: { 'Content-Type': 'application/octet-stream' }, body: file });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw Object.assign(new Error(data.error || 'Upload failed.'), { status: res.status });
      if (activeRef.current?.id === id) setChat((c) => ({ ...c, messages: merge(c.messages, [data.message]) }));
      refresh();
    } catch (e) { fail(e); }
  }

  async function change(event, payload) {
    try {
      const result = await socket.current.timeout(8000).emitWithAck(event, payload);
      if (!result.ok) setToast(result.error);
    } catch { setToast('No response from the server.'); }
  }

  const emitTyping = (event) => activeRef.current && socket.current.emit(event, { conversationId: activeRef.current.id });

  async function logout() {
    try { await api('/auth/logout', { body: {} }); window.location.replace('/login'); } catch (e) { fail(e); }
  }

  return { refresh, me, setMe, users, conversations, active, chat, typing, connected, toast, setToast, show, openUser, load, send, sendFile, change, emitTyping, logout };
}
