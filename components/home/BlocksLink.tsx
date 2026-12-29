'use client';

// Opens lesson 1 with blocks. The person selects the blocks here, so the browser keeps this choice for the next visit.
import Link from 'next/link';
import styles from '@/app/home.module.css';

const keep = () => {
  try {
    localStorage.setItem('as.view', '"blocks"');
  } catch {
    // The link opens the blocks also without this choice.
  }
};

export default function BlocksLink({ children = 'Start with blocks' }: { children?: string }) {
  return (
    <Link className={styles.second} href="/lesson/1?view=blocks" onClick={keep}>
      {children}
    </Link>
  );
}
