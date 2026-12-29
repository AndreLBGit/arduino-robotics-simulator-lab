// The content of each public page. The texts come from the lessons, projects, challenges and examples.
import AS from './engine/index.js';
import { titleOf } from './titles.js';

/**
 * @typedef {{ path: string, name: string }} Target
 * @typedef {{
 *   kind: string, id: string, path: string, name: string, label: string, heading: string, group: Target,
 *   title: string, description: string, alt: string, facts: string, intro: string[],
 *   lists: { title: string, items: string[] }[],
 *   steps: { title: string, items: { title: string, text?: string }[] },
 *   parts: { kind: string, name: string, count: number }[],
 *   words: { word: string, say: string }[],
 *   helps: Target[], teaches?: string[], minutes?: number, sketch?: string
 * }} Page
 */

const DESCRIPTION = 155;
const steps = item => item.steps.map(s => ({ title: s.title, text: s.see }));
const lessonLink = id => {
  const n = AS.lessons.findIndex(l => l.id === id);
  return { path: `/lesson/${n + 1}`, name: AS.lessons[n].title };
};
const list = (title, items) => ({ title, items });
const hours = n => `about ${n} ${n === 1 ? 'hour' : 'hours'}`;

const KINDS = {
  lesson: {
    items: AS.lessons,
    group: 'Lessons',
    anchor: 'lessons',
    label: (l, i) => `Arduino lesson ${i + 1}`,
    id: (l, i) => String(i + 1),
    project: l => (l.solution ?? l.steps.findLast(s => s.sol)?.sol ?? l.start)(),
    page: (l, i) => ({
      facts: `Lesson ${i + 1} of ${AS.lessons.length}. ${l.minutes} minutes. Free.`,
      intro: [l.make, ...l.intro],
      about: [l.make, 'A free Arduino lesson, with blocks or C++ code.', `You learn: ${l.learn.join(', ')}.`],
      lists: [list('What you learn', l.learn), list('Remember', l.wrap)],
      steps: { title: 'Steps', items: steps(l) },
      words: l.words,
      teaches: l.learn,
      minutes: l.minutes,
      alt: `Lesson ${i + 1} of ${AS.lessons.length}: ${l.title}. A circuit on an Arduino Uno.`
    })
  },
  build: {
    items: AS.projects,
    group: 'Projects',
    anchor: 'projects',
    label: () => 'Arduino project',
    id: p => p.id.slice(2),
    project: p => p.steps.at(-1).sol(),
    page: p => ({
      facts: `Level ${p.level}: ${AS.PROJECT_LEVELS[p.level]}. ${p.steps.length} stages, ${hours(p.hours)}. Free.`,
      intro: [p.make],
      about: [p.make, `Build it in ${p.steps.length} stages, with Arduino code, in your browser.`],
      lists: [list('What you learn', [p.idea])],
      steps: { title: 'Stages', items: steps(p) },
      words: p.words,
      helps: p.needs.map(lessonLink),
      alt: `Arduino project: ${p.title}. The finished circuit.`
    })
  },
  challenge: {
    items: AS.challenges,
    group: 'Challenges',
    anchor: 'challenges',
    label: () => 'Robot challenge',
    id: c => c.id.slice(2),
    project: c => c.start(),
    page: c => ({
      facts: `Three stars: ${c.stars[1]} ${c.unit === '%' ? '% or more' : 's or less'}. Free.`,
      intro: [c.about, ...c.goal],
      about: [c.about, 'Write the Arduino code and drive the robot in your browser.'],
      lists: [list('Rules', c.rules)],
      helps: AS.lessons.filter(l => l.start().parts.some(p => p.kind === 'robot')).map(l => lessonLink(l.id)),
      steps: { title: 'How to start', items: c.first.split(/(?<=\.) /).map(title => ({ title })) },
      alt: `Robot challenge: ${c.title}. A robot area from above.`
    })
  },
  example: {
    items: AS.examples,
    group: 'Examples',
    anchor: 'examples',
    label: () => 'Arduino example',
    id: x => x.id,
    project: x => x.make(),
    page: (x, i, project) => ({
      facts: 'A complete circuit with its sketch. Free.',
      intro: [x.about],
      about: [x.about, 'Open this Arduino example in your browser, run it and change it.'],
      lists: [],
      steps: {
        title: 'How to use this example',
        items: [
          { title: 'Click Run', text: 'The sketch starts on the virtual Uno.' },
          {
            title: 'Change the sketch',
            text: 'Change one number in the code or in the blocks. Then click Run again and compare.'
          },
          { title: 'Save your copy', text: 'Click Save to get a file or a link.' }
        ]
      },
      sketch: project.code.trimEnd(),
      alt: `Example project: ${x.title}. A circuit on an Arduino Uno.`
    })
  }
};

/** Joins the sentences that fit in a search result. */
const describe = sentences =>
  sentences.reduce((text, s) => (text.length + s.length < DESCRIPTION ? `${text} ${s}`.trim() : text), '');

const make = kind => {
  const k = KINDS[kind];
  return k.items.map((item, i) => {
    const id = k.id(item, i),
      path = `/${kind}/${id}`,
      project = k.project(item),
      { about, words = [], ...rest } = k.page(item, i, project);
    return {
      kind,
      id,
      path,
      name: item.title,
      label: k.label(item, i),
      heading: `${k.label(item, i)}: ${item.title}`,
      group: { name: k.group, path: `/#${k.anchor}` },
      title: titleOf(path, item.title),
      description: describe(about),
      parts: AS.partsOf(project),
      words: words.map(w => AS.words.get(w)).map(w => ({ word: w.word, say: w.say })),
      helps: [],
      ...rest
    };
  });
};
const byKind = Object.fromEntries(Object.keys(KINDS).map(kind => [kind, make(kind)]));
/** @type {Page[]} */
export const pages = Object.values(byKind).flat();
/** @type {(kind: string) => Page[]} */
export const pagesOf = kind => byKind[kind];
export const pageAt = path => pages.find(p => p.path === path);

const uses = new Map();
for (const { kind } of pages.flatMap(p => p.parts)) uses.set(kind, (uses.get(kind) || 0) + 1);
/** A part that few pages use connects two pages more than a part that all pages use. */
const near = (a, b) =>
  a.parts.reduce((n, { kind }) => n + (b.parts.some(p => p.kind === kind) ? 1 / uses.get(kind) : 0), 0);

/** @param {Page} page */
export function linksOf(page) {
  const all = byKind[page.kind],
    i = all.indexOf(page),
    previous = all[i - 1],
    next = all[i + 1],
    shown = [page, previous, next, ...page.helps.map(h => pageAt(h.path))];
  const related = pages
    .filter(p => !shown.includes(p))
    .map(p => ({ p, n: near(page, p) }))
    .sort((a, b) => b.n - a.n)
    .slice(0, 4)
    .map(({ p }) => p);
  return { previous, next, related };
}
