// The large projects: the start must not be complete, and the answer of each stage must pass its check with no problem.
// PROJECT=b-safe limits it to one project. PART=0/3 runs one third of them.
import { players } from './players.js';

export default ({ AS, test, ok, eq }) => {
  const clone = p => JSON.parse(JSON.stringify(p)),
    { PROJECT, PART } = process.env;
  let list = AS.projects.filter(p => !PROJECT || p.id === PROJECT);
  if (PART) {
    const [a, b] = PART.split('/').map(Number);
    list = list.filter((p, i) => i % b === a);
  }

  // Runs one stage. Returns '' or the reason.
  function attempt(P, run, step, project) {
    const sim = new AS.Sim(clone(project));
    run.sim = run.h.sim = sim;
    run.h.resetRun();
    sim.compile();
    if (!sim.compiled.ok) {
      const d = sim.compiled.diagnostics[0];
      return `compile: ${d.message} line ${d.line}`;
    }
    if (!step.run) {
      run.poll();
      if (run.error) throw run.error;
      return run.done.has(step.id) ? '' : run.why[step.id] || 'check failed';
    }
    if (step.before) step.before(sim);
    if (!sim.start()) return 'does not start: ' + sim.problems()[0].message;
    const acts = (step.do || []).slice(),
      player = players[`${P.id}.${step.id}`],
      memory = {},
      found = new Set();
    while (sim.ms < (step.runMs || 3000) + 1500 && sim.state === 'running' && !run.done.has(step.id)) {
      sim.runFor(20);
      while (acts.length && acts[0][0] <= sim.ms) {
        const [, a, id, k, v] = acts.shift();
        if (a === 'press') sim.press(id, true);
        else if (a === 'release') sim.press(id, false);
        else if (a === 'send') sim.serialSend(id);
        else if (a === 'set') sim.setProp(id, k, v);
        else throw new Error('unknown action ' + a);
      }
      if (player) player(sim, memory);
      for (const q of sim.problems()) if (q.severity !== 'info') found.add(q.message);
      run.poll();
      if (run.error) throw run.error;
    }
    if (sim.state === 'error') return 'run error: ' + sim.problems()[0].message;
    if (!run.done.has(step.id)) return run.why[step.id] || `check failed after ${Math.round(sim.ms)} ms`;
    return found.size ? 'problem: ' + [...found].join(' ') : '';
  }
  for (const P of list)
    test(`${P.id} ${P.title}`, () => {
      for (const p of [P.start(), ...P.steps.map(s => s.sol())])
        for (const w of p.wires)
          for (const e of [w.a, w.b]) {
            const q = p.parts.find(x => x.id === e.part);
            ok(q && AS.geom.pinPos(q, e.pin), `the wire end ${e.part}.${e.pin} does not exist`);
          }
      for (const p of [P.start(), ...P.steps.map(s => s.sol())])
        for (const q of p.parts) {
          const d = AS.parts.get(q.kind);
          ok(
            AS.geom.isSocket(q.kind) ||
              d.free ||
              AS.geom.leads(p).filter(x => x.part === q.id).length === d.pins.length,
            q.id + ' has a leg outside the holes'
          );
        }
      const s = new AS.Sim(clone(P.start()));
      s.compile();
      ok(s.compiled.ok, 'the first sketch has an error');
      const run = new AS.LessonRun(P, s);
      ok(!run.poll().length, 'the start passes a stage');
      for (const step of run.all) {
        const why = attempt(P, run, step, step.sol());
        ok(!why, `stage "${step.id}": ${why}`);
      }
    });
  if (PROJECT || (PART && !PART.startsWith('0/'))) return;

  test('each project has all texts, and they follow the writing rule', () => {
    const isCode = t => /[;{}]\s*(\/\/.*)?$/.test(t) && !/\. [A-Z]/.test(t);
    const rule = (t, max, where) => {
      ok(t && /[.?!]$/.test(t), `${where}: "${t}" has no full stop`);
      for (const s of t.split(/[.?!:]\s+/)) ok(s.split(/\s+/).length <= max, `${where}: "${s}" is too long`);
      ok(!/\b(please|just|simply|easily|obviously)\b/i.test(t), `${where}: "${t}" has a filler word`);
      ok(!t.includes(';') || /\w\(/.test(t), `${where}: "${t}" has a semicolon`);
    };
    for (const p of AS.projects) {
      ok(/^b-[a-z]+$/.test(p.id), p.id + ' is not a good address');
      ok(AS.PROJECT_LEVELS[p.level] && p.hours > 0, p.id + ' has no level or no time');
      ok(p.steps.length >= 4 && p.steps.length <= 6, p.id + ' has 4 to 6 stages');
      ok(p.better.length >= 3, p.id + ' has no ideas');
      ok(p.made && !/[.]$/.test(p.made), p.id + ': "made" is a part of a sentence');
      for (const id of p.needs)
        ok(
          AS.lessons.some(l => l.id === id),
          `${p.id}: there is no lesson ${id}`
        );
      for (const id of p.words) ok(AS.words.get(id), `${p.id}: the word ${id} is not in the word list`);
      for (const t of [p.make, p.idea, ...p.better, ...p.wrap, ...p.real]) rule(t, 25, p.id);
      for (const s of p.steps) {
        const w = `${p.id} ${s.id}`;
        ok(s.title.split(' ').length <= 6 && !/[.]$/.test(s.title), w + ' has a long title');
        s.text.forEach(t => rule(t, 20, w));
        rule(s.see, 25, w);
        rule(s.because, 25, w);
        ok(s.hint && (isCode(s.hint) || s.hint.includes('\n')), w + ' has no hint with code');
      }
    }
  });
  test('the projects go from easy to hard', () => {
    const L = AS.projects.map(p => p.level);
    eq(L, [...L].sort(), 'levels');
    eq(new Set(AS.projects.map(p => p.id)).size, AS.projects.length, 'each id is there one time');
  });
  test('a project file keeps the stage', () => {
    const P = AS.projects[0],
      r = AS.file.read(
        AS.file.write({
          project: P.steps[1].sol(),
          cur: { type: 'build', id: P.id },
          progress: { done: [P.steps[0].id, P.steps[1].id] }
        })
      );
    eq(r.place.type, 'build');
    eq(r.place.done, [P.steps[0].id, P.steps[1].id]);
  });
};
