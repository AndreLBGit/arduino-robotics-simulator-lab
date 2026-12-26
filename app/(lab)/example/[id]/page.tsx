import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { examples } from '@/lib/catalog';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => examples.map(x => ({ id: x.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    x = examples.find(q => q.id === id);
  return x ? { title: x.title, description: x.about } : {};
}
export default async function ExamplePage({ params }: Props) {
  const { id } = await params;
  if (!examples.some(x => x.id === id)) notFound();
  return null;
}
