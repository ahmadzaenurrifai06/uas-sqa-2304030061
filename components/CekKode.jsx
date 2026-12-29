'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function CekKode() {
  const router = useRouter();
  const [kode, setKode] = useState('');
  function submit(e) {
    e.preventDefault();
    const k = kode.trim().toUpperCase();
    if (k) router.push(`/tiket/${encodeURIComponent(k)}`);
  }
  return (
    <section className="card narrow">
      <h2>Sudah punya nomor?</h2>
      <p className="muted">Masukkan kode tiket yang tertera di kartu antrean Anda.</p>
      <form onSubmit={submit}>
        <label htmlFor="kode">Kode tiket</label>
        <div className="row">
          <input id="kode" value={kode} onChange={(e) => setKode(e.target.value)} placeholder="mis. H7KQ4D" maxLength={12} autoComplete="off" />
          <button className="btn btn-primary" type="submit">Cek status</button>
        </div>
      </form>
    </section>
  );
}
