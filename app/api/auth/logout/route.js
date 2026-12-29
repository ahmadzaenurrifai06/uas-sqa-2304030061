import { run } from '@/lib/http';
import { clearSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST() {
  return run(async () => {
    clearSessionCookie();
    return { ok: true };
  });
}
