import type { Metadata } from 'next';
import Link from 'next/link';
import home from '@/app/home.module.css';
import Frame from '@/components/class/Frame';
import TaskForm, { type Starts } from '@/components/class/TaskForm';
import styles from '@/components/class/class.module.css';
import JsonLd from '@/components/JsonLd';
import { BUILD_LEVELS, builds, challenges, examples, lessons, LEVELS } from '@/lib/catalog';
import AS from '@/lib/engine/index.js';
import { card, SITE } from '@/lib/site';

const TITLE = 'Arduino class mode: give tasks and check the work',
  PATH = '/class';
export const metadata: Metadata = {
  ...card({
    path: PATH,
    file: 'class',
    title: TITLE,
    description:
      'Give your class an Arduino task with one link. Students work in the browser and send you a file. Check all files on one page. Free, no accounts.',
    alt: 'Class mode of the Arduino simulator. One link for the class, one page for all the work.'
  }),
  title: { absolute: TITLE }
};

const byLevel = <T extends { level: number }>(
  items: T[],
  levels: Record<number, string>,
  option: (item: T) => { id: string; title: string; name: string }
) =>
  Object.entries(levels).map(([level, name]) => ({ name, items: items.filter(i => i.level === +level).map(option) }));
const option = ({ id, title }: { id: string; title: string }) => ({ id, title, name: title });
const starts: Starts = {
  lesson: byLevel(lessons, LEVELS, l => ({ id: l.id, title: l.title, name: `${l.n}. ${l.title}` })),
  build: byLevel(builds, BUILD_LEVELS, option),
  challenge: [{ name: 'Robot challenges', items: challenges.map(option) }],
  example: [{ name: 'Examples', items: examples.map(option) }]
};

const STEPS = [
  ['Make a task', 'Select a lesson, a project, a challenge, an example or your own circuit. Add your instructions.'],
  ['Send the link', 'Put the link where your class can see it. A student opens it and writes a first name.'],
  ['Get the files', 'The student clicks Hand in and gets one file. The student sends you this file in your usual way.'],
  ['Check the work', 'Put all files on one page. The page runs the checks again and shows the result of each student.']
];
const QUESTIONS = [
  [
    'Do my students need an account?',
    'No. They need a browser and your link. Ask them for a first name or a nickname only.'
  ],
  [
    'Can my students use blocks?',
    'Yes. A student clicks Blocks above the sketch. The file has the same C++ sketch, so you check it in the same way.'
  ],
  [
    'Where is the work of my students?',
    'It is in the browser of the student, in the file, and in your browser. No server of this website gets it.'
  ],
  [
    'Can I trust the result?',
    'The page does not use the result in the file. It runs the circuit and the sketch again on your computer. The checks can miss an error. If a result is important, open the work.'
  ],
  [
    'What does "Look at it" mean?',
    'Some work has no automatic check, for example your own circuit. Open the work and decide.'
  ]
];
const crumbs = {
  '@type': 'BreadcrumbList',
  itemListElement: [
    { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE}/` },
    { '@type': 'ListItem', position: 2, name: 'Class mode', item: SITE + PATH }
  ]
};

export default function ClassPage() {
  return (
    <Frame here="/class">
      <header className={styles.head}>
        <nav aria-label="Breadcrumb">
          <Link href="/">Home</Link> / <span aria-current="page">Class mode</span>
        </nav>
        <h1>Give your class an Arduino task</h1>
        <p className={home.lead}>
          Make one link for all students. They build and write code in the browser, and you check all the work on one
          page. It is free, and nobody needs an account.
        </p>
      </header>
      <div className={styles.split}>
        <TaskForm starts={starts} limits={AS.classTask.LIMITS} />
        <section>
          <h2>How class mode works</h2>
          <ol className={styles.steps}>
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
          <Link className={home.second} href="/class/review">
            Check the work of your class
          </Link>
        </section>
      </div>
      <section className={styles.text}>
        <h2>Questions of teachers</h2>
        <dl className={styles.questions}>
          {QUESTIONS.map(([question, answer]) => (
            <div key={question}>
              <dt>{question}</dt>
              <dd>{answer}</dd>
            </div>
          ))}
        </dl>
        <p>
          New here? Look at the <Link href="/#lessons">{lessons.length} lessons</Link>, the{' '}
          <Link href="/#projects">{builds.length} projects</Link> and the{' '}
          <Link href="/#challenges">robot challenges</Link>.
        </p>
      </section>
      <JsonLd data={[crumbs]} />
    </Frame>
  );
}
