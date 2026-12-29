import { getSettings } from '@/lib/queue';
import Board from '@/components/Board';

export const dynamic = 'force-dynamic';

export default async function Papan() {
  const s = await getSettings();
  return <Board clinicName={s.clinic_name} />;
}
