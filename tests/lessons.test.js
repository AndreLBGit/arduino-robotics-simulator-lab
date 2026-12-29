// Each lesson: the start must not be complete, and the solution must pass all checks.
// Usage: the runner calls this file. LESSON=L07 limits it to one lesson.
export default ({ AS, test, ok }) => {
  const only = process.env.LESSON,
    part = process.env.PART; // PART=0/3 runs one third of the lessons
  const clone = p => JSON.parse(JSON.stringify(p));
  function attempt(run, step, project, meter) {
    // returns '' or the reason
    const sim = new AS.Sim(clone(project));
    if (meter) sim.connect(meter(sim.project));
    run.sim = sim;
    run.h.sim = sim;
    run.h.resetRun();
    sim.compile();
    if (!sim.compiled.ok)
      return 'compile: ' + sim.compiled.diagnostics[0].message + ' line ' + sim.compiled.diagnostics[0].line;
    if (!step.run) {
      run.poll();
      if (run.error) throw run.error;
      return run.done.has(step.id) ? '' : run.why[step.id] || 'check failed';
    }
    if (!sim.start()) return 'does not start: ' + sim.problems()[0].message;
    const acts = (step.do || []).slice(),
      end = step.runMs || 3000;
    let bad = '';
    while (sim.ms < end && sim.state === 'running') {
      sim.runFor(20);
      while (acts.length && acts[0][0] <= sim.ms) {
        const [, a, id, k, v] = acts.shift();
        if (a === 'press') sim.press(id, true);
        else if (a === 'release') sim.press(id, false);
        else if (a === 'set') sim.setProp(id, k, v);
      }
      run.poll();
      if (run.error) throw run.error;
      if (run.done.has(step.id)) {
        if (!acts.length) break;
      }
    }
    if (sim.state === 'error') bad = 'run error: ' + sim.problems()[0].message;
    if (!bad && !run.done.has(step.id)) bad = run.why[step.id] || 'check failed after ' + Math.round(sim.ms) + ' ms';
    if (!bad && step.id !== 'burn' && step.id !== 'float' && !step.badOk) {
      const p = sim.problems().find(q => q.severity !== 'info' && !(step.allow || []).includes(q.code));
      if (p) bad = 'problem: ' + p.message;
    }
    return bad;
  }
  let list = AS.lessons.filter(l => !only || l.id === only);
  if (part) {
    const [a, b] = part.split('/').map(Number);
    list = list.filter((l, i) => i % b === a);
  }
  for (const L of list)
    test(`${L.id} ${L.title}`, () => {
      const start = clone(L.start()),
        sol = L.solution ? L.solution() : start;
      for (const p of [start, sol].concat(
        L.steps
          .concat(L.challenge || [])
          .filter(x => x.sol)
          .map(x => x.sol())
      ))
        for (const q of p.parts) {
          const d = AS.parts.get(q.kind);
          ok(
            AS.geom.isSocket(q.kind) ||
              d.free ||
              AS.geom.leads(p).filter(x => x.part === q.id).length === d.pins.length,
            q.id + ' has a leg outside the holes'
          );
        }
      const s = new AS.Sim(clone(start));
      s.compile();
      ok(s.compiled.ok, 'start sketch: ' + (s.compiled.diagnostics[0] || {}).message);
      const r0 = new AS.LessonRun(L, s);
      r0.poll();
      ok(!r0.done.size, 'the start project passes step ' + [...r0.done]);
      const run = new AS.LessonRun(L, s);
      for (const step of run.all) {
        if (run.done.has(step.id)) continue;
        const why = attempt(run, step, step.sol ? step.sol() : sol);
        ok(!why, `step "${step.id}": ${why}`);
      }
    });

  // A multimeter in the circuit is only a small load, so each solution must also pass with it.
  // The 10 A input has 0.01 Ω. The mA input has 1 Ω, which correctly changes the values of a few lessons.
  const uno = pin => ({ part: 'uno', pin }),
    voltmeter = () => {
      const m = new AS.Meter('vdc');
      m.setProbe(0, uno('5V'));
      m.setProbe(1, uno('GND1'));
      return m;
    },
    usedPins = p => [...new Set(p.wires.flatMap(w => [w.a, w.b]).filter(e => e.part === 'uno'))].map(e => e.pin),
    onPin = pin => () => {
      const m = voltmeter();
      m.setProbe(0, uno(pin));
      return m;
    },
    ammeter = id => () => {
      const m = new AS.Meter('a10');
      m.setWire(id);
      return m;
    };
  for (const L of list) {
    const all = (name, meters) =>
      test(`${L.id} ${name}`, () => {
        const start = clone(L.start()),
          sol = L.solution ? L.solution() : start,
          run = new AS.LessonRun(L, new AS.Sim(clone(start)));
        for (const step of run.all) {
          const project = step.sol ? step.sol() : sol;
          for (const [what, meter] of meters(project)) {
            run.done.delete(step.id);
            const why = attempt(run, step, project, meter);
            ok(!why, `step "${step.id}", ${what}: ${why}`);
          }
        }
      });
    all('with a voltmeter', p => usedPins(p).map(pin => ['pin ' + pin, onPin(pin)]));
    all('with an ammeter', p => p.wires.map(w => ['wire ' + w.id, ammeter(w.id)]));
  }
};
