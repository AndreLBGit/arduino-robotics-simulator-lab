'use client';

import { usePathname } from 'next/navigation';
import { lazy, Suspense, type ReactNode } from 'react';

const About = lazy(() => import('@/components/About'));

/** The workbench can open a different lesson without a page load. Then the text must change too. */
export default function AboutHere({ path, children }: { path: string; children?: ReactNode }) {
  const now = usePathname();
  return now === path ? (
    children
  ) : (
    <Suspense>
      <About path={now} />
    </Suspense>
  );
}
