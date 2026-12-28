'use client';
import { useState } from 'react';
import Avatar from './Avatar';
import { lastSeen } from './ChatWindow';
import { api, toAvatar } from '@/lib/api';

export default function Profile({ user, mine, onSaved, onClose }) {
  const [name, setName] = useState(user.name);
  const [profileImage, setImage] = useState(user.profileImage);
  const [error, setError] = useState('');

  async function save() {
    try {
      onSaved((await api('/users/me', { method: 'PATCH', body: { name, profileImage } })).user);
      onClose();
    } catch (e) { setError(e.message); }
  }

  return (
    <div role="dialog" aria-modal="true" aria-label="Profile" className="fixed inset-0 z-10 grid place-items-center bg-black/50 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-xl bg-white p-5">
        <Avatar user={{ ...user, profileImage }} />
        {mine ? (
          <>
            <label className="block">Name<input className="input" value={name} maxLength={50} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block">New photo<input className="input" type="file" accept="image/*" onChange={(e) => e.target.files[0] && toAvatar(e.target.files[0]).then(setImage).catch(() => setError('Could not read that image.'))} /></label>
            <button className="btn mr-2" onClick={save}>Save</button>
          </>
        ) : <><h2 className="text-xl font-bold">{user.name}</h2><p>{lastSeen(user)}</p></>}
        <p>{user.phone}</p>
        <p className="text-sm text-slate-500">Joined {new Date(user.createdAt).toLocaleDateString()}</p>
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="cursor-pointer underline" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
