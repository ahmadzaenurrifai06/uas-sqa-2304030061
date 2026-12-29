import { getSettings } from '@/lib/queue';
import TicketCard from '@/components/TicketCard';

export const dynamic = 'force-dynamic';

export default async function Tiket({ params }) {
  const s = await getSettings();
  return <TicketCard code={decodeURIComponent(params.code).toUpperCase()} clinicName={s.clinic_name} />;
}
