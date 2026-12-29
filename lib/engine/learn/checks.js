// Tools that the lessons use to check the work of the learner.
// A check looks at the electrical result, not at one exact solution.
import AS from '../../as.js';

AS.Checks = class {
  constructor(sim) {
    this.sim = sim;
    this.fixedCircuit = false; // True if nobody changes the wires in this run. Then one net list is sufficient.
    this.marks = new Set();
    this.data = {};
    this.why = '';
  }
  resetRun() {
    this.marks.clear();
    this.data = {};
    this.why = '';
  }
  get project() {
    return this.sim.project;
  }
  get nl() {
    if (!this.fixedCircuit) return AS.netlist(this.project);
    return (this.keptNets = this.keptNets || AS.netlist(this.project));
  }
  get meta() {
    return this.sim.compiled && this.sim.compiled.ok ? this.sim.compiled.meta : null;
  }
  get t() {
    return this.sim.ms;
  }
  fail(text) {
    this.why = text;
    return false;
  }

  // --- Circuit ---
  parts(kind) {
    return this.project.parts.filter(p => p.kind === kind);
  }
  // Net of 'pin 8' written as '8', of 'GND' or '5V', or of 'LED1.A'.
  net(ref, nl = this.nl) {
    const m = /^([\w-]+)\.(\w+)$/.exec(ref);
    if (m) return nl.netOf(m[1], m[2]);
    return nl.netOf('uno', ref === 'GND' ? 'GND1' : ref);
  }
  same(a, b) {
    const nl = this.nl;
    return this.net(a, nl) === this.net(b, nl);
  }
  // All nets that connect to a pin, directly or through resistors.
  reach(ref) {
    const nl = this.nl,
      start = this.net(ref, nl),
      seen = new Set([start]),
      q = [start];
    while (q.length) {
      const n = q.pop();
      if (n !== start && nl.railOf(n)) continue;
      for (const r of this.parts('resistor')) {
        const a = nl.netOf(r.id, 'A'),
          b = nl.netOf(r.id, 'B'),
          m = a === n ? b : b === n ? a : null;
        if (m && !seen.has(m)) {
          seen.add(m);
          q.push(m);
        }
      }
    }
    return seen;
  }
  // The part of this kind on a Uno pin. pins limits the part pins that count.
  at(kind, unoPin, pins) {
    const nl = this.nl,
      r = this.reach(String(unoPin));
    return (
      this.parts(kind).find(p =>
        AS.parts.get(p.kind).pins.some(q => (!pins || pins.includes(q.name)) && r.has(nl.netOf(p.id, q.name)))
      ) || null
    );
  }
  // A part that sits correctly: all legs are in the breadboard, and each leg has its own row.
  seated(kind) {
    const nl = this.nl,
      L = this.parts(kind),
      d = AS.parts.get(kind),
      name = p => AS.Guide.name(kind, p ? p.props : AS.parts.defaults(kind));
    if (!L.length) return this.fail(`Your circuit has no ${kind === 'led' ? 'LED' : name()} yet.`);
    if (d.free) return L[0];
    const inner = new Map((d.internal ? d.internal(L[0].props) : []).map(([a, b]) => [b, a]));
    let why = '';
    for (const p of L) {
      const mine = nl.leads.filter(l => l.part === p.id && nl.byId.get(l.hole.part).kind !== 'uno'),
        rows = new Map();
      if (mine.length < d.pins.length) {
        why = `The legs of the ${name(p)} must be in holes of the breadboard.`;
        continue;
      }
      const bad = mine.some(l => {
        const r = nl.byId.get(l.hole.part),
          s = r.id + AS.geom.strip(r.kind, l.hole.pin),
          n = inner.get(l.pin) || l.pin,
          o = rows.get(s);
        rows.set(s, n);
        return o !== undefined && o !== n;
      });
      if (!bad) return p;
      why = `Two legs of the ${name(p)} are in the same row.`;
    }
    return this.fail(why);
  }
  // An LED from a pin, through a resistor, to GND.
  ledOn(pin) {
    const nl = this.nl,
      up = this.reach(String(pin)),
      gnd = this.reach('GND');
    const led = this.parts('led').find(
      l => up.has(nl.netOf(l.id, 'A')) && (gnd.has(nl.netOf(l.id, 'K')) || nl.netOf(l.id, 'K') === nl.gnd)
    );
    if (!led) {
      if (!this.parts('led').length) return this.fail('There is no LED on the breadboard.');
      if (this.parts('led').some(l => up.has(nl.netOf(l.id, 'K'))))
        return this.fail('The LED is the wrong way around. The long leg (+) goes to the pin side.');
      if (this.parts('led').some(l => up.has(nl.netOf(l.id, 'A'))))
        return this.fail('The short leg (−) of the LED does not reach GND.');
      return this.fail(`Pin ${pin} does not reach the long leg (+) of an LED.`);
    }
    const direct = nl.netOf(led.id, 'A') === this.net(String(pin), nl) && nl.netOf(led.id, 'K') === nl.gnd;
    if (direct) return this.fail('The LED has no resistor.');
    return led;
  }
  // A part between a pin and one supply rail, with a resistor from the pin to the other rail.
  divider(kind, pin) {
    const nl = this.nl,
      mid = this.net(String(pin), nl),
      ends = p => AS.parts.get(p.kind).pins.map(q => nl.netOf(p.id, q.name)),
      rails = k =>
        this.parts(k)
          .map(ends)
          .filter(n => n.includes(mid))
          .flat(),
      a = rails(kind),
      b = rails('resistor');
    return (a.includes(nl.v5) && b.includes(nl.gnd)) || (a.includes(nl.gnd) && b.includes(nl.v5));
  }
  powered(kind, vcc = 'VCC', gnd = 'GND') {
    const nl = this.nl;
    return (
      this.parts(kind).find(p => nl.netOf(p.id, vcc) === nl.v5 && nl.netOf(p.id, gnd) === nl.gnd) ||
      this.fail(`Connect ${vcc} to 5V and ${gnd} to GND.`)
    );
  }
  noErrors() {
    const p = this.sim.problems().find(q => q.severity === 'error');
    return p ? this.fail(p.message) : true;
  }

  // --- Code ---
  calls(name, ...args) {
    const m = this.meta;
    if (!m) return this.fail('The sketch has an error.');
    return (m.calls[name] || []).some(c => args.every((a, i) => a === undefined || c.args[i] === a));
  }
  count(name) {
    const m = this.meta;
    return m ? (m.calls[name] || []).length : 0;
  }
  // True if the sketch reads the EEPROM and writes to it.
  usesEeprom() {
    return this.count('EEPROM.read') > 0 && this.count('EEPROM.write') + this.count('EEPROM.update') > 0;
  }
  uses(word) {
    const m = this.meta;
    return !!(m && m.uses[word]);
  }
  functions(minParams = 0) {
    const m = this.meta;
    return m ? m.declares.function.filter(f => !['setup', 'loop'].includes(f.name) && f.params >= minParams) : [];
  }
  declares(what) {
    const m = this.meta;
    return m ? m.declares[what] : [];
  }

  // --- Run ---
  st(p) {
    p = typeof p === 'string' ? this.project.parts.find(q => q.id === p) : p;
    const P = p && this.sim.part(p.id);
    return P ? P.st : null;
  }
  first(kind) {
    const p = this.parts(kind)[0];
    return p ? this.st(p) : null;
  }
  lit(p, min = 0.12) {
    const s = this.st(p);
    return !!s && s.b > min;
  }
  edges(pin, ms = 3000) {
    // times (ms) of the level changes of a pin
    const out = [],
      tr = this.sim.circuit && this.sim.circuit.pins[pin].trace,
      from = this.sim.us - ms * 1000;
    if (!tr) return out;
    let lv = null;
    tr.each(from, (t, v) => {
      const n = v > 2.5 ? 1 : 0;
      if (lv !== null && n !== lv && t >= from) out.push({ t: t / 1000, v: n });
      lv = n;
    });
    return out;
  }
  period(pin, ms = 3000) {
    const r = this.edges(pin, ms).filter(e => e.v);
    return r.length < 3 ? 0 : (r[r.length - 1].t - r[0].t) / (r.length - 1);
  }
  duty(pin, ms = 40) {
    const e = this.edges(pin, ms),
      now = this.t;
    if (!e.length) {
      const p = this.sim.circuit.pins[pin];
      return p.net.v > 2.5 ? 1 : 0;
    }
    let hi = 0,
      t = now - ms,
      v = 1 - e[0].v;
    for (const x of e) {
      if (v) hi += x.t - t;
      t = x.t;
      v = x.v;
    }
    if (v) hi += now - t;
    return hi / ms;
  }
  lines() {
    return this.sim.serial.split(/\r?\n/).slice(0, -1).map(AS.util.fromBytes);
  }
  nums() {
    return this.lines()
      .map(l => {
        const m = /-?\d+(\.\d+)?/.exec(l);
        return m ? +m[0] : NaN;
      })
      .filter(x => !Number.isNaN(x));
  }
  lastNum() {
    const n = this.nums();
    return n.length ? n[n.length - 1] : NaN;
  }
  mark(k) {
    this.marks.add(k);
    return this;
  }
  has(...k) {
    return k.every(x => this.marks.has(x));
  }
  // Remembers the order of states. Same state two times counts one time.
  seq(name, value) {
    const a = this.data[name] || (this.data[name] = []);
    if (value !== null && a[a.length - 1] !== value) {
      a.push(value);
      if (a.length > 60) a.shift();
    }
    return a;
  }
  // True after the PWM of a pin moved 8 small steps in one direction. dir is 1 (up) or -1 (down).
  ramp(pin, dir) {
    const d = this.duty(pin, 30.6),
      k = 'ramp' + pin + dir,
      r = this.data[k] || (this.data[k] = { v: d, n: 0, best: 0 }),
      s = (d - r.v) * dir;
    if (Math.abs(s) >= 0.04) {
      r.n = s > 0 && s < 0.2 ? r.n + 1 : 0;
      r.best = Math.max(r.best, r.n);
      r.v = d;
    }
    return r.best >= 8;
  }
  // How long a condition is true without a break, in milliseconds.
  held(name, on) {
    const d = this.data;
    if (!on) {
      d[name] = null;
      return 0;
    }
    if (d[name] == null) d[name] = this.t;
    return this.t - d[name];
  }
  // The value, or null while it changes. LEDs need some milliseconds to change.
  stable(name, value, ms = 80) {
    const d = this.data,
      k = '~' + name;
    if (!d[k] || d[k].v !== value) d[k] = { v: value, t: this.t };
    return this.t - d[k].t >= ms ? value : null;
  }
  lcdRow(r) {
    const p = this.parts('lcd')[0],
      P = p && this.sim.part(p.id);
    return P && P.st.light && P.st.pow ? P.def.row(P, r) : '';
  }
};

AS.lessons = AS.lessons || [];
// An entry with the same id replaces the old one. The dev server loads a changed file again.
AS.listPut = (list, x) => {
  const i = list.findIndex(o => o.id === x.id);
  if (i < 0) list.push(x);
  else list[i] = x;
  return x;
};
AS.lesson = l => AS.listPut(AS.lessons, l);

// The large projects. A project has stages with the same shape as the steps of a lesson, so AS.LessonRun runs them.
// It is a different list than AS.lessons, so the lessons and their numbers stay the same.
AS.projects = AS.projects || [];
AS.PROJECT_LEVELS = { 1: 'Maker', 2: 'Builder', 3: 'Inventor', 4: 'Engineer' };
AS.project = p => {
  for (const s of p.steps) s.quiet = true;
  return AS.listPut(AS.projects, p);
};
// The lesson, challenge, example or project of a place { type, id }, and its first circuit and sketch.
AS.itemOf = ({ type, id }) => {
  const lists = { lesson: AS.lessons, challenge: AS.challenges, example: AS.examples, build: AS.projects };
  return (typeof type === 'string' && Object.hasOwn(lists, type) && lists[type].find(q => q.id === id)) || null;
};
AS.startOf = item => (!item ? AS.newProject() : item.start ? item.start() : item.make());
// The parts of a project: [{ kind, name, count }]. A note is not a part.
AS.partsOf = project => {
  const by = new Map();
  for (const { kind } of project.parts) {
    if (kind === 'note') continue;
    const p = by.get(kind) || { kind, name: AS.parts.get(kind).name, count: 0 };
    by.set(kind, p);
    p.count++;
  }
  return [...by.values()];
};
// True for a step that shows its marks only after a click: a challenge, or a stage of a project.
AS.quiet = s => !!s && (s.id === 'challenge' || !!s.quiet);

// Follows the steps of one lesson. The screen and the tests both use this class.
AS.LessonRun = class {
  constructor(lesson, sim, done) {
    this.lesson = lesson;
    this.sim = sim;
    this.h = new AS.Checks(sim);
    this.done = new Set(done || []);
    this.why = {};
  }
  get all() {
    return this.lesson.steps.concat(
      this.lesson.challenge ? [Object.assign({ id: 'challenge' }, this.lesson.challenge)] : []
    );
  }
  // The step that the learner does now.
  current() {
    return this.all.find(s => !this.done.has(s.id)) || null;
  }
  // Checks the current step. Returns the ids of the steps that are now complete.
  poll() {
    const out = [];
    for (let s = this.current(); s; s = this.current()) {
      if (s.check) {
        const running = this.sim.state === 'running' || this.sim.state === 'paused';
        if (s.run && !running) break;
        let r = false;
        this.h.why = '';
        try {
          r = s.check(this.h);
        } catch (e) {
          r = false;
          this.error = e;
        }
        this.why[s.id] = r ? '' : this.h.why;
        if (!r) break;
      } else break;
      this.done.add(s.id);
      out.push(s.id);
      this.h.resetRun();
      if (s.run) break;
    }
    return out;
  }
};
