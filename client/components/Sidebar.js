'use client';
import { useState } from 'react';
import Avatar from './Avatar';
import AddContact from './AddContact';

export default function Sidebar({ chat, onProfile }) {
  const { me, users, conversations, active, typing, openUser, logout, refresh } = chat;
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const matches = (u) => !q || u.name.toLowerCase().includes(q) || u.phone.includes(q);
  const chats = (conversations || []).filter((c) => matches(c.peer));
  const people = users.filter((u) => matches(u) && !chats.some((c) => c.peer._id === u._id));

  const row = (user, c) => (
    <li key={user._id}>
      <button onClick={() => openUser(user._id)} className={`flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left hover:bg-slate-100 ${active?.peerId === user._id ? 'bg-emerald-50' : ''}`}>
        <Avatar user={user} dot />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{user.name}</span>
          <span className="block truncate text-sm text-slate-500">{c && typing[c._id] ? 'typing…' : c?.lastMessage?.message || user.phone}</span>
        </span>
        {c?.unread > 0 && <span className="rounded-full bg-emerald-600 px-2 text-sm text-white">{c.unread}</span>}
      </button>
    </li>
  );

  return (
    <aside className={`${active ? 'hidden md:flex' : 'flex'} w-full flex-col border-r border-slate-300 bg-white md:w-80`}>
      <div className="flex items-center gap-2 bg-slate-200 p-3">
        <button onClick={() => onProfile(me)} className="flex min-w-0 flex-1 cursor-pointer items-center gap-2 text-left">
          <Avatar user={me} /><span className="truncate font-bold">{me.name}</span>
        </button>
        <button onClick={logout} className="cursor-pointer text-sm underline">Log out</button>
      </div>
      <button className="cursor-pointer border-b border-slate-200 p-2 text-left text-sm text-emerald-800 underline" onClick={() => window.Notification?.requestPermission().then((p) => alert(p === 'granted' ? 'Notifications are on.' : 'Notifications are blocked in this browser.'))}>Turn on notifications</button>
      <AddContact onAdded={refresh} />
      <div className="p-2"><input className="input" type="search" aria-label="Search people" placeholder="Search name or number" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
      <div className="flex-1 overflow-y-auto">
        {conversations === null ? <p className="p-3">Loading…</p> : (
          <>
            <ul>{chats.map((c) => row(c.peer, c))}</ul>
            {people.length > 0 && <h2 className="px-3 pt-3 text-sm font-bold text-slate-500">Contacts</h2>}
            <ul>{people.map((u) => row(u))}</ul>
            {!chats.length && !people.length && <p className="p-3 text-slate-500">{q ? 'No one matches.' : 'No contacts yet. Add a phone number above.'}</p>}
          </>
        )}
      </div>
    </aside>
  );
}
