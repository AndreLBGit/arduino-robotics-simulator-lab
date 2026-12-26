// The server is for one person on one computer. These checks stop other web sites that try to use it.
const LOCAL = ['localhost', '127.0.0.1', '[::1]'];

/** Returns an error response, or null if the request is good. */
export function guard(req: Request, body = false): Response | null {
  const host = req.headers.get('host') ?? '',
    name = host.replace(/:\d+$/, ''),
    extra = (process.env.ALLOWED_HOSTS ?? '')
      .split(',')
      .map(h => h.trim())
      .filter(Boolean);
  if (![...LOCAL, ...extra].includes(name)) return fail(403, 'This host is not allowed. Add it to ALLOWED_HOSTS.');
  const origin = req.headers.get('origin');
  if (origin && URL.canParse(origin) && new URL(origin).host !== host) return fail(403, 'This origin is not allowed.');
  if (origin && !URL.canParse(origin)) return fail(403, 'This origin is not allowed.');
  if (body && !/^application\/json\b/i.test(req.headers.get('content-type') ?? '')) return fail(415, 'Send JSON.');
  return null;
}

export const fail = (status: number, error: string) => Response.json({ error }, { status });

/** Reads a JSON body with a size limit. Returns undefined if the body is not good. */
export async function readJson(req: Request, limit: number): Promise<unknown> {
  if (Number(req.headers.get('content-length') ?? 0) > limit || !req.body) return undefined;
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const p of req.body as unknown as AsyncIterable<Uint8Array>) {
    size += p.length;
    if (size > limit) return undefined;
    parts.push(p);
  }
  try {
    return JSON.parse(Buffer.concat(parts).toString('utf8'));
  } catch {
    return undefined;
  }
}
