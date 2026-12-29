'use client';
import Link from 'next/link';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function LoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal masuk.');
      router.push('/petugas');
      router.refresh();
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="wrap center full">
      <section className="card form-card">
        <h1>Masuk petugas</h1>
        <p className="muted">Panel ini untuk petugas pendaftaran dan dokter.</p>
        <form onSubmit={submit}>
          <label htmlFor="u">Nama pengguna</label>
          <input id="u" value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoFocus required />
          <label htmlFor="p">Kata sandi</label>
          <input id="p" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
          {error ? <p className="alert" role="alert">{error}</p> : null}
          <button className="btn btn-primary block" type="submit" disabled={busy}>{busy ? 'Memeriksa…' : 'Masuk'}</button>
        </form>
        <p><Link href="/">Kembali ke beranda</Link></p>
      </section>
    </main>
  );
}
