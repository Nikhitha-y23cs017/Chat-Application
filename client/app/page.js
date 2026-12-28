'use client';
import { useEffect, useState } from 'react';
import Sidebar from '@/components/Sidebar';
import ChatWindow from '@/components/ChatWindow';
import Profile from '@/components/Profile';
import { useChat } from '@/lib/useChat';

export default function Home() {
  const chat = useChat();
  const [profile, setProfile] = useState(null);
  const { me, active, users, conversations, connected, toast, setToast } = chat;
  const peer = active && (users.find((u) => u._id === active.peerId) || conversations?.find((c) => c._id === active.id)?.peer);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(''), 4000);
    return () => clearTimeout(timer);
  }, [toast, setToast]);

  if (!me) return <p className="p-6">Loading…</p>;
  return (
    <main className="flex h-dvh flex-col">
      {!connected && <p role="status" className="bg-amber-200 p-1 text-center text-sm">Connecting…</p>}
      <div className="flex min-h-0 flex-1">
        <Sidebar chat={chat} onProfile={setProfile} />
        {peer ? <ChatWindow chat={chat} peer={peer} onProfile={setProfile} />
          : <section className="hidden flex-1 place-items-center text-slate-500 md:grid">Choose a person to start chatting.</section>}
      </div>
      {profile && <Profile user={profile} mine={profile._id === me._id} onSaved={chat.setMe} onClose={() => setProfile(null)} />}
      {toast && <p role="alert" className="fixed top-4 right-4 z-20 rounded-lg bg-slate-900 px-4 py-2 text-white">{toast}</p>}
    </main>
  );
}
