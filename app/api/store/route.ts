import { guard } from '@/lib/server/guard';
import { list } from '@/lib/server/store';

// GET gives all saved projects and the progress.
export async function GET(req: Request) {
  return guard(req) ?? Response.json({ items: await list() }, { headers: { 'Cache-Control': 'no-store' } });
}
