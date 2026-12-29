import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import AboutHere from '@/components/AboutHere';
import { PROJECT_ID } from '@/lib/routes';

export const metadata: Metadata = { title: 'My project', robots: { index: false }, alternates: {} };
export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!PROJECT_ID.test(id)) notFound();
  return <AboutHere path={`/project/${id}`} />;
}
