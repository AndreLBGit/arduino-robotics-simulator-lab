import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { lessons } from '@/lib/catalog';
import { card } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => lessons.map(l => ({ id: String(l.n) }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    l = lessons.find(q => String(q.n) === id);
  return l
    ? card({
        path: `/lesson/${l.n}`,
        file: `lesson-${l.n}`,
        title: `${l.title}: Arduino lesson ${l.n}`,
        description: `Free Arduino lesson in your browser: ${l.title}. You learn: ${l.learn.join(', ')}.`,
        alt: `Lesson ${l.n} of ${lessons.length}: ${l.title}. A circuit on an Arduino Uno.`
      })
    : {};
}
export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  if (!lessons.some(l => String(l.n) === id)) notFound();
  return null;
}
