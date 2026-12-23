import { useEffect, useState } from 'react';
import { api, session } from './api';

export const money = (n) => '₹' + Number(n).toLocaleString('en-IN', { maximumFractionDigits: 2 });
export const when = (iso) => new Date(iso).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });

export function Loading({ text }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => { const t = setTimeout(() => setSlow(true), 5000); return () => clearTimeout(t); }, []);
  return (
    <div className="loading" role="status">
      <div className="shuffle" aria-hidden="true"><i /><i /><i /></div>
      <p>{text}</p>
      {slow && <p className="muted">The server is waking up. This can take about a minute.</p>}
    </div>
  );
}

export function Problem({ error, retry }) {
  return (
    <div className="problem" role="alert">
      <p>{error}</p>
      {retry && <button className="btn ghost" onClick={retry}>Try again</button>}
    </div>
  );
}

export function CountUp({ value }) {
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setShown(value); return; }
    const from = value * 1.5, start = performance.now();
    let frame;
    const step = (now) => {
      const p = Math.min((now - start) / 700, 1);
      setShown(Math.round(from + (value - from) * (1 - (1 - p) ** 3)));
      if (p < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return money(shown);
}

export function SignIn({ onDone, reason }) {
  const [mode, setMode] = useState('register');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    const form = Object.fromEntries(new FormData(event.target));
    setBusy(true); setError('');
    try {
      if (mode === 'register') await api.register(form);
      const result = await api.login({ email: form.email, password: form.password });
      session.set(result);
      onDone(result);
    } catch (e) {
      setError(e.status === 401 ? 'Email or password is wrong.' : e.message);
    } finally { setBusy(false); }
  }
  return (
    <form className="card stack" onSubmit={submit}>
      <h2>{mode === 'register' ? 'Create your account' : 'Sign in'}</h2>
      <p className="muted">{reason}</p>
      {mode === 'register' && <>
        <label>Full name<input name="fullName" required maxLength={120} autoComplete="name" /></label>
        <label>Phone<input name="phone" type="tel" required pattern="[+]?[0-9]{10,15}" title="10 to 15 digits, no spaces" autoComplete="tel" /></label>
      </>}
      <label>Email<input name="email" type="email" required autoComplete="email" /></label>
      <label>Password<input name="password" type="password" required minLength={8} maxLength={72} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} /></label>
      {error && <Problem error={error} />}
      <button className="btn" disabled={busy}>{busy ? 'Please wait…' : mode === 'register' ? 'Create account' : 'Sign in'}</button>
      <button type="button" className="link" onClick={() => { setMode(mode === 'register' ? 'login' : 'register'); setError(''); }}>
        {mode === 'register' ? 'I already have an account' : 'I need a new account'}
      </button>
    </form>
  );
}
