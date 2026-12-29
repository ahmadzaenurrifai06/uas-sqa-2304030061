'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import usePoll from './usePoll';
import { pad, jam, tanggal } from '@/lib/format';

const STATUS = {
  menunggu: ['Menunggu', 'grey'],
  dipanggil: ['Dipanggil', 'amber'],
  dilayani: ['Diperiksa', 'amber'],
  selesai: ['Selesai', 'green'],
  dilewati: ['Tidak hadir', 'red'],
  batal: ['Batal', 'grey'],
};

async function post(url, body, method = 'POST') {
  const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw Object.assign(new Error(json.error || 'Terjadi kesalahan.'), { status: res.status });
  return json;
}

export default function Panel() {
  const router = useRouter();
  const { data, error, httpStatus, offline, reload } = usePoll('/api/staff/overview', 5000);
  const [notice, setNotice] = useState(null); // { text, bad }
  const [busy, setBusy] = useState(false);
  const [wName, setWName] = useState('');
  const [wPhone, setWPhone] = useState('');
  const [form, setForm] = useState(null);

  useEffect(() => {
    if (httpStatus === 401) { router.push('/petugas/login'); router.refresh(); }
  }, [httpStatus, router]);

  useEffect(() => {
    if (data && !form) {
      setForm({
        clinic_name: data.settings.clinic_name,
        avg_service_minutes: String(data.settings.avg_service_minutes),
        daily_quota: data.settings.daily_quota == null ? '' : String(data.settings.daily_quota),
      });
    }
  }, [data, form]);

  async function guard(fn, okText) {
    setBusy(true);
    setNotice(null);
    try {
      const r = await fn();
      if (okText) setNotice({ text: typeof okText === 'function' ? okText(r) : okText });
    } catch (e) {
      if (e.status === 401) { router.push('/petugas/login'); router.refresh(); return; }
      setNotice({ text: e.message, bad: true });
    }
    await reload();
    setBusy(false);
  }

  const act = (action) => () => guard(() => post('/api/staff/action', { action }), (r) => `Nomor ${pad(r.number)} diperbarui.`);

  async function logout() {
    await post('/api/auth/logout').catch(() => {});
    router.push('/petugas/login');
    router.refresh();
  }

  if (!data) {
    return <main className="wrap"><p className="muted">{error && httpStatus !== 401 ? error : 'Memuat panel…'}</p></main>;
  }

  const { settings, counts, list, active } = data;
  const dipanggil = active?.status === 'dipanggil';

  return (
    <>
      <header className="topbar">
        <div className="brand">
          <strong>{settings.clinic_name}</strong>
          <span>Panel petugas · {tanggal()}</span>
        </div>
        <nav className="actions">
          <span className="muted small">{data.me.name}</span>
          <Link className="btn btn-soft" href="/papan" target="_blank">Papan antrean</Link>
          <button className="btn btn-ghost" onClick={logout}>Keluar</button>
        </nav>
      </header>

      <main className="wrap wide">
        {notice ? <p className={notice.bad ? 'alert' : 'ok-note'} role="status">{notice.text}</p> : null}
        {offline ? <p className="alert">Koneksi terputus, mencoba lagi…</p> : null}

        <div className="panel-grid">
          <section className="hero-card">
            <p className="label">Sedang dipanggil</p>
            {active ? (
              <>
                <div className="digits-sm">{pad(active.number)}</div>
                <p className="who">{active.patient_name}</p>
                <p className="small">
                  {dipanggil ? 'Dipanggil' : 'Sedang diperiksa'} {jam(active.called_at)} · panggilan ke-{active.call_count}
                </p>
                <div className="chips">
                  <button className="chip" disabled={busy || !dipanggil} onClick={act('recall')}>Panggil ulang</button>
                  <button className="chip" disabled={busy || !dipanggil} onClick={act('serve')}>Mulai diperiksa</button>
                  <button className="chip" disabled={busy} onClick={act('finish')}>Selesai</button>
                  <button className="chip chip-warn" disabled={busy} onClick={act('skip')}>Tidak hadir</button>
                </div>
              </>
            ) : (
              <><div className="digits-sm">---</div><p className="who">Belum ada pasien aktif</p></>
            )}
          </section>

          <section className="card">
            <h2>Antrean</h2>
            <p className="muted">
              {counts.menunggu} pasien menunggu.
              {counts.menunggu > 0 ? ` Perkiraan tunggu terakhir sekitar ${data.estimateMinutes} menit.` : ''}
            </p>
            <button className="btn btn-primary block big" disabled={busy || counts.menunggu === 0} onClick={act('next')}>Panggil berikutnya</button>
            <p className="muted small">
              Memanggil pasien berikutnya otomatis menutup pasien aktif sebagai <b>selesai</b>. Gunakan <b>Tidak hadir</b> bila pasien tidak datang setelah dipanggil dua kali.
            </p>
          </section>
        </div>

        <div className="stat-row">
          <div className="card"><span>Total hari ini</span><b>{counts.total}</b></div>
          <div className="card"><span>Menunggu</span><b>{counts.menunggu}</b></div>
          <div className="card"><span>Selesai</span><b>{counts.selesai}</b></div>
          <div className="card"><span>Tidak hadir</span><b>{counts.dilewati}</b></div>
        </div>

        <div className="panel-grid lower">
          <section className="card">
            <h2>Daftar antrean hari ini</h2>
            <div className="table-wrap">
              <table>
                <thead><tr><th>No</th><th>Nama</th><th>HP</th><th>Status</th><th>Ambil</th><th>Panggil</th><th>Petugas</th></tr></thead>
                <tbody>
                  {list.length === 0 ? (
                    <tr><td colSpan="7" className="muted">Belum ada antrean hari ini.</td></tr>
                  ) : list.map((t) => (
                    <tr key={t.id}>
                      <td><b>{pad(t.number)}</b></td>
                      <td>{t.patient_name}{t.source === 'operator' ? ' (walk-in)' : ''}</td>
                      <td className="muted">{t.phone || '–'}</td>
                      <td><span className={`badge badge-${STATUS[t.status][1]}`}>{STATUS[t.status][0]}</span></td>
                      <td>{jam(t.created_at)}</td>
                      <td>{t.called_at ? `${jam(t.called_at)} (${t.call_count}×)` : '–'}</td>
                      <td className="muted">{t.handler || '–'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <div className="stack">
            <section className="card">
              <h2>Tambah pasien (walk-in)</h2>
              <p className="muted">Untuk pasien yang datang langsung tanpa ponsel.</p>
              <form onSubmit={(e) => {
                e.preventDefault();
                guard(async () => {
                  const r = await post('/api/staff/walkin', { name: wName, phone: wPhone });
                  setWName(''); setWPhone('');
                  return r;
                }, (r) => `Nomor ${pad(r.number)} dibuat. Kode tiket: ${r.code}`);
              }}>
                <label htmlFor="wn">Nama pasien</label>
                <input id="wn" value={wName} onChange={(e) => setWName(e.target.value)} required maxLength={80} />
                <label htmlFor="wp">Nomor HP (opsional)</label>
                <input id="wp" value={wPhone} onChange={(e) => setWPhone(e.target.value)} inputMode="tel" maxLength={20} />
                <button className="btn btn-primary block" type="submit" disabled={busy}>Buatkan nomor</button>
              </form>
            </section>

            <section className="card">
              <h2>Pengaturan</h2>
              {form ? (
                <form onSubmit={(e) => {
                  e.preventDefault();
                  guard(() => post('/api/staff/settings', form, 'PUT'), 'Pengaturan disimpan.');
                }}>
                  <label htmlFor="sn">Nama klinik</label>
                  <input id="sn" value={form.clinic_name} onChange={(e) => setForm({ ...form, clinic_name: e.target.value })} required maxLength={80} />
                  <label htmlFor="sa">Rata-rata waktu periksa (menit)</label>
                  <input id="sa" type="number" min="1" max="120" value={form.avg_service_minutes} onChange={(e) => setForm({ ...form, avg_service_minutes: e.target.value })} required />
                  <label htmlFor="sq">Kuota pasien per hari (kosongkan bila tanpa batas)</label>
                  <input id="sq" type="number" min="1" value={form.daily_quota} onChange={(e) => setForm({ ...form, daily_quota: e.target.value })} />
                  <button className="btn btn-soft block" type="submit" disabled={busy}>Simpan pengaturan</button>
                </form>
              ) : null}
            </section>
          </div>
        </div>
      </main>
    </>
  );
}
