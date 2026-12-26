import { compiler } from '@/lib/server/cppCheck';
import { guard } from '@/lib/server/guard';

export async function GET(req: Request) {
  return guard(req) ?? Response.json({ ok: true, compiler: await compiler() });
}
