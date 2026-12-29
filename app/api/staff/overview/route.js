import { run } from '@/lib/http';
import { requireSession } from '@/lib/auth';
import { getStaffOverview } from '@/lib/queue';

export const dynamic = 'force-dynamic';

export async function GET() {
  return run(async () => {
    const s = requireSession();
    return { ...(await getStaffOverview()), me: { name: s.name, role: s.role } };
  });
}
