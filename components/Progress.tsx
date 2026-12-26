'use client';

// The parts of the home page that depend on the progress of the learner.
import Link from 'next/link';
import { useSyncExternalStore } from 'react';
import type { Lesson } from '@/lib/catalog';
import styles from '@/app/home.module.css';

export type Saved = Record<string, { done?: string[]; best?: number; stars?: number }>;

const KEY = 'as.progress';
const listen = (fn: () => void) => {
  window.addEventListener('storage', fn);
  return () => window.removeEventListener('storage', fn);
};
const read = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

/** The browser has the newest progress. The server has the progress of an earlier browser. */
function useProgress(saved: Saved): Saved {
  const text = useSyncExternalStore(listen, read, () => null);
  if (!text) return saved;
  try {
    const v = JSON.parse(text);
    return v && typeof v === 'object' ? { ...saved, ...v } : saved;
  } catch {
    return saved;
  }
}
const isDone = (l: Lesson, p: Saved) => l.steps.every(s => p[l.id]?.done?.includes(s));

type StartProps = { lessons: Lesson[]; saved: Saved; look?: 'primary' | 'small' | 'onYellow' };
export function StartButton({ lessons, saved, look = 'primary' }: StartProps) {
  const p = useProgress(saved),
    next = lessons.find(l => !isDone(l, p)) ?? lessons[0],
    fresh = !lessons.some(l => p[l.id]?.done?.length);
  return (
    <Link className={styles[look]} href={`/lesson/${next.n}`} data-main-action={look === 'small' ? undefined : ''}>
      {fresh ? 'Start lesson 1' : look === 'small' ? `Continue lesson ${next.n}` : `Continue: ${next.n}. ${next.title}`}
    </Link>
  );
}

/** The best result of a robot challenge. */
export function Best({ id, unit, saved }: { id: string; unit: string; saved: Saved }) {
  const p = useProgress(saved)[id];
  if (!p?.best || !p.stars) return null;
  return (
    <span className={styles.best}>
      Your best: {unit === '%' ? `${Math.floor(p.best)} %` : `${p.best.toFixed(1)} s`}, {p.stars} of 3 stars
    </span>
  );
}

export function LessonRows({ lessons, saved }: { lessons: Lesson[]; saved: Saved }) {
  const p = useProgress(saved);
  return (
    <ol className={styles.rows}>
      {lessons.map(l => {
        const done = isDone(l, p);
        return (
          <li key={l.id}>
            <Link href={`/lesson/${l.n}`}>
              <span className={done ? styles.done : styles.num}>
                {done ? (
                  <svg viewBox="0 0 20 20" width="16" height="16" aria-label="Complete">
                    <path
                      d="m4.500 10.500 3.500 3.500 7.500-8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                ) : (
                  l.n
                )}
              </span>
              <span className={styles.title}>{l.title}</span>
              <span className={styles.learn}>{l.learn.join(', ')}</span>
              <span className={styles.min}>{l.minutes} min</span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
