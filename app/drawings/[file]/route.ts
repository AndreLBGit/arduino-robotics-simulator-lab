import { parts } from '@/lib/catalog';
import { partFile } from '@/lib/home/draw.js';

export const dynamic = 'force-static';
export const dynamicParams = false;
export const generateStaticParams = () => parts.map(p => ({ file: `${p.kind}.svg` }));

export async function GET(_: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  return new Response(partFile(file.replace('.svg', '')), {
    headers: { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'public, max-age=86400' }
  });
}
