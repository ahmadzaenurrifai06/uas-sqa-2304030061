import { run, readBody } from '@/lib/http';
import { requireSession } from '@/lib/auth';
import { takeTicket } from '@/lib/queue';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  return run(async () => {
    const session = requireSession();
    const b = await readBody(req);
    return takeTicket({ name: b.name, phone: b.phone, source: 'operator', actorId: session.uid });
  });
}
