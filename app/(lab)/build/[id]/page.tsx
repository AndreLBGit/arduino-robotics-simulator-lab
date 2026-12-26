import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { builds } from '@/lib/catalog';
import { card } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => builds.map(c => ({ id: c.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    c = builds.find(q => q.slug === id);
  return c
    ? card({
        path: `/build/${c.slug}`,
        file: `build-${c.slug}`,
        title: `Arduino project: ${c.title}`,
        description: `${c.make} Build it in ${c.stages.length} stages, with Arduino code, in your browser.`,
        alt: `Arduino project: ${c.title}. The finished circuit.`
      })
    : {};
}
export default async function BuildPage({ params }: Props) {
  const { id } = await params;
  if (!builds.some(c => c.slug === id)) notFound();
  return null;
}
