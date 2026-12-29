// Runs the checks of a lesson, project or challenge again on finished work. It stops often, so the page stays usable.
import AS from '../../as.js';

AS.recheck = (function () {
  const TICK = 20, // ms of simulated time between two looks at the circuit
    SLICE = 12, // ms of computer time before the page gets a turn
    MAX_WORK = 60000, // ms of computer time for one work
    EXTRA = 1500, // ms of simulated time after the usual end of a step
    AFTER = 1000, // ms of simulated time after the goal. An LED with too much current needs this time to burn.
    TRIAL = 3000, // ms of simulated time for work that has no checks
    MAX_PROBLEMS = 8,
    UNO_PINS = Array.from({ length: 20 }, (_, i) => (i < 14 ? String(i) : 'A' + (i - 14)));

  class TooLong extends Error {}

  // A message channel has no delay in a hidden tab. A timer does.
  const nextTurn = () =>
    new Promise(done => {
      const c = new MessageChannel();
      c.port1.onmessage = () => {
        c.port1.close();
        done();
      };
      c.port2.postMessage(0);
    });

  class Pace {
    constructor(signal, max) {
      this.signal = signal;
      this.max = max;
      this.work = 0;
      this.from = performance.now();
    }
    async rest() {
      this.signal?.throwIfAborted();
      const used = performance.now() - this.from;
      if (used < SLICE) return;
      this.work += used;
      if (this.work > this.max) throw new TooLong();
      await nextTurn();
      this.signal?.throwIfAborted();
      this.from = performance.now();
    }
  }

  // One run of the work. It collects the problems that the learner sees.
  class Trial {
    constructor(project, pace) {
      this.sim = new AS.Sim(structuredClone(project));
      this.pace = pace;
      this.found = new Set();
      this.compiles = false;
      try {
        const c = this.sim.compile();
        this.compiles = c.ok;
        if (c.meta) this.sim.monitorBaud = c.meta.serialBaud || this.sim.monitorBaud;
      } catch {
        this.found.add('The simulator cannot read this sketch.');
      }
      this.note();
    }
    note() {
      for (const p of this.sim.problems()) if (p.severity !== 'info') this.found.add(p.message);
    }
    // Calls look() after each tick until it gives true. Returns true if it did.
    async run(limit, look) {
      const { sim, pace } = this;
      let good = false,
        until = limit;
      if (this.compiles && sim.start())
        while (sim.state === 'running' && sim.ms < until) {
          const end = sim.us + TICK * 1000;
          while (sim.state === 'running' && sim.us < end) {
            sim.sched.run(end, SLICE);
            sim.sync();
            await pace.rest();
          }
          if (!good && look()) {
            good = true;
            until = sim.ms + AFTER;
          }
          this.note();
        }
      this.note();
      sim.stop(true);
      return good;
    }
  }

  // The scripted actions name the parts of the answer. The learner can have the same part with a different name.
  function twin(project, model, id) {
    const part = model.parts.find(p => p.id === id),
      same = part ? project.parts.filter(p => p.kind === part.kind) : [];
    if (same.length < 2) return same[0]?.id ?? id;
    const pins = (p, q) => {
      const nl = AS.netlist(p),
        nets = new Set(AS.parts.get(q.kind).pins.map(x => nl.netOf(q.id, x.name)));
      return UNO_PINS.filter(u => nets.has(nl.netOf('uno', u))).join();
    };
    const want = pins(model, part);
    return (same.find(q => pins(project, q) === want) || same.find(q => q.id === id) || same[0]).id;
  }
  const DO = {
    press: (sim, id) => sim.press(id, true),
    release: (sim, id) => sim.press(id, false),
    set: (sim, id, key, value) => sim.setProp(id, key, value)
  };
  function script(item, step, project) {
    if (!step.do) return [];
    const from = [step, item.steps.at(-1)].find(s => s.sol),
      model = from ? from.sol() : item.solution(),
      names = new Map();
    return step.do.map(([ms, action, target, ...rest]) => {
      if (action === 'send') return [ms, sim => sim.serialSend(target)];
      if (!names.has(target)) names.set(target, twin(project, model, target));
      return [ms, sim => DO[action](sim, names.get(target), ...rest)];
    });
  }

  async function tryStep(item, step, project, pace) {
    await pace.rest();
    const trial = new Trial(project, pace),
      { sim } = trial,
      run = new AS.LessonRun({ steps: [step] }, sim),
      look = () => run.poll().length > 0;
    run.h.fixedCircuit = true;
    let good;
    if (step.run) {
      const todo = step.play ? [] : script(item, step, project),
        memory = {};
      if (step.before) step.before(sim);
      good = await trial.run((step.runMs || 3000) + EXTRA, () => {
        while (todo.length && todo[0][0] <= sim.ms) todo.shift()[1](sim);
        if (step.play) step.play(run.h, memory);
        return look();
      });
    } else good = look();
    return { good, why: run.why[step.id] || 'The check does not pass.', trial };
  }

  const result = (state, done, total, problems, more) => ({
    state,
    done,
    total,
    ...more,
    problems: [...new Set(problems)].slice(0, MAX_PROBLEMS)
  });

  // A later step often changes the work of an earlier step. So a step that runs also proves the steps before it.
  // The circuit steps stay true to the end, so each of them must pass.
  // The list "keeps" of the last step names what finished work must still do. Its entries are step names or steps.
  // If one of them fails, a later change can be the reason. So the teacher must look.
  async function steps(item, project, pace) {
    const all = item.steps,
      last = all.length - 1,
      base = new Trial(project, pace),
      tries = [];
    let top = -1,
      proof = null,
      keeps = [];
    for (const [i, s] of all.entries()) if (!s.run) tries[i] = await tryStep(item, s, project, pace);
    for (let i = last; i >= 0 && !proof && base.compiles; i--) {
      if (!all[i].run || all[i].person) continue;
      let s = all[i],
        t = (tries[i] = await tryStep(item, s, project, pace));
      if (!t.good && i === last && item.challenge) {
        s = { id: 'challenge', ...item.challenge };
        t = await tryStep(item, s, project, pace);
      }
      if (t.good) [top, proof, keeps] = [i, t.trial, s.keeps || []];
    }
    const passed = all.map((s, i) => (s.run ? i <= top : tries[i].good));
    let lost = null;
    for (const k of keeps) {
      if (passed.includes(false)) break;
      const own = all.findIndex(s => s.id === k),
        at = own < 0 ? last : own,
        t = await tryStep(item, own < 0 ? { id: 'kept', ...k } : all[own], project, pace);
      if (t.good) continue;
      passed[at] = false;
      lost = { at, ...t };
    }
    const done = passed.filter(Boolean).length,
      next = passed.indexOf(false);
    if (lost)
      return result('look', done, all.length, [
        `Step ${lost.at + 1}, ${all[lost.at].title}: The last check passes, but this step does not pass now. ${lost.why}`,
        ...lost.trial.found
      ]);
    if (next < 0) return result('complete', done, all.length, proof ? proof.found : base.found);

    const person = all.findIndex((s, i) => i > top && s.person),
      say = (state, i, text, found) =>
        result(state, done, all.length, [`Step ${i + 1}, ${all[i].title}: ${text}`, ...found]);
    if (!base.compiles) return result('part', done, all.length, base.found);
    if (person >= 0) return say('look', person, 'A person must do this step.', base.found);
    if (top >= 0 && next === top + 1 && all[next].before && new AS.Checks(base.sim).usesEeprom())
      return say(
        'look',
        next,
        `The sketch can save its values in a different way than this check. ${tries[next].why}`,
        base.found
      );
    // A later step repairs the error of this step, so its reason tells more.
    const later = all.findIndex(s => s.id === all[next].repairedBy),
      at = later < 0 ? next : later;
    return say('part', at, tries[at].why, tries[at].trial.found);
  }

  async function challenge(c, project, pace) {
    const trial = new Trial(project, pace),
      run = new AS.ChallengeRun(c, trial.sim);
    let end = null;
    await trial.run(c.limit * 1000 + 200, () => !!(end = run.poll()));
    if (end && !end.lost) return result('complete', 1, 1, trial.found, { score: end.score, stars: end.stars });
    return result('part', 0, 1, [...(end ? [end.lost] : []), ...trial.found]);
  }

  async function noChecks(project, pace) {
    const trial = new Trial(project, pace);
    await trial.run(TRIAL, () => false);
    return result('look', 0, 0, trial.found);
  }

  /** @param start { type, id } of the task. Rejects if the signal stops it. */
  return async function (start, project, { signal, maxWork = MAX_WORK } = {}) {
    const pace = new Pace(signal, maxWork),
      item = AS.itemOf(start);
    await pace.rest();
    try {
      if (item && start.type === 'challenge') return await challenge(item, project, pace);
      if (item && item.steps) return await steps(item, project, pace);
      return await noChecks(project, pace);
    } catch (e) {
      if (signal?.aborted) throw e;
      const total = start.type === 'challenge' ? 1 : (item?.steps?.length ?? 0);
      return result('look', 0, total, [
        e instanceof TooLong ? 'The check takes too much time.' : 'The simulator cannot check this work.'
      ]);
    }
  };
})();
