'use client';
import { useCallback, useEffect, useRef, useState } from 'react';

// Ambil data berkala. Bila gagal, data terakhir tetap ditampilkan dan dicoba lagi pada interval berikutnya (PRD bagian 8).
export default function usePoll(url, ms = 5000) {
  const [state, setState] = useState({ data: null, error: null, httpStatus: null, offline: false });
  const tickRef = useRef(null);

  useEffect(() => {
    let stopped = false;
    let timer;
    async function tick() {
      try {
        const res = await fetch(url, { cache: 'no-store' });
        const json = await res.json().catch(() => ({}));
        if (stopped) return;
        if (res.ok) setState({ data: json, error: null, httpStatus: 200, offline: false });
        else setState((s) => ({ data: res.status === 404 || res.status === 401 ? null : s.data, error: json.error || 'Terjadi kesalahan.', httpStatus: res.status, offline: false }));
      } catch {
        if (!stopped) setState((s) => ({ ...s, offline: true }));
      }
      if (!stopped) timer = setTimeout(tick, ms);
    }
    tickRef.current = async () => { clearTimeout(timer); await tick(); };
    tick();
    return () => { stopped = true; clearTimeout(timer); };
  }, [url, ms]);

  const reload = useCallback(() => tickRef.current?.(), []);
  return { ...state, reload };
}
