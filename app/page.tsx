import Image from 'next/image';
import Link from 'next/link';
import type { Metadata } from 'next';
import { Best, LessonRows, StartButton, type Saved } from '@/components/Progress';
import { challenges, examples, lessons, LEVELS } from '@/lib/catalog';
import { list } from '@/lib/server/store';
import Questions from '@/components/Questions';
import { OG, REPO } from '@/lib/site';
import light from '@/docs/media/workbench-light.png';
import dark from '@/docs/media/workbench-dark.png';
import styles from './home.module.css';

export const metadata: Metadata = { alternates: { canonical: '/' }, openGraph: { ...OG, url: '/' } };
export const dynamic = 'force-dynamic'; // The progress comes from the data folder.

export default async function Home() {
  const saved = ((await list()).progress?.v ?? {}) as Saved;
  return (
    <div className={styles.page}>
      <header className={styles.top}>
        <span className={styles.brand}>
          <svg viewBox="0 0 32 32" width="26" height="26" aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="#0b7a83" />
            <path d="M12 20v-7a4 4 0 0 1 8 0v7z" fill="#f2b705" />
            <path d="M13.500 20v5M18.500 20v5" stroke="#fff" strokeWidth="2" />
          </svg>
          Arduino Uno simulator
        </span>
        <nav aria-label="Page">
          <a href="#lessons">Lessons</a>
          <a href="#challenges">Challenges</a>
          <a className={styles.wide} href="#examples">
            Examples
          </a>
          <a href={REPO}>GitHub</a>
        </nav>
      </header>
      <main>
        <section className={styles.hero}>
          <h1>Learn Arduino and robotics without a board</h1>
          <p>
            A free online Arduino simulator for students. Connect parts, write the sketch and run it. When it works,
            build the same circuit with a real Uno.
          </p>
          <div className={styles.actions}>
            <StartButton lessons={lessons} saved={saved} />
            <Link className={styles.second} href="/project/new">
              Build freely
            </Link>
          </div>
          <picture className={styles.shot}>
            <Image
              className={styles.light}
              src={light}
              alt="The workbench with lesson steps, a breadboard circuit on an Arduino Uno, the sketch and the plotter"
              priority
              sizes="(max-width: 1180px) 100vw, 1120px"
            />
            <Image className={styles.dark} src={dark} alt="" priority sizes="(max-width: 1180px) 100vw, 1120px" />
          </picture>
        </section>
        <section id="lessons" className={styles.block}>
          <h2>{lessons.length} lessons, from one LED to a robot</h2>
          {Object.entries(LEVELS).map(([lv, name]) => (
            <div className={styles.level} key={lv}>
              <h3>{name}</h3>
              <LessonRows saved={saved} lessons={lessons.filter(l => l.level === +lv)} />
            </div>
          ))}
        </section>
        <section id="challenges" className={styles.block}>
          <h2>Robot challenges</h2>
          <p className={styles.lead}>
            Write the code, drive to the goal and win three stars. Then send a link to a friend.
          </p>
          <ul className={styles.challenges}>
            {challenges.map(c => (
              <li key={c.id}>
                <Link href={`/challenge/${c.slug}`}>
                  <svg viewBox="-2 -2 204 154" aria-hidden="true" dangerouslySetInnerHTML={{ __html: c.picture }} />
                  <strong>{c.title}</strong>
                  <span>{c.about}</span>
                  <Best id={c.id} unit={c.unit} saved={saved} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <section id="examples" className={styles.block}>
          <h2>Complete projects to open and change</h2>
          <ul className={styles.examples}>
            {examples.map(x => (
              <li key={x.id}>
                <Link href={`/example/${x.id}`}>
                  <strong>{x.title}</strong>
                  <span>{x.about}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
        <Questions />
      </main>
      <footer className={styles.foot}>
        <p>Free and open source. Your projects stay in your browser or on your computer.</p>
      </footer>
    </div>
  );
}
