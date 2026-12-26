// The guide must bring the learner to a correct circuit in each lesson step.
// Test 1 does each action of the guide. Test 2 also puts parts and wires in random places first.
export default ({ AS, test, ok }) => {
  const Guide = AS.Guide,
    G = AS.geom,
    copy = p => JSON.parse(JSON.stringify(p));
  const planOf = (l, s) => (s.plan ? s.plan() : s.sol ? s.sol() : l.solution ? l.solution() : null);
  // Runs the check of one step on this circuit, with the code of the plan.
  function passes(l, s, P, T) {
    const sim = new AS.Sim(Object.assign(copy(P), { code: T.code })),
      run = new AS.LessonRun(
        l,
        sim,
        l.steps
          .concat({ id: 'challenge' })
          .map(x => x.id)
          .filter(x => x !== s.id)
      );
    if (!s.run) {
      run.poll();
      if (run.error) throw run.error;
      return run.done.has(s.id) || run.why[s.id] || 'check failed';
    }
    if (!sim.start()) return 'does not start: ' + sim.problems()[0].message;
    const acts = (s.do || []).slice();
    while (sim.ms < (s.runMs || 3000) && sim.state === 'running' && !run.done.has(s.id)) {
      sim.runFor(20);
      while (acts.length && acts[0][0] <= sim.ms) {
        const [, a, id, k, v] = acts.shift();
        if (a === 'set') sim.setProp(id, k, v);
        else sim.press(id, a === 'press');
      }
      run.poll();
      if (run.error) throw run.error;
    }
    return run.done.has(s.id) || run.why[s.id] || 'check failed';
  }
  const steps = l => l.steps.concat(l.challenge ? [Object.assign({ id: 'challenge' }, l.challenge)] : []);

  for (const l of AS.lessons)
    test(`${l.id} the guide completes each step`, () => {
      let P = l.start();
      for (const s of steps(l)) {
        const T = planOf(l, s);
        if (!T) continue;
        const L = Guide.all(T, P, s);
        ok(L.length < 40, `step ${s.id}: the guide does not end`);
        let Q = P;
        for (const a of L) {
          const t = Guide.text(Q, a);
          ok(!/undefined|null|NaN/.test(t), t);
          Q = Guide.apply(Q, a);
        }
        P = Q;
        if (L.length || !s.run) {
          const r = passes(l, s, P, T);
          ok(r === true, `step ${s.id}: ${r}`);
        }
      }
    });

  const rnd = AS.util.rng(7),
    pick = a => a[Math.floor(rnd() * a.length)];
  function anywhere(P, a) {
    // a random place on the breadboard with free holes
    const holes = G.holeMap(P),
      used = new Set(
        G.leads(P, holes)
          .map(l => l.hole.part + l.hole.pin)
          .concat(P.wires.flatMap(w => [w.a.part + w.a.pin, w.b.part + w.b.pin]))
      );
    for (let i = 0; i < 300; i++) {
      const q = { ...a, x: 1 + Math.floor(rnd() * 30), y: 3 + Math.floor(rnd() * 12), rot: pick([0, 0, 90, 180, 270]) };
      if (
        G.pinsOf(q).every(c => {
          const h = holes.get(c.x + ',' + c.y);
          return h && h.part !== 'uno' && !used.has(h.part + h.pin);
        })
      )
        return q;
    }
    return a;
  }
  for (const id of ['L02', 'L05', 'L06', 'L09', 'L10', 'L12', 'L13', 'L15', 'L16'])
    test(`${id} the guide corrects random work`, () => {
      const l = AS.lessons.find(x => x.id === id);
      for (let round = 0; round < 12; round++) {
        let P = l.start();
        const log = [];
        for (const s of l.steps.filter(x => !x.run)) {
          const T = planOf(l, s);
          let n = 0;
          for (let a; (a = Guide.next(T, P, s)); n++) {
            ok(n < 60, `round ${round}, step ${s.id}: the guide does not end. ${log.slice(-6).join(' ')}`);
            if (n < 8 && a.type === 'part' && !AS.parts.get(a.kind).free) a = anywhere(P, a);
            else if (n < 8 && a.type === 'wire' && rnd() < 0.3) {
              const free = G.pinsOf(P.parts.find(p => p.id === 'bb1')).filter(
                q => !P.wires.some(w => w.a.pin === q.name || w.b.pin === q.name)
              );
              a = { ...a, b: { part: 'bb1', pin: pick(free).name }, via: [] };
            }
            log.push(Guide.text(P, a));
            P = Guide.apply(P, a);
          }
          const r = passes(l, s, P, T);
          ok(r === true, `round ${round}, step ${s.id}: ${r} ${log.slice(-8).join(' ')}`);
        }
      }
    });
};
