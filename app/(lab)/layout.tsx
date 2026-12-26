import type { ReactNode } from 'react';
import Workbench from '@/components/Workbench';

// All lessons, examples and projects share one workbench. A change of the address does not load it again.
export default function LabLayout({ children }: { children: ReactNode }) {
  return <Workbench>{children}</Workbench>;
}
