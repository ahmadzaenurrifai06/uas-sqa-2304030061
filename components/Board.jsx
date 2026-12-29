'use client';
import { useEffect, useRef, useState } from 'react';
import usePoll from './usePoll';
import { pad, tanggal, jamDetik } from '@/lib/format';

export default function Board({ clinicName }) {
  const { data, offline } = usePoll('/api/status', 5000);
  const [now, setNow] = useState(null);
  const [sound, setSound] = useState(false);
  const lastKey = useRef(undefined);

  useEffect(() => {
    setNow(new Date());
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  function speak(text) {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'id-ID';
    u.rate = 0.9;
    window.speechSynthesis.speak(u);
  }

  // Suara dibacakan setiap ada panggilan baru atau panggilan ulang (kunci = id tiket + jumlah panggilan).
  const cur = data?.current;
  const key = cur && cur.status === 'dipanggil' ? `${cur.id}:${cur.callCount}` : null;
  useEffect(() => {
    if (!data) return;
    if (lastKey.current === undefined) { lastKey.current = key; return; } // jangan bacakan kondisi awal
    if (key && key !== lastKey.current && sound) {
      speak(`Nomor antrean ${cur.number}, ${cur.name}. Silakan menuju ruang periksa.`);
    }
    lastKey.current = key;
  }, [key, data, sound]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggleSound() {
    if (!sound) speak('Suara panggilan diaktifkan.'); // harus dari klik: browser melarang audio otomatis
    else if (typeof window !== 'undefined') window.speechSynthesis?.cancel();
    setSound(!sound);
  }

  return (
    <div className="board">
      <header>
        <h1>{data?.clinicName ?? clinicName}</h1>
        <span className="clock">{now ? `${tanggal(now)} · ${jamDetik(now)}` : ''}</span>
      </header>
      <main>
        <section className="now">
          <p className="label">Nomor dipanggil</p>
          <div className="digits">{cur ? pad(cur.number) : '---'}</div>
          {cur ? (
            <>
              <p className="who">{cur.name}</p>
              <p className="pill">{cur.status === 'dilayani' ? 'Sedang diperiksa' : 'Silakan ke ruang periksa'}</p>
            </>
          ) : (
            <p className="who dim">Belum ada panggilan</p>
          )}
        </section>
        <aside className="next">
          <p className="label">Antrean berikutnya</p>
          {data?.next?.length ? (
            data.next.map((n) => (
              <div className="row-next" key={n.number}><b>{pad(n.number)}</b><span>{n.name}</span></div>
            ))
          ) : (
            <p className="dim">Tidak ada yang menunggu</p>
          )}
        </aside>
      </main>
      <footer>
        <span>
          {data ? <>Menunggu <b>{data.counts.menunggu}</b> · Selesai <b>{data.counts.selesai}</b> · Total hari ini <b>{data.counts.total}</b></> : 'Memuat…'}
          {offline ? ' · koneksi terputus, mencoba lagi…' : ''}
        </span>
        <button className="btn btn-primary" onClick={toggleSound}>{sound ? 'Matikan suara' : 'Aktifkan suara'}</button>
      </footer>
    </div>
  );
}
