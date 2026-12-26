'use client';

// One circuit that the visitor builds with the scroll: the parts, the wires, the code and one mistake.
// The LED and the message come from the real engine. Without JavaScript the complete circuit shows.
import { useEffect, useRef, useState } from 'react';
import styles from '@/app/home.module.css';

type Problem = { code: string; message: string };
const engine = async () => {
  const [{ default: AS }, draw] = await Promise.all([import('@/lib/engine/index.js'), import('@/lib/home/draw.js')]);
  await import('@/lib/ui/dom.js');
  return { AS, draw };
};

export default function Bench({ circuit, code }: { circuit: string; code: string[] }) {
  const scene = useRef<HTMLDivElement>(null),
    world = useRef<SVGGElement>(null),
    [step, setStep] = useState(0), // 0: no JavaScript yet, and the circuit is complete
    [resistor, setResistor] = useState(true),
    [on, setOn] = useState(false),
    [line, setLine] = useState(0),
    [problem, setProblem] = useState<Problem | null>(null),
    live = step >= 3 && on;

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
      phone = matchMedia('(max-width: 859px)').matches;
    const eye = new IntersectionObserver(
      list => {
        for (const e of list)
          if (e.isIntersecting) {
            const n = +(e.target as HTMLElement).dataset.n!;
            setStep(n);
            if (n >= 2) void engine(); // The engine is ready when the code step comes.
            if (n < 4) setResistor(true);
            if (!calm) setOn(n >= 3);
          }
      },
      { rootMargin: phone ? '-68% 0px -31% 0px' : '-50% 0px -49% 0px' }
    );
    scene.current!.dataset.live = ''; // Now the scroll shows the parts one after the other.
    scene.current!.querySelectorAll('[data-n]').forEach(e => eye.observe(e));
    return () => eye.disconnect();
  }, []);

  useEffect(() => {
    if (!live) return;
    let ok = true,
      raf = 0,
      last = 0,
      shown = 0,
      stop = () => {};
    void engine().then(({ AS, draw }) => {
      if (!ok) return;
      const project = draw.bench(resistor),
        sim = new AS.Sim(project),
        views: { part: { id: string }; g: SVGGElement; update(p: unknown, sim: unknown): void }[] = [];
      world.current!.innerHTML = draw.benchHtml(project);
      for (const p of project.parts) {
        const v = AS.makeView(p);
        views.push(v);
        world.current!.querySelector(`[data-part="${p.id}"]`)!.replaceChildren(v.g);
      }
      sim.start();
      const loop = (t: number) => {
        raf = requestAnimationFrame(loop);
        sim.frame(last ? t - last : 16);
        last = t;
        for (const v of views) v.update(sim.part(v.part.id), sim);
        const n = sim.debugInfo()?.stack[0]?.line ?? 0;
        if (n !== shown) setLine((shown = n));
        const bad = sim.problems().find((p: Problem) => p.code === 'P_LED_BURNED') ?? null;
        setProblem(q => (q?.message === bad?.message ? q : bad));
      };
      raf = requestAnimationFrame(loop);
      stop = () => {
        sim.stop(true);
        for (const v of views) v.update(null, { state: 'idle' });
      };
    });
    return () => {
      ok = false;
      cancelAnimationFrame(raf);
      stop();
      setLine(0);
      setProblem(null);
    };
  }, [live, resistor]);

  return (
    <div className={styles.scene} data-step={step || undefined} ref={scene}>
      <div className={styles.stage}>
        <svg
          viewBox="-14 -14 338 462"
          role="img"
          aria-label="An Arduino Uno and a breadboard with a resistor, a red LED and two wires"
        >
          <g ref={world} dangerouslySetInnerHTML={{ __html: circuit }} />
        </svg>
      </div>
      <div className={styles.steps}>
        <section id="build" data-n="1">
          <h2>Build a circuit on a breadboard</h2>
          <p>Drag a part near its mark. It moves into the correct holes.</p>
          <p>No part gets lost, and the box is never empty.</p>
        </section>
        <section data-n="2">
          <h2>Connect the wires</h2>
          <p>Drag from one hole to another hole. The lesson shows you where each wire goes.</p>
          <p>The simulator calculates the voltage and the current of each part.</p>
        </section>
        <section id="write" data-n="3">
          <h2>Write real Arduino code</h2>
          <p>You write C++ with setup() and loop(), as in the Arduino IDE. Then you click Run.</p>
          <pre className={styles.code} aria-label="The sketch that makes the LED blink">
            {code.map((html, i) => (
              <code
                key={i}
                data-now={live && line === i + 1 ? '' : undefined}
                dangerouslySetInnerHTML={{ __html: html || ' ' }}
              />
            ))}
          </pre>
          <button type="button" className={styles.second} onClick={() => setOn(!on)}>
            {on ? 'Stop' : 'Run'}
          </button>
        </section>
        <section id="faults" data-n="4">
          <h2>Make a mistake. It costs nothing.</h2>
          <p>The resistor protects this LED. Remove the resistor and see what happens.</p>
          <button
            type="button"
            className={styles.second}
            onClick={() => {
              setResistor(!resistor);
              setOn(true);
            }}
          >
            {resistor ? 'Remove the resistor' : 'Put the resistor back'}
          </button>
          <div className={styles.fault} aria-live="polite">
            {problem ? (
              <p>
                <strong>{problem.message}</strong> Put the resistor back to get a new LED.
              </p>
            ) : null}
          </div>
          <p>A real LED is broken after this. Here you click one button.</p>
        </section>
      </div>
    </div>
  );
}
