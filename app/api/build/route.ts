import { build } from '@/lib/server/build';
import { MAX_CODE } from '@/lib/server/cppCheck';
import { fail, guard, readJson } from '@/lib/server/guard';

export const maxDuration = 120;

// POST { code } gives the program for a real Uno as an Intel HEX text.
export async function POST(req: Request) {
  const no = guard(req, true);
  if (no) return no;
  const body = (await readJson(req, MAX_CODE * 2)) as { code?: unknown } | undefined;
  if (!body || typeof body.code !== 'string' || body.code.length > MAX_CODE)
    return fail(400, 'Send { "code": "..." } with the sketch.');
  return Response.json(await build(body.code));
}
