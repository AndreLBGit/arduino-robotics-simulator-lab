import { check, MAX_CODE } from '@/lib/server/cppCheck';
import { fail, guard, readJson } from '@/lib/server/guard';

// POST { code } gives the messages of a real C++ compiler.
export async function POST(req: Request) {
  const no = guard(req, true);
  if (no) return no;
  const body = (await readJson(req, MAX_CODE * 2)) as { code?: unknown } | undefined;
  if (!body || typeof body.code !== 'string' || body.code.length > MAX_CODE)
    return fail(400, 'Send { "code": "..." } with the sketch.');
  return Response.json(await check(body.code));
}
