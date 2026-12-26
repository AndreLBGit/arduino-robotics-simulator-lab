// All parts of the simulator, as drawings that the server makes.
import type { ReactNode } from 'react';
import { parts } from '@/lib/catalog';
import { partSvg } from '@/lib/home/draw.js';
import styles from '@/app/home.module.css';

const SCALE = 0.74, // pixels for each unit, equal for all parts
  GROUPS: [string, string][] = [
    ['Board', 'Boards'],
    ['Basic', 'Basic'],
    ['Input', 'Input'],
    ['Output', 'Output'],
    ['Robot', 'Robot'],
    ['Chip', 'Chips']
  ];
const names: Record<string, string> = {
  'breadboard-half': 'Breadboard with 400 or 830 holes' // The large one looks the same, only longer.
};

export function Part({ kind, scale = SCALE }: { kind: string; scale?: number }) {
  const { box, html } = partSvg(kind);
  return (
    <svg
      viewBox={box.join(' ')}
      width={Math.round(box[2] * scale)}
      height={Math.round(box[3] * scale)}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

export default function Parts({ children }: { children: ReactNode }) {
  return (
    <div className={styles.wall}>
      {GROUPS.map(([group, title]) => (
        <section key={group}>
          <h4>{title}</h4>
          <ul>
            {parts
              .filter(p => p.group === group && p.kind !== 'breadboard-full')
              .map(p => (
                <li key={p.kind}>
                  <Part kind={p.kind} />
                  <span>{names[p.kind] ?? p.name}</span>
                </li>
              ))}
          </ul>
        </section>
      ))}
      <div className={styles.more}>{children}</div>
    </div>
  );
}
