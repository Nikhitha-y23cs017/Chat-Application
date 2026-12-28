'use client';
import { useEffect, useState } from 'react';
import { api, toAvatar } from '@/lib/api';

export default function Login() {
  const [step, setStep] = useState('phone'); // phone, code, name
  const [phone, setPhone] = useState('+91');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [profileImage, setImage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { api('/auth/me').then(() => window.location.replace('/')).catch(() => {}); }, []);

  async function run(action) {
    setBusy(true);
    setError('');
    try { await action(); } catch (e) { setError(e.message); }
    setBusy(false);
  }
  const sendCode = () => run(async () => {
    await api('/auth/request-otp', { body: { phone } });
    setCode('');
    setStep('code');
  });
  function submit(event) {
    event.preventDefault();
    if (step === 'phone') return sendCode();
    run(async () => {
      const result = await api('/auth/verify', { body: { phone, code, ...(step === 'name' && { name, profileImage }) } });
      if (result.needName) return setStep('name');
      window.location.replace('/');
    });
  }

  return (
    <main className="mx-auto max-w-sm p-4 pt-16">
      <form method="post" onSubmit={submit} className="space-y-3 rounded-xl bg-white p-6 shadow">
        <h1 className="text-2xl font-bold">Sign in with your phone</h1>
        {step === 'phone' && (
          <label className="block">Phone number with country code
            <input className="input" type="tel" value={phone} required onChange={(e) => setPhone(e.target.value.replace(/[^\d+]/g, '').slice(0, 16))} />
          </label>
        )}
        {step === 'code' && (
          <label className="block">6-digit code sent to {phone}
            <input className="input" inputMode="numeric" autoComplete="one-time-code" value={code} required minLength={6} onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))} />
          </label>
        )}
        {step === 'name' && (
          <>
            <label className="block">Your name<input className="input" value={name} required minLength={2} maxLength={50} onChange={(e) => setName(e.target.value)} /></label>
            <label className="block">Profile photo (optional)
              <input className="input" type="file" accept="image/*" onChange={(e) => e.target.files[0] && toAvatar(e.target.files[0]).then(setImage).catch(() => setError('Could not read that image.'))} />
            </label>
          </>
        )}
        {error && <p role="alert" className="text-red-700">{error}</p>}
        <button className="btn w-full" disabled={busy}>{busy ? 'Please wait…' : step === 'phone' ? 'Send OTP' : step === 'code' ? 'Verify' : 'Create account'}</button>
        {step !== 'phone' && (
          <div className="flex justify-between text-sm text-emerald-800 underline">
            <button type="button" className="cursor-pointer" onClick={() => { setStep('phone'); setError(''); }}>Change number</button>
            <button type="button" className="cursor-pointer" disabled={busy} onClick={sendCode}>Resend code</button>
          </div>
        )}
      </form>
    </main>
  );
}
