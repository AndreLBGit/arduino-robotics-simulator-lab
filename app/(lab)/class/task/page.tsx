import type { Metadata } from 'next';
import AboutHere from '@/components/AboutHere';
import { CLASS_TASK } from '@/lib/routes';

export const metadata: Metadata = { title: 'Class task', robots: { index: false }, alternates: {} };
export default function ClassTaskPage() {
  return <AboutHere path={CLASS_TASK} />;
}
