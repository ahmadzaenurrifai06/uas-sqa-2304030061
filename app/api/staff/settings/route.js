import { run, readBody } from '@/lib/http';
import { requireSession } from '@/lib/auth';
import { updateSettings } from '@/lib/queue';

export const dynamic = 'force-dynamic';

export async function PUT(req) {
  return run(async () => {
    requireSession();
    return updateSettings(await readBody(req));
  });
}
