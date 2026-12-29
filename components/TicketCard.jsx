'use client';
import Link from 'next/link';
import { useState } from 'react';
import usePoll from './usePoll';
import { pad, jam, tanggal } from '@/lib/format';

function describe(t, data) {
  switch (t.status) {
    case 'menunggu':
      return {
        badge: 'Menunggu dipanggil',
        tone: 'grey',
        message: t.ahead === 0 ? 'Anda pasien berikutnya. Mohon bersiap.' : `Masih ada ${t.ahead} antrean di depan Anda.`,
      };
    case 'dipanggil':
      return { badge: 'Nomor Anda sedang dipanggil', tone: 'amber', message: `Silakan menuju ruang periksa sekarang. Panggilan ke-${t.callCount}.` };
    case 'dilayani':
      return { badge: 'Sedang diperiksa', tone: 'amber', message: 'Anda sedang berada di ruang periksa.' };
    case 'selesai':
      return { badge: 'Selesai', tone: 'green', message: 'Pemeriksaan selesai. Terima kasih sudah berkunjung.' };
    case 'dilewati':
      return { badge: 'Dilewati', tone: 'red', message: 'Nomor Anda dilewati karena tidak hadir saat dipanggil. Silakan hubungi petugas pendaftaran.' };
    default:
      return { badge: 'Dibatalkan', tone: 'red', message: 'Antrean ini sudah dibatalkan.' };
  }
}

export default function TicketCard({ code, clinicName }) {
  const { data, error, httpStatus, offline, reload } = usePoll(`/api/status?code=${encodeURIComponent(code)}`, 5000);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const t = data?.ticket;

  async function cancel() {
    if (!window.confirm('Batalkan antrean ini? Nomor yang dibatalkan tidak bisa dipakai lagi.')) return;
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch(`/api/tickets/${encodeURIComponent(code)}/cancel`, { method: 'POST' });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error);
      await reload();
    } catch (e) {
      setMsg(e.message || 'Gagal membatalkan.');
    }
    setBusy(false);
  }

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <strong>{clinicName}</strong>
          <span>{tanggal()}</span>
        </div>
        <nav className="actions"><Link className="btn btn-ghost" href="/">Beranda</Link></nav>
      </header>
      <main className="wrap phone">
        {httpStatus === 404 && !t ? (
          <section className="card center-text">
            <h1>Tiket tidak ditemukan</h1>
            <p className="muted">{error}</p>
            <Link className="btn btn-primary" href="/">Kembali ke beranda</Link>
          </section>
        ) : !t ? (
          <section className="card center-text"><p className="muted">Memuat…</p></section>
        ) : (
          (() => {
            const d = describe(t, data);
            const active = t.status === 'dipanggil' || t.status === 'dilayani';
            return (
              <section className="card ticket">
                <span className={`badge badge-${d.tone}`}>{d.badge}</span>
                <div className="bignum">{pad(t.number)}</div>
                <p className="muted center-text">Nomor antrean Anda</p>
                <hr className="dash" />
                <div className="stats">
                  <div><span>Sedang dipanggil</span><b>{data.current ? pad(data.current.number) : '–'}</b></div>
                  <div><span>Antrean di depan</span><b>{t.ahead ?? '–'}</b></div>
                  <div><span>Perkiraan</span><b>{t.estimateMinutes == null ? '–' : t.estimateMinutes === 0 ? `<${data.avgMinutes}′` : `${t.estimateMinutes}′`}</b></div>
                </div>
                <p className={`notice ${active ? 'notice-strong' : ''}`}>{d.message}</p>
                {!t.isToday ? <p className="notice">Tiket ini bukan untuk hari ini.</p> : null}
                <hr className="dash" />
                <dl className="meta">
                  <dt>Nama</dt><dd>{t.name}</dd>
                  <dt>Kode tiket</dt><dd className="code">{t.code}</dd>
                </dl>
                <p className="muted small center-text">Diambil pukul {jam(t.createdAt)}. Simpan atau tandai halaman ini.</p>
                {t.status === 'menunggu' && t.isToday ? (
                  <div className="center-text"><button className="btn btn-danger" onClick={cancel} disabled={busy}>Batalkan antrean saya</button></div>
                ) : null}
                {msg ? <p className="alert" role="alert">{msg}</p> : null}
              </section>
            );
          })()
        )}
        <p className="muted small center-text">
          {httpStatus === 404 && !t ? null : (offline ? 'Koneksi terputus, mencoba lagi… ' : 'Halaman ini memperbarui diri setiap 5 detik. ')}
          <Link href="/papan">Lihat papan antrean</Link>
        </p>
      </main>
    </>
  );
}
