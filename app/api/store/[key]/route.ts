import { fail, guard, readJson } from '@/lib/server/guard';
import { cleanValue, goodKey, MAX_BYTES, remove, save } from '@/lib/server/store';

type Ctx = { params: Promise<{ key: string }> };

// PUT { t, v } saves one value. t is the time of the change.
export async function PUT(req: Request, { params }: Ctx) {
  const no = guard(req, true);
  if (no) return no;
  const { key } = await params;
  if (!goodKey(key)) return fail(404, 'This key does not exist.');
  const body = (await readJson(req, MAX_BYTES)) as { t?: unknown; v?: unknown } | undefined,
    v = body ? cleanValue(key, body.v) : undefined;
  if (!body || typeof body.t !== 'number' || !Number.isFinite(body.t) || v === undefined)
    return fail(400, 'The value is not good for this key.');
  await save(key, { t: body.t, v });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, { params }: Ctx) {
  const no = guard(req);
  if (no) return no;
  const { key } = await params;
  if (!goodKey(key)) return fail(404, 'This key does not exist.');
  await remove(key);
  return Response.json({ ok: true });
}
