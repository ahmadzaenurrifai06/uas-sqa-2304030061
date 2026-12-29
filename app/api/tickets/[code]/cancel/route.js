import { run } from '@/lib/http';
import { cancelTicket } from '@/lib/queue';

export const dynamic = 'force-dynamic';

export async function POST(_req, { params }) {
  return run(() => cancelTicket(params.code));
}
