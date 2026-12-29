'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import usePoll from './usePoll';

export default function AmbilForm() {
  const router = useRouter();
  const { data } = usePoll('/api/status', 10000);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await fetch('/api/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, phone }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Gagal mengambil nomor.');
      router.push(`/tiket/${json.code}`);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <main className="wrap center">
      <section className="card form-card">
        <h1>Isi data Anda</h1>
        {data ? (
          <p className="muted">
            Saat ini {data.counts.menunggu} orang menunggu.
            {data.counts.menunggu > 0 ? ` Perkiraan tunggu sekitar ${data.estimateMinutes} menit.` : ' Anda akan langsung mendapat giliran berikutnya.'}
          </p>
        ) : null}
        <form onSubmit={submit}>
          <label htmlFor="nama">Nama pasien</label>
          <input id="nama" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama lengkap" required maxLength={80} autoFocus />
          <label htmlFor="hp">Nomor HP (opsional)</label>
          <input id="hp" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="08xxxxxxxxxx" inputMode="tel" maxLength={20} />
          {error ? <p className="alert" role="alert">{error}</p> : null}
          <button className="btn btn-primary block" type="submit" disabled={busy}>
            {busy ? 'Mengambil nomor…' : 'Ambil nomor antrean'}
          </button>
        </form>
        <p className="muted small">Nomor antrean hanya berlaku untuk hari ini. Simpan kode tiket Anda untuk membuka halaman status kembali.</p>
      </section>
    </main>
  );
}
