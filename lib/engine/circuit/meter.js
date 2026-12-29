// The multimeter. It is a tool, not a part: the project never contains it.
// With power it adds one element to the live circuit. Without power it measures a separate circuit with its own source.
import AS from '../../as.js';

const TICK = 2000,
  CYCLE = 1e6 / 3,
  WINDOW = 300000,
  FUSE_TIME = 10000,
  COUNTS = 1999,
  V_LOAD = 1e7,
  OHM_R = 1000,
  DIODE_MAX = 3.5,
  BEEP = 50;

// Each range: the unit, the size of the unit and the decimals.
const VOLTS = [
    ['V', 1, 3],
    ['V', 1, 2],
    ['V', 1, 1]
  ],
  OHMS = [
    ['Ω', 1, 1],
    ['kΩ', 1e3, 3],
    ['kΩ', 1e3, 2],
    ['kΩ', 1e3, 1],
    ['MΩ', 1e6, 3],
    ['MΩ', 1e6, 2]
  ],
  OHM_SOURCE = [{ t: 'V', v: 1, r: OHM_R }],
  DIODE_SOURCE = [
    { t: 'V', v: 1000, r: 1e6 },
    { t: 'D', vf: DIODE_MAX, rs: 1 }
  ];

const load = r => [{ t: 'R', r }];

AS.DIALS = {
  vdc: { name: 'V DC', about: 'DC voltage between two points', els: load(V_LOAD), gain: V_LOAD, ranges: VOLTS },
  vac: {
    name: 'V AC',
    about: 'AC voltage without its DC part',
    els: load(V_LOAD),
    gain: V_LOAD,
    ranges: VOLTS,
    ac: true
  },
  ma: {
    name: 'mA',
    about: 'Current up to 200 mA',
    els: load(1),
    gain: 1,
    fuse: 0.2,
    ranges: [
      ['mA', 1e-3, 3],
      ['mA', 1e-3, 2],
      ['mA', 1e-3, 1]
    ]
  },
  a10: {
    name: '10 A',
    about: 'Current up to 10 A',
    els: load(0.01),
    gain: 1,
    fuse: 10,
    ranges: [
      ['A', 1, 3],
      ['A', 1, 2]
    ]
  },
  ohm: { name: 'Ω', about: 'Resistance', els: OHM_SOURCE, dead: true, ranges: OHMS },
  beep: { name: 'Beep', about: 'Continuity: a sound below 50 Ω', els: OHM_SOURCE, dead: true, ranges: OHMS },
  diode: { name: 'Diode', about: 'Forward voltage of a diode or an LED', els: DIODE_SOURCE, dead: true, ranges: VOLTS }
};

const hasPoint = (project, e) => {
  const p = e && project.parts.find(q => q.id === e.part);
  return !!p && !!AS.geom.pinPos(p, e.pin);
};

AS.Meter = class {
  constructor(dial = 'vdc') {
    this.dial = dial;
    this.probes = [null, null]; // red, black (COM)
    this.wire = null;
    this.turned = false; // In a wire, red is at the end "a". Turned puts red at the end "b".
    this.blown = new Set();
    this.begin(0);
  }
  get mode() {
    return AS.DIALS[this.dial];
  }

  // ---------- Connections ----------
  setDial(dial) {
    this.dial = dial;
    if (!this.mode.fuse) this.wire = null;
  }
  setProbe(i, point) {
    this.probes[i] = point && { part: point.part, pin: point.pin };
    this.wire = null;
  }
  setWire(id) {
    this.wire = id;
    this.turned = false;
    this.probes = [null, null];
  }
  swap() {
    if (this.wire) this.turned = !this.turned;
    else this.probes.reverse();
  }
  newFuse() {
    this.blown.delete(this.dial);
  }
  /** Removes a probe if its part is gone, and the wire if it is gone. */
  prune(project) {
    this.probes = this.probes.map(e => (hasPoint(project, e) ? e : null));
    if (this.wire && !project.wires.some(w => w.id === this.wire)) this.wire = null;
  }
  /** What the meter adds to the circuit: { red, com, els, open }. "open" is the wire that it interrupts. */
  lead(project) {
    const w = this.wire && project.wires.find(q => q.id === this.wire),
      [red, com] = !this.wire ? this.probes : !w ? [] : this.turned ? [w.b, w.a] : [w.a, w.b];
    if (!hasPoint(project, red) || !hasPoint(project, com)) return null;
    return { red, com, open: w ? w.id : null, els: this.blown.has(this.dial) ? load(Infinity) : this.mode.els };
  }

  // ---------- Measurement with power ----------
  begin(t) {
    this.start = t;
    this.value = null;
    this.over = 0;
    this.last = null;
    this.clear();
  }
  clear() {
    this.sum = this.squares = this.time = this.unknown = 0;
  }
  /** The solver calls this for each piece of time with a constant current i. */
  add(i, dt, unknown) {
    this.sum += i * dt;
    this.squares += i * i * dt;
    this.time += dt;
    if (unknown) this.unknown += dt;
  }
  /** Each 2 ms. True if the fuse opens now. */
  tick(q, t) {
    const { fuse } = this.mode,
      was = this.last;
    this.last = { q, t };
    if (fuse && was && !this.blown.has(this.dial)) {
      this.over = Math.abs(q - was.q) > fuse * (t - was.t) ? this.over + t - was.t : 0;
      if (this.over >= FUSE_TIME) {
        this.blown.add(this.dial);
        return true;
      }
    }
    const age = t - this.start;
    if (age >= CYCLE) {
      this.value = this.result();
      this.start += CYCLE;
      this.clear();
    } else if (age <= CYCLE - WINDOW) this.clear();
    return false;
  }
  result() {
    const { gain, ac, fuse } = this.mode,
      mean = this.sum / this.time;
    if (!fuse && this.unknown > this.time / 100) return { unknown: true };
    return { v: gain * (ac ? Math.sqrt(Math.max(0, this.squares / this.time - mean * mean)) : mean) };
  }

  // ---------- Measurement without power ----------
  measure(project, held = new Set()) {
    const c = new AS.Circuit(project, { dead: true, meter: this, held, at() {}, now: () => 0, problem() {} }),
      v = c.probe.a.v;
    if (this.dial === 'diode') return v > DIODE_MAX - 0.01 ? Infinity : v;
    return v >= 1 ? Infinity : (v * OHM_R) / (1 - v);
  }

  // ---------- Display ----------
  static format(v, ranges) {
    for (const [unit, size, digits] of ranges) {
      const n = Math.round((v / size) * 10 ** digits);
      if (Math.abs(n) <= COUNTS) return { text: ((n || 0) / 10 ** digits).toFixed(digits), unit };
    }
    return { text: 'OL', unit: ranges.at(-1)[0], ol: true };
  }
  /** The display now: { state, text, unit }. The state "ok" has a measured value. All other states have a reason. */
  read(sim) {
    const { dead, ranges } = this.mode,
      show = (state, text = '- - -') => ({ state, text, unit: ranges[0][0] }),
      idle = sim.state === 'idle';
    if (this.blown.has(this.dial)) return show('fuse', '0.00');
    if (!this.lead(sim.project)) return show('open');
    if (dead && !idle) return show('stop');
    if (!dead && idle) return show('run');
    if (dead) {
      const v = this.measure(sim.project, sim.held),
        r = AS.Meter.format(v, ranges);
      return { state: r.ol ? 'ol' : 'ok', v, beep: this.dial === 'beep' && v < BEEP, ...r };
    }
    if (!this.value) return show(sim.state === 'running' ? 'wait' : 'paused');
    if (this.value.unknown) return show('unknown');
    const r = AS.Meter.format(this.value.v, ranges);
    return { state: r.ol ? 'ol' : 'ok', v: this.value.v, ...r };
  }
};
AS.Meter.TICK = TICK;
