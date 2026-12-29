import { run, readBody } from '@/lib/http';
import { login, setSessionCookie } from '@/lib/auth';

export const dynamic = 'force-dynamic';

export async function POST(req) {
  return run(async () => {
    const b = await readBody(req);
    const user = await login(b.username, b.password);
    setSessionCookie(user);
    return { ok: true, name: user.name };
  });
}
