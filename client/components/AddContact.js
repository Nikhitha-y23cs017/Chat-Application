'use client';
import { useState } from 'react';
import { api } from '@/lib/api';

export default function AddContact({ onAdded }) {
  const [value, setValue] = useState('');
  const [message, setMessage] = useState('');

  async function add(phones) {
    if (!phones.length) return setMessage('No phone numbers found.');
    try {
      let added = 0;
      let notFound = 0;
      for (let i = 0; i < phones.length; i += 500) {
        const result = await api('/contacts', { body: { phones: phones.slice(i, i + 500) } });
        added += result.added;
        notFound += result.notFound;
      }
      setValue('');
      setMessage(`${added} on chat, ${notFound} not registered.`);
      onAdded();
    } catch (e) { setMessage(e.message); }
  }

  // Reads TEL lines from a contacts export (.vcf).
  async function importFile(event) {
    const file = event.target.files[0];
    event.target.value = '';
    if (file) add([...(await file.text()).matchAll(/^(?:item\d+\.)?TEL[^:]*:(.+)$/gim)].map((m) => m[1].trim()));
  }

  // Phone contact picker: supported mainly by Chrome on Android, over HTTPS.
  async function pick() {
    try {
      const picked = await navigator.contacts.select(['tel'], { multiple: true });
      add(picked.flatMap((c) => c.tel));
    } catch { setMessage('Contacts were not shared.'); }
  }

  return (
    <div className="space-y-1 border-b border-slate-200 p-2 text-sm">
      <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); add([value]); }}>
        <input className="input" type="tel" aria-label="Contact phone number" placeholder="Add phone number" value={value} required onChange={(e) => setValue(e.target.value.replace(/[^\d+]/g, ''))} />
        <button className="btn">Add</button>
      </form>
      <label className="block cursor-pointer text-emerald-800 underline">Import contacts (.vcf file)
        <input type="file" accept=".vcf,text/vcard" className="sr-only" onChange={importFile} />
      </label>
      {typeof navigator !== 'undefined' && navigator.contacts && <button className="cursor-pointer text-emerald-800 underline" onClick={pick}>Sync phone contacts</button>}
      {message && <p role="status">{message}</p>}
    </div>
  );
}
