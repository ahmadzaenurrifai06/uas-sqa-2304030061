import { run, readBody } from '@/lib/http';
import { AppError } from '@/lib/errors';
import { requireSession } from '@/lib/auth';
import { callNext, recall, startServing, finish, skip } from '@/lib/queue';

export const dynamic = 'force-dynamic';

const ACTIONS = { next: callNext, recall, serve: startServing, finish, skip };

export async function POST(req) {
  return run(async () => {
    const session = requireSession();
    const { action } = await readBody(req);
    const fn = ACTIONS[action];
    if (!fn) throw new AppError('Aksi tidak dikenal.', 400);
    return fn(session.uid);
  });
}
