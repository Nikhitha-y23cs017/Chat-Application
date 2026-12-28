'use client';
import { useEffect, useRef, useState } from 'react';
import Avatar from './Avatar';
import { API } from '@/lib/api';
import { useVoice } from '@/lib/useVoice';

const emojis = ['😀', '😂', '😍', '😊', '😎', '😢', '😡', '🙏', '👍', '👏', '🔥', '❤️', '🎉', '💯', '🤔', '👋'];

export const lastSeen = (u) => (u.isOnline ? 'online' : `last seen ${new Date(u.lastSeen).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' })}`);
const ticks = (m) => (m.failed ? 'Not sent' : m.pending ? '🕓' : m.status === 'sent' ? '✓' : '✓✓');

export default function ChatWindow({ chat, peer, onProfile }) {
  const { me, active, typing, show, load, send, sendFile, change: act, emitTyping, setToast } = chat;
  const [reply, setReply] = useState(null);
  const [editing, setEditing] = useState(null);
  const [picker, setPicker] = useState(false);
  const [menu, setMenu] = useState(null);
  const voice = useVoice(sendFile, setToast);
  const [uploading, setUploading] = useState(false);
  const { messages, hasMore, loading } = chat.chat;
  const [text, setText] = useState('');
  const bottom = useRef(null);
  const idle = useRef(null);
  const lastKey = messages.at(-1)?.clientId;

  useEffect(() => { bottom.current?.scrollIntoView(); }, [lastKey, typing[active.id]]);
  useEffect(() => { setText(''); setReply(null); setEditing(null); setMenu(null); voice.cancel(); return () => clearTimeout(idle.current); }, [active.id]);

  function change(value) {
    setText(value);
    clearTimeout(idle.current);
    emitTyping(value ? 'typing' : 'stop-typing');
    idle.current = setTimeout(() => emitTyping('stop-typing'), 1500);
  }
  async function attach(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (!file) return;
    setUploading(true);
    await sendFile(file);
    setUploading(false);
  }
  function submit(event) {
    event.preventDefault();
    if (!text.trim()) return;
    if (editing) act('edit-message', { messageId: editing, message: text.trim() });
    else send(text.trim(), undefined, reply);
    setReply(null);
    setEditing(null);
    setPicker(false);
    change('');
  }

  return (
    <section className="flex min-w-0 flex-1 flex-col bg-[#efeae2]">
      <header className="flex items-center gap-3 bg-slate-200 p-3">
        <button className="cursor-pointer text-2xl md:hidden" aria-label="Back to chats" onClick={() => show(null)}>←</button>
        <button onClick={() => onProfile(peer)} className="flex cursor-pointer items-center gap-3 text-left">
          <Avatar user={peer} dot />
          <span>
            <span className="block font-bold">{peer.name}</span>
            <span className="block text-sm text-slate-600">{typing[active.id] ? 'typing…' : lastSeen(peer)}</span>
          </span>
        </button>
      </header>
      <div className="flex-1 space-y-1 overflow-y-auto p-3" aria-live="polite">
        {loading && <p className="text-center text-sm">Loading…</p>}
        {hasMore && <button className="mx-auto block cursor-pointer text-sm underline" onClick={() => load(active.id, messages[0]._id)}>Load older messages</button>}
        {!loading && !messages.length && <p className="text-center text-slate-600">No messages yet. Say hello.</p>}
        {messages.map((m) => {
          const mine = m.senderId === me._id;
          return (
            <div key={m.senderId + m.clientId} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[80%] rounded-lg px-3 py-1.5 shadow-sm ${mine ? 'bg-[#d9fdd3]' : 'bg-white'}`}>
                {m.replyTo && <p className="mb-1 truncate border-l-4 border-emerald-600 bg-black/5 px-2 text-sm">{m.replyTo.message}</p>}
                {m.messageType === 'file' && m.file.audio ? (
                  <audio controls preload="none" src={`${API}/api/files/${m._id}?view=1`} className="max-w-full" />
                ) : m.messageType === 'file' ? (
                  <a href={`${API}/api/files/${m._id}`} className="block break-all">
                    {m.file.image && <img src={`${API}/api/files/${m._id}?view=1`} alt="" className="mb-1 max-h-60 rounded" />}
                    <span className="underline">📄 {m.file.name}</span>
                    <span className="block text-xs text-slate-500">{Math.max(1, Math.round(m.file.size / 1024))} KB · Download</span>
                  </a>
                ) : <p className="break-words whitespace-pre-wrap">{m.message}</p>}
                <p className="text-right text-xs text-slate-500">
                  {m.editedAt && !m.deleted && 'edited · '}{new Date(m.createdAt).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}{' '}
                  {mine && <span title={m.status} data-status={m.status} className={m.status === 'read' ? 'text-sky-600' : ''}>{ticks(m)}</span>}
                  {m.failed && <button className="ml-2 cursor-pointer underline" onClick={() => send(m.message, m.clientId, m.replyTo)}>Retry</button>}
                  {!m.pending && !m.failed && <button className="ml-2 cursor-pointer px-1" aria-label="Message options" onClick={() => setMenu(menu === m._id ? null : m._id)}>⋮</button>}
                </p>
                {menu === m._id && (
                  <div className="flex flex-wrap justify-end gap-3 text-sm underline" onClick={() => setMenu(null)}>
                    {!m.deleted && <button onClick={() => { setReply({ _id: m._id, senderId: m.senderId, message: m.message }); setEditing(null); }}>Reply</button>}
                    {mine && !m.deleted && m.messageType === 'text' && <button onClick={() => { setEditing(m._id); setReply(null); setText(m.message); }}>Edit</button>}
                    <button onClick={() => act('delete-message', { messageId: m._id })}>Delete for me</button>
                    {mine && !m.deleted && <button onClick={() => window.confirm('Delete for everyone?') && act('delete-message', { messageId: m._id, forEveryone: true })}>Delete for everyone</button>}
                  </div>
                )}
              </div>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>
      {(reply || editing) && (
        <div className="flex justify-between gap-2 bg-slate-100 px-3 py-1 text-sm">
          <span className="truncate">{editing ? 'Editing message' : `Replying to: ${reply.message}`}</span>
          <button className="cursor-pointer" aria-label="Cancel" onClick={() => { setReply(null); setEditing(null); setText(''); }}>✕</button>
        </div>
      )}
      {picker && <div className="flex flex-wrap gap-2 bg-slate-100 p-2 text-2xl">{emojis.map((e) => <button key={e} type="button" className="cursor-pointer" onClick={() => change(text + e)}>{e}</button>)}</div>}
      <form onSubmit={submit} className="flex gap-2 bg-slate-200 p-3">
        <button type="button" className="cursor-pointer text-xl" aria-label="Emoji" onClick={() => setPicker(!picker)}>😊</button>
        <label className="grid cursor-pointer place-items-center rounded-lg bg-white px-3" title="Send a file (10 MB maximum)">
          <span aria-hidden="true">{uploading ? '⏳' : '📎'}</span>
          <input type="file" className="sr-only" aria-label="Attach a file" disabled={uploading} onChange={attach} />
        </label>
        <input className="input" aria-label="Message" placeholder="Type a message" maxLength={4000} value={text} onChange={(e) => change(e.target.value)} />
        <button type="button" className={`cursor-pointer rounded-lg px-3 ${voice.recording ? 'bg-red-600 text-white' : 'bg-white'}`} aria-label={voice.recording ? 'Stop and send' : 'Record voice message'} onClick={voice.toggle}>{voice.recording ? '⏹' : '🎤'}</button>
        <button className="btn" disabled={!text.trim()}>{editing ? 'Save' : 'Send'}</button>
      </form>
    </section>
  );
}
