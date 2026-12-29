import type { Metadata } from 'next';
import home from '@/app/home.module.css';
import Frame from '@/components/class/Frame';
import Review from '@/components/class/Review';
import styles from '@/components/class/class.module.css';
import { challenges } from '@/lib/catalog';

export const metadata: Metadata = {
  title: 'Check the work of your class',
  description: 'Open the files of your class, run the checks and give marks.',
  robots: { index: false },
  alternates: {}
};
const units = Object.fromEntries(challenges.map(({ id, unit }) => [id, unit]));

export default function ReviewPage() {
  return (
    <Frame here="/class/review">
      <header className={styles.head}>
        <h1>Check the work of your class</h1>
        <p className={home.lead}>
          Select all files that your students sent. This page runs the checks again on your computer.
        </p>
      </header>
      <Review units={units} />
    </Frame>
  );
}
