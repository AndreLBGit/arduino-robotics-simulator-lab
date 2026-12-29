'use client';

import Link from 'next/link';
import { useRef, useState, type FormEvent } from 'react';
import home from '@/app/home.module.css';
import { savedProject, savedProjects } from '@/lib/class/saved.js';
import CopyField from './CopyField';
import styles from './class.module.css';

type Kind = 'lesson' | 'build' | 'challenge' | 'example';
type Option = { id: string; title: string; name: string };
type Group = { name: string; items: Option[] };
export type Starts = Record<Kind, Group[]>;

const KINDS: [Kind | 'free', string][] = [
  ['lesson', 'Lesson'],
  ['build', 'Project'],
  ['challenge', 'Robot challenge'],
  ['example', 'Example'],
  ['free', 'My own circuit']
];
const optionsOf = (kind: Kind | 'free', starts: Starts): Group[] =>
  kind === 'free'
    ? [{ name: 'My projects', items: savedProjects().map(p => ({ ...p, name: p.title })) }]
    : starts[kind];
const isLocal = () => ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);

type Limits = Record<'title' | 'text' | 'group', number>;
export default function TaskForm({ starts, limits }: { starts: Starts; limits: Limits }) {
  const [kind, setKind] = useState<Kind | 'free'>('lesson'),
    [groups, setGroups] = useState(starts.lesson),
    [id, setId] = useState(starts.lesson[0].items[0].id),
    [ownTitle, setOwnTitle] = useState<string | null>(null),
    [link, setLink] = useState(''),
    [error, setError] = useState(''),
    [busy, setBusy] = useState(false);
  const items = groups.flatMap(g => g.items),
    title = ownTitle ?? items.find(o => o.id === id)?.title ?? '';

  const turn = useRef(0); // A change makes the link of an earlier turn wrong.
  const changed = () => {
    turn.current++;
    setLink('');
    setError('');
  };
  const choose = (next: string) => {
    setId(next);
    setOwnTitle(null);
  };
  const select = (next: Kind | 'free') => {
    const list = optionsOf(next, starts);
    setKind(next);
    setGroups(list);
    choose(list.flatMap(g => g.items)[0]?.id ?? '');
  };
  const make = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget),
      field = (name: string) => String(data.get(name) ?? ''),
      start = turn.current;
    setBusy(true);
    setError('');
    try {
      const { default: AS } = await import('@/lib/engine/index.js');
      const task = AS.classTask.clean({
        v: 1,
        title,
        text: field('text'),
        group: field('group'),
        due: field('due'),
        ...(kind === 'free' ? { start: { type: 'free' }, project: savedProject(id) } : { start: { type: kind, id } })
      });
      if (!task) return setError('This task is not complete. Write a title and select a start.');
      const text = await AS.classTask.pack(task);
      if (start !== turn.current) return;
      if (!text || text.length > AS.share.MAX_TEXT)
        return setError('This circuit is too large for a link. Use a circuit with fewer parts or a shorter sketch.');
      setLink(`${location.origin}/class/task#t=${text}`);
    } catch {
      setError('The page could not make the link. Load the page again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={make} onChange={changed}>
      <fieldset className={styles.kinds}>
        <legend>What is the start?</legend>
        {KINDS.map(([value, name]) => (
          <label key={value}>
            <input type="radio" name="kind" value={value} checked={kind === value} onChange={() => select(value)} />
            <span>{name}</span>
          </label>
        ))}
      </fieldset>
      {items.length > 0 ? (
        <label className={styles.field}>
          <span>{KINDS.find(([value]) => value === kind)?.[1]}</span>
          <select value={id} onChange={e => choose(e.target.value)}>
            {groups.map(g => (
              <optgroup key={g.name} label={g.name}>
                {g.items.map(o => (
                  <option key={o.id} value={o.id}>
                    {o.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      ) : (
        <p className={styles.empty}>
          This browser has no saved project. <Link href="/project/new">Build your circuit first</Link>, then come back.
        </p>
      )}
      <label className={styles.field}>
        <span>Title</span>
        <input required maxLength={limits.title} value={title} onChange={e => setOwnTitle(e.target.value)} />
      </label>
      <label className={styles.field}>
        <span>
          Instructions <small>not necessary</small>
        </span>
        <textarea
          name="text"
          rows={4}
          maxLength={limits.text}
          placeholder="Example: Make the two LEDs blink in turn."
        />
      </label>
      <div className={styles.pair}>
        <label className={styles.field}>
          <span>
            Class <small>not necessary</small>
          </span>
          <input name="group" maxLength={limits.group} placeholder="Example: Class 7B" autoComplete="off" />
        </label>
        <label className={styles.field}>
          <span>
            Last day <small>not necessary</small>
          </span>
          <input name="due" type="date" />
        </label>
      </div>
      {!link && (
        <button type="submit" className={home.primary} disabled={busy || !items.length}>
          {busy ? 'One moment…' : 'Make the link'}
        </button>
      )}
      <div role="status">
        {link && (
          <div className={styles.result}>
            <h2>Your link is ready</h2>
            <p>Send this link to your class. All students can use the same link.</p>
            <CopyField label="Link for your class" text={link} />
            <p>
              <a href={link} target="_blank" rel="noreferrer">
                Open the link as a student
              </a>
            </p>
            {isLocal() && (
              <p className={home.small}>
                You use the simulator on your own computer. The link opens only on a computer that also runs it.
              </p>
            )}
          </div>
        )}
      </div>
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
