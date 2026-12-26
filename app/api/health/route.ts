import { canBuild } from '@/lib/server/build';
import { compiler } from '@/lib/server/cppCheck';
import { guard } from '@/lib/server/guard';

export async function GET(req: Request) {
  const no = guard(req);
  if (no) return no;
  const [name, board] = await Promise.all([compiler(), canBuild()]);
  return Response.json({ ok: true, compiler: name, board });
}
