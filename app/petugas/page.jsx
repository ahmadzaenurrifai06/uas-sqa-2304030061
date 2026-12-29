import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import Panel from '@/components/Panel';

export const dynamic = 'force-dynamic';

export default function Petugas() {
  if (!getSession()) redirect('/petugas/login');
  return <Panel />;
}
