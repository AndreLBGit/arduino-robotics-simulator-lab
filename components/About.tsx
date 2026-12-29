// The text of a public page, below the workbench.
import Link from 'next/link';
import type { ReactNode } from 'react';
import JsonLd from '@/components/JsonLd';
import { linksOf, pageAt, type Page } from '@/lib/pages.js';
import { NAME, SITE } from '@/lib/site';
import { aboutStyle } from './aboutStyle';

type Target = { path: string; name: string; label?: string };

const Block = ({ title, children }: { title: string; children: ReactNode }) => (
  <section>
    <h2>{title}</h2>
    {children}
  </section>
);
const Links = ({ to }: { to: Target[] }) => (
  <ul className="about-links">
    {to.map(({ path, name, label }) => (
      <li key={path}>
        <Link href={path} prefetch={false}>
          {label ? `${label}: ${name}` : name}
        </Link>
      </li>
    ))}
  </ul>
);

const crumbs = (page: Page) => [{ name: 'Home', path: '/' }, page.group, { name: page.name, path: page.path }];
const structured = (page: Page) => [
  {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs(page).map(({ name, path }, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name,
      item: SITE + path
    }))
  },
  ...(page.kind === 'lesson'
    ? [
        {
          '@type': 'LearningResource',
          name: page.heading,
          description: page.intro[0],
          url: SITE + page.path,
          learningResourceType: 'Lesson',
          teaches: page.teaches,
          timeRequired: `PT${page.minutes}M`,
          inLanguage: 'en',
          isAccessibleForFree: true,
          isPartOf: { '@type': 'WebApplication', name: NAME, url: SITE }
        }
      ]
    : [])
];

export default function About({ path }: { path: string }) {
  const page = pageAt(path);
  if (!page) return null;
  const { previous, next, related } = linksOf(page);
  return (
    <article id="about" className="about">
      <style dangerouslySetInnerHTML={{ __html: aboutStyle }} />
      <nav aria-label="Breadcrumb">
        <ol className="about-crumbs">
          {crumbs(page).map(({ name, path }) => (
            <li key={path}>
              {path === page.path ? (
                <span aria-current="page">{name}</span>
              ) : (
                <Link href={path} prefetch={false}>
                  {name}
                </Link>
              )}
            </li>
          ))}
        </ol>
      </nav>
      <header>
        <h1>{page.heading}</h1>
        {page.intro.map(t => (
          <p key={t}>{t}</p>
        ))}
        <p className="about-facts">{page.facts}</p>
      </header>
      <div className="about-blocks">
        {page.lists.map(({ title, items }) => (
          <Block key={title} title={title}>
            <ul>
              {items.map(t => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </Block>
        ))}
        <Block title="Parts">
          <ul>
            {page.parts.map(p => (
              <li key={p.kind}>
                {p.count} × {p.name}
              </li>
            ))}
          </ul>
        </Block>
        <Block title={page.steps.title}>
          <ol>
            {page.steps.items.map(({ title, text }) => (
              <li key={title}>
                {text ? <strong>{title}</strong> : title}
                {text && <p>{text}</p>}
              </li>
            ))}
          </ol>
        </Block>
        {page.words.length > 0 && (
          <Block title="Words">
            <dl>
              {page.words.map(({ word, say }) => (
                <div key={word}>
                  <dt>{word}</dt>
                  <dd>{say}</dd>
                </div>
              ))}
            </dl>
          </Block>
        )}
        {page.helps.length > 0 && (
          <Block title="Lessons that help">
            <Links to={page.helps} />
          </Block>
        )}
        <Block title="Related pages">
          <Links to={related} />
        </Block>
      </div>
      {page.sketch && (
        <Block title="The sketch">
          <pre tabIndex={0}>
            <code>{page.sketch}</code>
          </pre>
        </Block>
      )}
      <nav className="about-turn" aria-label="Previous and next">
        {previous && (
          <Link href={previous.path} rel="prev" prefetch={false}>
            <small>Previous</small> {previous.name}
          </Link>
        )}
        {next && (
          <Link href={next.path} rel="next" prefetch={false}>
            <small>Next</small> {next.name}
          </Link>
        )}
      </nav>
      <JsonLd data={structured(page)} />
    </article>
  );
}
