'use client';

// The robot at the top of the home page. It runs a real sketch in the real engine. The visitor changes two numbers of the code.
import { useEffect, useRef, useState } from 'react';
import styles from '@/app/home.module.css';

export type Numbers = { speed: number; turn: number };
type End = { score?: number; stars?: number; lost?: string };
type Result = { end: End; time: string; tip: string };
type Props = { picture: string; sketch: string; start: Numbers; range: Record<keyof Numbers, number[]> };
type Machine = { set(v: Numbers): void; run(): void; link(): Promise<string> };

// Before the first touch, the page shows what the numbers do: a good lap, a lost line and a fast lap.
const DEMO: Numbers[] = [
  { speed: 175, turn: 40 },
  { speed: 200, turn: 40 },
  { speed: 225, turn: 60 }
];
const later = (fn: () => void) =>
  'requestIdleCallback' in window ? requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 300);

export function Stars({ n, of = 3 }: { n: number; of?: number }) {
  return (
    <span className={styles.stars} role="img" aria-label={n === 1 ? '1 star' : `${n} stars`}>
      {Array.from({ length: of }, (_, i) => (
        <svg key={i} viewBox="0 0 20 20" className={i < n ? styles.starOn : undefined}>
          <path d="m10 1.800 2.500 5.300 5.800.8-4.200 4 1 5.700L10 14.900l-5.100 2.700 1-5.700-4.200-4 5.800-.8z" />
        </svg>
      ))}
    </span>
  );
}

export default function Race({ picture, sketch, start, range }: Props) {
  const box = useRef<HTMLDivElement>(null),
    machine = useRef<Machine | null>(null),
    [v, setV] = useState(start),
    [demo, setDemo] = useState(true),
    [busy, setBusy] = useState(false),
    [ready, setReady] = useState(false),
    [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    const root = box.current!,
      $ = (s: string) => root.querySelector(s)!,
      calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    let live = true,
      seen = false,
      auto = !calm,
      round = 0,
      raf = 0,
      last = 0,
      wait = 0,
      shown = 0,
      dots = 0,
      now = start,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      sim: any,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      run: any,
      end: End | null = null,
      go = () => {};

    const loop = (t: number) => {
      raf = 0;
      if (!live || !sim || end || !seen || document.hidden) return;
      sim.frame(last ? t - last : 16, () => {
        end = end || run.poll();
      });
      last = t;
      const s = sim.part('BOT1').st;
      $('[data-k="r"]').setAttribute(
        'transform',
        `translate(${s.x * 100} ${s.y * 100}) rotate(${(s.a * 180) / Math.PI})`
      );
      if (s.trail.length !== dots) {
        dots = s.trail.length;
        let d = '';
        for (let i = 0; i < dots; i += 2)
          d += `${i ? 'L' : 'M'}${(s.trail[i] * 100).toFixed(1)} ${(s.trail[i + 1] * 100).toFixed(1)}`;
        $('[data-k="t"]').setAttribute('d', d);
      }
      ['LEFT', 'MID', 'RIGHT'].forEach((n, i) => $(`[data-k="l${i}"]`).setAttribute('class', s[n] ? 'son' : 'soff'));
      if (t - shown > 100 || end) {
        shown = t;
        $('[data-time]').textContent = `${(sim.ms / 1000).toFixed(1)} s`;
        $('[data-info]').textContent = /Lap: \d+ %/.exec(run.info)?.[0] ?? '';
      }
      if (end) finish(end);
      else raf = requestAnimationFrame(loop);
    };
    const wake = () => {
      last = 0;
      if (!raf && sim && !end) raf = requestAnimationFrame(loop);
    };
    let finish = (e: End) => void e;

    const load = async () => {
      const [{ default: AS }, race] = await Promise.all([
        import('@/lib/engine/index.js'),
        import('@/lib/home/race.js')
      ]);
      if (!live) return;
      const c = race.raceChallenge();
      go = () => {
        clearTimeout(wait);
        sim?.stop(true);
        // The path of the last run stays as a light line, so the visitor can compare.
        $('[data-k="old"]').setAttribute('d', $('[data-k="t"]').getAttribute('d') || '');
        dots = 0;
        sim = new AS.Sim(race.raceProject(now));
        run = new AS.ChallengeRun(c, sim);
        end = null;
        sim.start();
        setResult(null);
        setBusy(true);
        wake();
      };
      finish = e => {
        setBusy(false);
        setResult({ end: e, time: e.lost ? '' : AS.scoreText(c, e.score), tip: race.tip(e, now) });
        if (auto)
          wait = window.setTimeout(() => {
            now = DEMO[++round % DEMO.length];
            setV(now);
            go();
          }, 3200);
      };
      machine.current = {
        set(next) {
          auto = false;
          now = next;
          clearTimeout(wait);
          wait = window.setTimeout(go, 280);
        },
        run() {
          auto = false;
          go();
        },
        link: async () => `/project/new#p=${await AS.share.pack({ ...race.raceProject(now), name: 'My race robot' })}`
      };
      setReady(true);
      if (auto && seen) go();
    };

    const eye = new IntersectionObserver(
      ([e]) => {
        seen = e.isIntersecting;
        if (!seen) return;
        if (sim) wake();
        else if (auto) go();
      },
      { threshold: 0.25 }
    );
    eye.observe($('svg'));
    const back = () => !document.hidden && seen && wake();
    document.addEventListener('visibilitychange', back);
    later(() => void load());
    return () => {
      live = false;
      cancelAnimationFrame(raf);
      clearTimeout(wait);
      sim?.stop(true);
      eye.disconnect();
      document.removeEventListener('visibilitychange', back);
      machine.current = null;
    };
  }, [start]);

  const change = (k: keyof Numbers, n: number) => {
    const next = { ...v, [k]: n };
    setV(next);
    setDemo(false);
    setResult(null);
    machine.current?.set(next);
  };
  const line = (k: keyof Numbers, label: string) => (
    <label className={styles.codeLine}>
      <code>
        <i>int</i> {k} = <b>{v[k]}</b>;
      </code>
      <input
        type="range"
        min={range[k][0]}
        max={range[k][1]}
        step={5}
        value={v[k]}
        aria-label={label}
        onChange={e => change(k, +e.target.value)}
      />
    </label>
  );
  const e = result?.end;
  return (
    <div className={styles.race} ref={box}>
      <div className={styles.arena}>
        <svg
          viewBox="-2 -2 204 154"
          role="img"
          aria-label="A robot from above. It follows a black line on the floor."
          dangerouslySetInnerHTML={{ __html: picture }}
        />
        <p className={styles.clock} aria-hidden="true">
          <b data-time="">0.0 s</b>
          <span data-info="">One lap</span>
        </p>
      </div>
      <div className={styles.console}>
        <h2>This robot runs real Arduino code now</h2>
        <div className={styles.lines}>
          {line('speed', 'Speed of the robot')}
          {line('turn', 'Turn of the robot')}
        </div>
        <div
          className={styles.coach}
          aria-live={demo ? 'off' : 'polite'}
          data-end={e ? (e.lost ? 'lost' : 'win') : undefined}
        >
          {e && !e.lost ? (
            <p>
              <Stars n={e.stars!} /> <strong>{result!.time}</strong> {result!.tip}
            </p>
          ) : e ? (
            <p>
              <strong>The robot lost the line.</strong> {result!.tip}
            </p>
          ) : (
            <p>
              {demo
                ? 'Move a slider to take control. The robot starts again with your number.'
                : 'Your code runs now. Can you win three stars?'}
            </p>
          )}
        </div>
        <div className={styles.raceActions}>
          <button
            type="button"
            className={styles.second}
            disabled={!ready}
            onClick={() => {
              setDemo(false);
              machine.current?.run();
            }}
          >
            {busy ? 'Start again' : 'Run'}
          </button>
          <button
            type="button"
            className={styles.textLink}
            disabled={!ready}
            onClick={async () => location.assign(await machine.current!.link())}
          >
            Open this robot in the lab
          </button>
        </div>
        <noscript>Turn on JavaScript to drive the robot.</noscript>
        <details>
          <summary>Show the full sketch</summary>
          <pre tabIndex={0}>
            <code>{sketch.replace(/speed = \d+/, `speed = ${v.speed}`).replace(/turn = \d+/, `turn = ${v.turn}`)}</code>
          </pre>
        </details>
      </div>
    </div>
  );
}
