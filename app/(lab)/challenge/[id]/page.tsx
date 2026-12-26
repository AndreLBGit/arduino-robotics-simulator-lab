import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { challenges } from '@/lib/catalog';
import { card } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => challenges.map(c => ({ id: c.slug }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    c = challenges.find(q => q.slug === id);
  return c
    ? card({
        path: `/challenge/${c.slug}`,
        file: `challenge-${c.slug}`,
        title: `Robot challenge: ${c.title}`,
        description: `${c.about} ${c.goal}. You write the Arduino code in your browser.`,
        alt: `Robot challenge: ${c.title}. A robot area from above.`
      })
    : {};
}
export default async function ChallengePage({ params }: Props) {
  const { id } = await params;
  if (!challenges.some(c => c.slug === id)) notFound();
  return null;
}
