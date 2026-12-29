import { linksOf, pageAt, pages, pagesOf } from '../lib/pages.js';

export default ({ AS, test, eq, ok }) => {
  test('Pages: each lesson, project, challenge and example has a page', () => {
    eq(
      ['lesson', 'build', 'challenge', 'example'].map(k => pagesOf(k).length),
      [AS.lessons, AS.projects, AS.challenges, AS.examples].map(l => l.length)
    );
  });
  test('Pages: titles and descriptions are different and short', () => {
    for (const p of pages) {
      ok(p.title.length <= 60 && !p.title.includes('undefined'), `${p.path}: ${p.title}`);
      ok(p.description.length >= 70 && p.description.length <= 155, `${p.path}: ${p.description}`);
    }
    for (const k of ['title', 'description', 'heading']) eq(new Set(pages.map(p => p[k])).size, pages.length, k);
  });
  test('Pages: the text has an introduction, parts, steps and related pages', () => {
    for (const p of pages) {
      ok(p.intro.length && p.parts.length && p.steps.items.length > 1, p.path);
      const { previous, next, related } = linksOf(p);
      ok((previous || next) && related.length === 4 && !related.includes(p), p.path);
      for (const h of p.helps) ok(pageAt(h.path), h.path);
    }
  });
  test('Pages: a project or a challenge does not show its solution', () => {
    for (const p of [...pagesOf('build'), ...pagesOf('challenge')]) {
      ok(!p.sketch, p.path);
      const text = JSON.stringify(p);
      ok(!/[;{]\\n/.test(text) && !text.includes('void loop'), p.path);
    }
    AS.projects.forEach((q, i) => {
      const text = JSON.stringify(pagesOf('build')[i]);
      for (const s of q.steps) if (s.hint) ok(!text.includes(JSON.stringify(s.hint).slice(1, -1)), `${q.id} ${s.id}`);
    });
    AS.challenges.forEach((c, i) => ok(!JSON.stringify(pagesOf('challenge')[i]).includes(c.tip), c.id));
  });
};
