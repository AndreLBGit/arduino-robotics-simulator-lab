// The head and the foot of the class pages.
import Link from 'next/link';
import type { ReactNode } from 'react';
import home from '@/app/home.module.css';
import Brand from '@/components/Brand';
import { REPO } from '@/lib/site';
import styles from './class.module.css';

type Props = { here: '/class' | '/class/review'; children: ReactNode };
const PAGES = [
  { path: '/class', name: 'Make a task' },
  { path: '/class/review', name: 'Check the work' }
];

export default function Frame({ here, children }: Props) {
  return (
    <div className={`${home.page} ${styles.page}`}>
      <header className={home.top}>
        <div className={home.in}>
          <Link className={home.brand} href="/">
            <Brand />
          </Link>
          <nav className={styles.nav} aria-label="Class mode">
            {PAGES.map(({ path, name }) => (
              <Link key={path} href={path} aria-current={path === here ? 'page' : undefined}>
                {name}
              </Link>
            ))}
          </nav>
        </div>
      </header>
      <main className={`${home.in} ${styles.main}`}>{children}</main>
      <footer className={home.foot}>
        <div className={home.in}>
          <p>
            The names, the marks and the work of your students stay in your browser. This website does not get them.
          </p>
          <nav aria-label="Project">
            <Link href="/">Home page</Link>
            <a href={`${REPO}/issues/new/choose`}>Report an error</a>
          </nav>
        </div>
      </footer>
    </div>
  );
}
