import type { Metadata } from 'next';
import home from '@/app/home.module.css';
import Frame from '@/components/class/Frame';
import Review from '@/components/class/Review';
import styles from '@/components/class/class.module.css';
import { builds, challenges, examples, lessons } from '@/lib/catalog';
import type { Starts } from '@/lib/class/works.js';

export const metadata: Metadata = {
  title: 'Check the work of your class',
  description: 'Open the files of your class, run the checks and give marks.',
  robots: { index: false },
  alternates: {}
};
const starts: Starts = Object.fromEntries([
  ...lessons.map(l => [l.id, { name: `Lesson ${l.n}: ${l.title}` }]),
  ...builds.map(b => [b.id, { name: `Project: ${b.title}` }]),
  ...challenges.map(c => [c.id, { name: `Robot challenge: ${c.title}`, unit: c.unit }]),
  ...examples.map(x => [x.id, { name: `Example: ${x.title}` }])
]);

export default function ReviewPage() {
  return (
    <Frame here="/class/review">
      <header className={styles.head}>
        <h1>Check the work of your class</h1>
        <p className={home.lead}>
          Select all files that your students sent. This page runs the checks again on your computer.
        </p>
      </header>
      <Review starts={starts} />
    </Frame>
  );
}
