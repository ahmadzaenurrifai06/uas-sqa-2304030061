import Link from 'next/link';
import { getSettings } from '@/lib/queue';
import AmbilForm from '@/components/AmbilForm';

export const dynamic = 'force-dynamic';

export default async function Ambil() {
  const s = await getSettings();
  return (
    <>
      <header className="topbar">
        <div className="brand"><strong>{s.clinic_name}</strong><span>Ambil nomor antrean</span></div>
        <nav className="actions"><Link className="btn btn-ghost" href="/">Kembali</Link></nav>
      </header>
      <AmbilForm />
    </>
  );
}
