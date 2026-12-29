import Link from 'next/link';
import { getSettings } from '@/lib/queue';
import CekKode from '@/components/CekKode';

export const dynamic = 'force-dynamic';

export default async function Beranda() {
  const s = await getSettings();
  return (
    <>
      <header className="topbar">
        <div className="brand"><strong>{s.clinic_name}</strong><span>Sistem antrean pasien</span></div>
        <nav className="actions">
          <Link className="btn btn-soft" href="/papan">Papan antrean</Link>
          <Link className="btn btn-primary" href="/ambil">Ambil nomor</Link>
        </nav>
      </header>
      <section className="hero">
        <h1>Antre tanpa menunggu di ruang tunggu</h1>
        <p>Ambil nomor dari ponsel, lalu pantau nomor yang sedang dipanggil. Datang saat nomor Anda sudah dekat.</p>
      </section>
      <main className="wrap">
        <div className="grid3">
          <article className="card center-text">
            <div className="icon" aria-hidden="true">🎫</div>
            <h2>Ambil nomor</h2>
            <p className="muted">Isi nama Anda, nomor antrean langsung keluar di layar ponsel.</p>
            <Link className="btn btn-primary" href="/ambil">Ambil nomor</Link>
          </article>
          <article className="card center-text">
            <div className="icon" aria-hidden="true">📺</div>
            <h2>Papan antrean</h2>
            <p className="muted">Nomor yang sedang dipanggil. Pasang di layar ruang tunggu.</p>
            <Link className="btn btn-soft" href="/papan">Papan antrean</Link>
          </article>
          <article className="card center-text">
            <div className="icon" aria-hidden="true">🩺</div>
            <h2>Masuk petugas</h2>
            <p className="muted">Panel untuk memanggil pasien dan mengatur antrean.</p>
            <Link className="btn btn-soft" href="/petugas">Masuk petugas</Link>
          </article>
        </div>
        <CekKode />
      </main>
      <footer className="foot">{s.clinic_name} · VINIX7 November Intake 1</footer>
    </>
  );
}
