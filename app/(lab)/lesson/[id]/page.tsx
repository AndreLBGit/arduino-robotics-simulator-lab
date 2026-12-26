import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { lessons } from '@/lib/catalog';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => lessons.map(l => ({ id: String(l.n) }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    l = lessons.find(q => String(q.n) === id);
  return l ? { title: `${l.n}. ${l.title}`, description: `Learn: ${l.learn.join(', ')}.` } : {};
}
export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  if (!lessons.some(l => String(l.n) === id)) notFound();
  return null;
}
