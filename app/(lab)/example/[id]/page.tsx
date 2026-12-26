import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { examples } from '@/lib/catalog';
import { card } from '@/lib/site';

type Props = { params: Promise<{ id: string }> };
export const dynamicParams = false;
export const generateStaticParams = () => examples.map(x => ({ id: x.id }));

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params,
    x = examples.find(q => q.id === id);
  return x
    ? card({
        path: `/example/${x.id}`,
        file: `example-${x.id}`,
        title: `${x.title}: Arduino project`,
        description: `${x.about} Open this Arduino project in your browser, run it and change it.`,
        alt: `Example project: ${x.title}. A circuit on an Arduino Uno.`
      })
    : {};
}
export default async function ExamplePage({ params }: Props) {
  const { id } = await params;
  if (!examples.some(x => x.id === id)) notFound();
  return null;
}
