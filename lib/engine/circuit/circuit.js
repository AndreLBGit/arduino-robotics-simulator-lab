// The electrical simulation: finds the nets, then calculates voltage and current with nodal analysis.
// 5V, 3.3V and GND have a fixed voltage. This splits the circuit into small islands that are fast to solve.
import AS from '../../as.js';

AS.LIMITS = {
  pinWarn: 0.02,
  pinMax: 0.04,
  pinSum: 0.2,
  usb: 0.45,
  reg3v3: 0.05,
  ledWarn: 0.0205,
  ledBurn: 0.03,
  ledPeak: 0.1,
  resistorW: 0.25,
  npnMax: 0.6
};

// Nets only. The lessons and the drawing also use this without a running circuit.
// openWire: the id of a wire that a multimeter interrupts.
AS.netlist = function (project, openWire) {
  const G = AS.geom,
    parent = new Map();
  const find = a => {
    let r = a;
    while (parent.get(r) !== undefined && parent.get(r) !== r) r = parent.get(r);
    while (a !== r) {
      const n = parent.get(a);
      parent.set(a, r);
      a = n;
    }
    return r;
  };
  const add = a => {
    if (!parent.has(a)) parent.set(a, a);
    return a;
  };
  const union = (a, b) => {
    a = find(add(a));
    b = find(add(b));
    if (a !== b) parent.set(a, b);
  };
  const byId = new Map(project.parts.map(p => [p.id, p]));
  const key = (partId, pin) => {
    const p = byId.get(partId);
    return partId + '.' + (p ? G.strip(p.kind, pin) : pin);
  };
  const holes = G.holeMap(project),
    leads = G.leads(project, holes);
  for (const p of project.parts) {
    if (G.isSocket(p.kind)) {
      if (p.kind === 'uno') for (const q of G.SOCKETS.uno) add(key(p.id, q.name));
      continue;
    }
    const d = AS.parts.get(p.kind);
    for (const q of d.pins) add(p.id + '.' + q.name);
    if (d.internal) for (const [a, b] of d.internal(p.props)) union(p.id + '.' + a, p.id + '.' + b);
  }
  for (const l of leads) union(l.part + '.' + l.pin, key(l.hole.part, l.hole.pin));
  for (const w of project.wires)
    if (w.id !== openWire && byId.has(w.a.part) && byId.has(w.b.part))
      union(key(w.a.part, w.a.pin), key(w.b.part, w.b.pin));
  const uno = project.parts.find(p => p.kind === 'uno');
  const rail = n => (uno ? find(add(uno.id + '.' + n)) : '#' + n);
  const v5 = rail('5V'),
    v3 = rail('3V3'),
    gnd = rail('GND');
  return {
    netOf(partId, pin) {
      const k = key(partId, pin);
      return parent.has(k) ? find(k) : k;
    },
    railOf(net) {
      return net === gnd ? 'GND' : net === v5 ? '5V' : net === v3 ? '3V3' : null;
    },
    v5,
    v3,
    gnd,
    leads,
    holes,
    byId,
    uno,
    shorts: [v5 === gnd && '5V', v3 === gnd && '3V3', v5 === v3 && v5 !== gnd && '5V-3V3'].filter(Boolean)
  };
};

// The fields that connect an element to its nets. A rebuild makes them again.
const LINKS = new Set(['a', 'b', 'c', 'e', 'P', 'isl', 'j']);
const copyState = (e, was) => {
  for (const k in was) if (!LINKS.has(k)) e[k] = was[k];
};

AS.Circuit = class {
  // env: { at(t, fn), problem(code, x), seed, meter, dead, held }
  // dead: the circuit has no power. Only the multimeter then supplies a current. held: the ids of the pressed buttons.
  constructor(project, env) {
    this.env = env;
    this.meter = env.meter || null;
    this.leak = env.dead ? 1e-12 : 1e-9;
    this.rng = AS.util.rng(env.seed || 1);
    this.P = new Map();
    this.pins = Array.from({ length: 20 }, (_, i) => ({
      i,
      mode: 0,
      val: 0,
      wave: null,
      level: 0,
      noise: 300 + i * 11,
      noiseT: 0,
      el: null,
      cb: null,
      trace: null,
      ma: 0,
      over: 0,
      wrote: false
    }));
    this.queue = [];
    this.busy = false;
    this.gen = 0;
    this.rails = { '5V': 0, '3V3': 0 };
    this.volts = { GND: 0, '5V': 5, '3V3': 3.3 };
    this.build(project, 0);
  }

  // ---------- Build ----------
  // same: the project did not change, so each element keeps its state.
  build(project, t, same) {
    const dead = !!this.env.dead,
      lead = this.meter && !!this.meter.mode.dead === dead ? this.meter.lead(project) : null,
      nl = (this.nl = AS.netlist(project, lead ? lead.open : undefined));
    this.project = project;
    this.gen++;
    this.queue.length = 0;
    const nets = new Map();
    const net = k => {
      let n = nets.get(k);
      if (!n) nets.set(k, (n = { k, rail: dead ? null : nl.railOf(k), v: 0, isl: null, ix: -1 }));
      if (n.rail) n.v = this.volts[n.rail];
      return n;
    };
    const gnd = (this.gndNet = net(dead ? nl.netOf(lead.com.part, lead.com.pin) : nl.gnd));
    gnd.rail = 'GND';
    gnd.v = 0;
    const els = [],
      old = this.P;
    this.P = new Map();
    // Uno pins
    const u = nl.uno;
    for (const p of this.pins) {
      const name = p.i < 14 ? String(p.i) : 'A' + (p.i - 14);
      p.net = net(u ? nl.netOf(u.id, name) : '#pin' + p.i);
      const e = p.el;
      p.el = { id: 'pin' + p.i, t: 'V', a: p.net, b: gnd, v: 0, r: Infinity, code: 0, q: 0, uno: p, keyed: true };
      if (e) {
        p.el.v = e.v;
        p.el.r = e.r;
        p.el.code = e.code;
        if (same) p.el.q = p.el.lq = e.q;
      }
      els.push(p.el);
    }
    // Parts
    for (const part of project.parts) {
      if (AS.geom.isSocket(part.kind)) continue;
      const def = AS.parts.get(part.kind),
        was = old.get(part.id);
      const P = { id: part.id, kind: part.kind, def, props: part.props, part, net: {}, el: {}, lv: {}, cur: {} };
      P.st = was && was.kind === part.kind ? was.st : def.init ? def.init(part.props, this, part.id) : {};
      if (was && was.kind === part.kind) P.lv = was.lv;
      if (dead && this.env.held.has(part.id)) P.st.down = true;
      if (was && same) P.cur = was.cur;
      for (const q of def.pins) P.net[q.name] = net(nl.netOf(part.id, q.name));
      for (const s of def.els ? def.els(part.props, P.st) : []) {
        const e = Object.assign({ q: 0 }, s, { P });
        for (const k of ['a', 'b', 'c', 'e']) if (typeof e[k] === 'string') e[k] = P.net[e[k]];
        if (e.t === 'V' && !s.b) e.b = P.net.GND || gnd;
        if (same && was) copyState(e, was.el[s.id]);
        if (dead) AS.Circuit.powerOff(e);
        P.el[s.id] = e;
        els.push(e);
      }
      P.api = this.makeApi(P);
      this.P.set(part.id, P);
    }
    this.probe = null;
    if (lead) {
      const [a, b] = [lead.red, lead.com].map(x => net(nl.netOf(x.part, x.pin))),
        list = lead.els.map(x => ({ id: 'meter', q: 0, ...x, a, b }));
      this.probe = list[0];
      els.push(...list);
    }
    // Islands: groups of nets that are connected through parts.
    const up = new Map();
    const root = n => {
      while (up.has(n)) n = up.get(n);
      return n;
    };
    const ends = e => (e.t === 'Q' ? [e.c, e.b, e.e] : [e.a, e.b]);
    for (const e of els) {
      const f = ends(e)
        .filter(n => !n.rail)
        .map(root);
      for (let i = 1; i < f.length; i++) {
        const a = root(f[0]),
          b = root(f[i]);
        if (a !== b) up.set(a, b);
      }
    }
    const isl = new Map();
    this.islands = [];
    const make = () => {
      const i = {
        els: [],
        nets: [],
        n: 0,
        watch: [],
        uno: [],
        cache: new Map(),
        hasC: false,
        probe: null,
        keyEls: [],
        sol: null,
        tq: t,
        tc: t,
        tick: false,
        gen: this.gen,
        q: false,
        cacheable: true
      };
      this.islands.push(i);
      return i;
    };
    for (const e of els) {
      const free = ends(e).find(n => !n.rail);
      let i;
      if (free) {
        const r = root(free);
        i = isl.get(r);
        if (!i) isl.set(r, (i = make()));
      } else i = make();
      e.isl = i;
      e.j = i.els.length;
      i.els.push(e);
      if (e === this.probe) i.probe = e;
      if (e.t === 'C') {
        i.hasC = true;
        if (e.vc === undefined) e.vc = e.P.st.vc || 0;
      }
      if (e.keyed || e.t === 'SW') i.keyEls.push(e);
      for (const n of ends(e))
        if (!n.rail && n.ix < 0) {
          n.ix = i.n++;
          n.isl = i;
          i.nets.push(n);
        }
    }
    for (const i of this.islands) {
      i.x = new Float64Array(i.n);
      i.G = new Float64Array(i.n * (i.n + 1));
      if (i.keyEls.length > 16) i.cacheable = false;
    }
    for (const p of this.pins)
      if (p.net.isl) p.net.isl.uno.push(p);
      else p.fixed = true;
    for (const P of this.P.values()) {
      if (P.def.setup) P.def.setup(P, P.api);
      for (const name of P.def.inputs || []) {
        const n = P.net[name],
          w = { P, name, net: n };
        if (P.lv[name] === undefined) P.lv[name] = 0;
        if (n.isl) n.isl.watch.push(w);
        else (this.fixedWatch || (this.fixedWatch = [])).push(w);
      }
    }
    this.els = els;
    const fw = this.fixedWatch || [];
    this.fixedWatch = null;
    this.busy = true;
    for (const i of this.islands) {
      i.q = true;
      this.queue.push(i);
    }
    this.busy = false;
    this.settle(t);
    for (const w of fw) this.checkLevel(w, w.net.v, false, t);
    this.settle(t);
    for (const P of this.P.values()) {
      if (P.def.apply) P.def.apply(P, P.api, t);
      if (P.def.tick) this.startTick(P, t);
    }
    this.scheduleHouse(t);
    if (this.meter) this.startMeter(t);
  }
  /** Connects, changes or removes the multimeter during a run. */
  connect(meter, t) {
    for (const i of this.islands) this.flush(i, t);
    this.meter = meter;
    this.build(this.project, t, true);
  }
  startMeter(t) {
    const gen = this.gen,
      { meter, probe } = this;
    meter.begin(t);
    if (!probe) return;
    const f = at => {
      if (gen !== this.gen) return;
      this.flush(probe.isl, at);
      if (meter.tick(probe.q, at)) this.change(probe, { r: Infinity }, at);
      this.env.at(at + AS.Meter.TICK, f);
    };
    this.env.at(t + AS.Meter.TICK, f);
  }
  // Without power, a source is only its resistance. A battery is not in the circuit, and a capacitor is open.
  static powerOff(e) {
    if (e.t === 'V' && e.v === 0 && e.r !== Infinity) e.t = 'R';
    else if (e.t === 'V' || e.t === 'C') e.t = 'none';
  }
  // True if two nets are one connection. The current input of the multimeter also connects them.
  joined(a, b) {
    const m = this.probe;
    return a === b || (!!m && m.r <= 1 && ((m.a === a && m.b === b) || (m.a === b && m.b === a)));
  }
  startTick(P, t) {
    const gen = this.gen,
      us = P.def.tickUs || 1000;
    const f = at => {
      if (gen !== this.gen) return;
      P.def.tick(P, P.api, at, us);
      this.env.at(at + us, f);
    };
    this.env.at(t + us, f);
  }
  scheduleHouse(t) {
    const gen = this.gen,
      us = 10200; // This time is 5 full PWM periods, so averages do not flicker.
    const f = at => {
      if (gen !== this.gen) return;
      this.house(at);
      this.env.at(at + us, f);
    };
    this.houseT = t;
    this.env.at(t + us, f);
  }

  makeApi(P) {
    const c = this;
    return {
      get t() {
        return c.env.now();
      },
      rng: () => c.rng(),
      at: (t, fn) => {
        const gen = c.gen;
        c.env.at(t, x => {
          const Q = c.P.get(P.id);
          if (Q && Q.st === P.st) fn(x, Q, Q.api);
          void gen;
        });
      },
      v: pin => P.net[pin].v,
      in: pin => P.lv[pin],
      floating: pin => c.isFloating(P.net[pin]),
      powered: (vcc = 'VCC', gnd = 'GND', min = 4.4) =>
        !c.isFloating(P.net[vcc]) && !c.isFloating(P.net[gnd]) && P.net[vcc].v - P.net[gnd].v >= min,
      // Average current through an element since the last call with the same cursor.
      avg(id, cursor = 'house') {
        const e = P.el[id],
          t = c.env.now(),
          k = cursor + id,
          last = P.cur[k];
        c.flush(e.isl, t);
        P.cur[k] = { q: e.q, t };
        if (!last || t <= last.t) return e.isl.sol ? e.isl.sol.i[e.j] : 0;
        return (e.q - last.q) / (t - last.t);
      },
      change(id, values, t) {
        c.change(P.el[id], values, t === undefined ? c.env.now() : t);
      },
      // Sets a digital output of the part. null = not driven.
      out(id, level, t, vhigh = 5, r = 60) {
        const e = P.el[id],
          code = level === null ? 0 : level ? 2 : 1;
        if (e.code === code && e.vh === vhigh) return;
        const el = { code, r: level === null ? Infinity : r, v: level ? vhigh : 0 };
        if (e.vh !== vhigh) {
          e.vh = vhigh;
          e.isl.cache.clear();
        }
        c.change(e, el, t === undefined ? c.env.now() : t);
      },
      problem: (code, x) => c.env.problem(code, Object.assign({ part: P.id }, x)),
      unoPin: pin => {
        const n = P.net[pin];
        return c.pins.find(p => c.joined(p.net, n)) || null;
      },
      circuit: c
    };
  }

  // ---------- Changes ----------
  change(e, values, t) {
    let same = true;
    for (const k in values)
      if (e[k] !== values[k]) {
        same = false;
        break;
      }
    if (same) return;
    if (e.isl.hasC) this.capAdvance(e.isl, t);
    const keyed = e.keyed || e.t === 'SW';
    let clear = false;
    for (const k in values)
      if (e[k] !== values[k]) {
        if (!keyed) clear = true;
        e[k] = values[k];
      }
    if (clear) e.isl.cache.clear();
    if (!e.isl.q) {
      e.isl.q = true;
      this.queue.push(e.isl);
    }
    this.settle(t);
  }
  settle(t) {
    if (this.busy) return;
    this.busy = true;
    let n = 0;
    while (this.queue.length) {
      const i = this.queue.shift();
      i.q = false;
      this.solve(i, t);
      if (++n > 500) {
        this.env.problem('P_SOLVER', {});
        for (const q of this.queue) q.q = false;
        this.queue.length = 0;
      }
    }
    this.busy = false;
  }
  flush(i, t) {
    if (i.hasC) this.capAdvance(i, t);
    else this.acc(i, t);
  }
  acc(i, t) {
    const dt = t - i.tq;
    if (dt > 0) {
      const s = i.sol;
      if (s) for (let j = 0; j < i.els.length; j++) i.els[j].q += s.i[j] * dt;
      if (s && i.probe) this.record(i.probe, s, dt);
      i.tq = t;
    }
  }

  record(e, sol, dt) {
    const floats = n => !n.rail && !!sol.fl[n.ix];
    this.meter.add(sol.i[e.j], dt, !sol.path && (floats(e.a) || floats(e.b)));
  }

  // ---------- Solver ----------
  solve(i, t) {
    if (!i.hasC) this.acc(i, t);
    else this.capAdvance(i, t);
    let sol = null,
      key = 0;
    const cache = i.cacheable && !i.hasC;
    if (cache) {
      for (const e of i.keyEls) key = key * 4 + (e.t === 'SW' ? (e.closed ? 1 : 0) : e.code);
      sol = i.cache.get(key);
    }
    if (!sol) {
      sol = this.raw(i, 1e-9);
      if (cache) {
        if (i.cache.size > 4000) i.cache.clear();
        i.cache.set(key, sol);
      }
    }
    i.sol = sol;
    this.publish(i, sol, t);
  }
  publish(i, sol, t) {
    for (let k = 0; k < i.n; k++) i.nets[k].v = sol.x[k];
    for (const p of i.uno) {
      const v = p.net.v,
        fl = sol.fl[p.net.ix];
      if (p.trace) p.trace.push(t, v);
      if (!fl) {
        const lv = v >= 3 ? 1 : v <= 1.5 ? 0 : p.level;
        if (lv !== p.level) {
          p.level = lv;
          if (p.cb) p.cb(lv, t);
          if (p.ir) p.ir(lv, t);
        }
      }
    }
    for (const w of i.watch) this.checkLevel(w, w.net.v, sol.fl[w.net.ix], t);
  }
  checkLevel(w, v, fl, t) {
    const was = w.P.lv[w.name],
      lv = fl ? 0 : v >= 3 ? 1 : v <= 1.5 ? 0 : was;
    if (lv !== was) {
      w.P.lv[w.name] = lv;
      w.P.def.input(w.P, w.P.api, w.name, lv, t);
    }
  }

  // Solves one island. dt (seconds) is the time step for capacitors.
  raw(i, dt) {
    const n = i.n,
      els = i.els,
      G = i.G,
      w = n + 1;
    const x = new Float64Array(n);
    const V = net => (net.ix >= 0 && !net.rail ? x[net.ix] : net.v);
    const cond = (a, b, g) => {
      if (!a.rail) {
        const r = a.ix * w;
        G[r + a.ix] += g;
        if (!b.rail) G[r + b.ix] -= g;
        else G[r + n] += g * b.v;
      }
      if (!b.rail) {
        const r = b.ix * w;
        G[r + b.ix] += g;
        if (!a.rail) G[r + a.ix] -= g;
        else G[r + n] += g * a.v;
      }
    };
    const src = (a, b, c) => {
      if (!a.rail) G[a.ix * w + n] += c;
      if (!b.rail) G[b.ix * w + n] -= c;
    };
    let flips = 0;
    for (let iter = 0; iter < 60; iter++) {
      if (n) {
        G.fill(0);
        for (let k = 0; k < n; k++) G[k * w + k] = this.leak;
        for (const e of els)
          switch (e.t) {
            case 'R':
              cond(e.a, e.b, 1 / e.r);
              break;
            case 'SW':
              if (e.closed) cond(e.a, e.b, 20);
              break;
            case 'V':
              if (e.r !== Infinity) {
                const g = 1 / e.r;
                cond(e.a, e.b, g);
                src(e.a, e.b, e.v * g);
              }
              break;
            case 'D':
              if (e.on && !e.open) {
                const g = 1 / e.rs;
                cond(e.a, e.b, g);
                src(e.a, e.b, e.vf * g);
              }
              break;
            case 'C': {
              const g = e.f / dt;
              cond(e.a, e.b, g);
              src(e.a, e.b, e.vc * g);
              break;
            }
            case 'Q': {
              if (!e.on) break;
              const g = 1 / 50;
              cond(e.b, e.e, g);
              src(e.b, e.e, 0.65 * g);
              if (e.on === 2) {
                cond(e.c, e.e, 0.5);
                src(e.c, e.e, 0.1);
              } else if (e.on === 1) {
                // active: the collector current is beta times the base current
                const m = e.beta * g,
                  cu = 0.65 * m;
                const vccs = (row, s) => {
                  if (row.rail) return;
                  const r = row.ix * w;
                  if (!e.b.rail) G[r + e.b.ix] += s * m;
                  else G[r + n] -= s * m * e.b.v;
                  if (!e.e.rail) G[r + e.e.ix] -= s * m;
                  else G[r + n] += s * m * e.e.v;
                  G[r + n] += s * cu;
                };
                vccs(e.c, 1);
                vccs(e.e, -1);
              }
              break;
            }
          }
        this.gauss(G, n, x);
      }
      // Check each diode and transistor. Change the state of the parts that do not agree.
      let worst = null,
        size = 0;
      const list = [];
      for (const e of els) {
        let to,
          d = 0;
        if (e.t === 'D') {
          const v = V(e.a) - V(e.b) - e.vf;
          if (e.on && v < -1e-9) {
            to = 0;
            d = -v;
          } else if (!e.on && !e.open && v > 1e-6) {
            to = 1;
            d = v;
          }
        } else if (e.t === 'Q') {
          const vbe = V(e.b) - V(e.e) - 0.65,
            vce = V(e.c) - V(e.e) - 0.2;
          if (!e.on) {
            if (vbe > 1e-6) {
              to = flips > 20 ? 1 : 2; // An open emitter changes between off and saturated without end.
              d = vbe;
            }
          } else if (vbe < -1e-9) {
            to = 0;
            d = -vbe;
          } else if (e.on === 2) {
            if (vce < -1e-6) {
              to = 3;
              d = -vce;
            } else if (vce / 2 > (e.beta * vbe) / 50 + 1e-9) {
              to = 1;
              d = vce;
            }
          } else if (e.on === 1) {
            if (vce / 2 < (e.beta * vbe) / 50 - 1e-9) {
              to = 2;
              d = Math.abs(vce) + vbe;
            }
          } else if (vce > 1e-6) {
            to = 2;
            d = vce;
          }
        }
        if (d > 0) {
          list.push(e, to);
          if (d > size) {
            size = d;
            worst = [e, to];
          }
        }
      }
      if (!worst) {
        flips = -1;
        break;
      }
      if (++flips < 10) for (let k = 0; k < list.length; k += 2) list[k].on = list[k + 1];
      else worst[0].on = worst[1];
    }
    if (flips >= 0) this.env.problem('P_SOLVER', {});
    // Currents
    const cur = new Float64Array(els.length);
    let i5 = 0,
      i3 = 0;
    for (let j = 0; j < els.length; j++) {
      const e = els[j];
      let c = 0;
      if (e.t === 'Q') {
        const ib = e.on ? (V(e.b) - V(e.e) - 0.65) / 50 : 0;
        c = e.on === 1 ? e.beta * ib : e.on === 2 ? (V(e.c) - V(e.e) - 0.2) / 2 : 0;
        if (e.c.rail === '5V') i5 += c;
        if (e.b.rail === '5V') i5 += ib;
      } else {
        const v = V(e.a) - V(e.b);
        if (e.t === 'R') c = v / e.r;
        else if (e.t === 'SW') c = e.closed ? v * 20 : 0;
        else if (e.t === 'D') c = e.on && !e.open ? (v - e.vf) / e.rs : 0;
        else if (e.t === 'C') c = (e.f / dt) * (v - e.vc);
        else if (e.t === 'V') c = e.r === Infinity ? 0 : (e.v - v) / e.r;
        const s = e.t === 'V' ? -1 : 1;
        if (e.uno) {
          if (e.code === 3 || e.code === 1) i5 += Math.max(0, c);
        } else if (e !== this.probe || Math.abs(c) <= (this.meter.mode.fuse || Infinity)) {
          // A fuse opens before the supply sees the short circuit.
          if (e.a.rail === '5V') i5 += s * c;
          if (e.b.rail === '5V') i5 -= s * c;
          if (e.a.rail === '3V3') i3 += s * c;
          if (e.b.rail === '3V3') i3 -= s * c;
        }
      }
      cur[j] = c;
    }
    return { x, i: cur, fl: this.findFloating(i, dt), path: !!i.probe && this.hasPath(i), i5, i3 };
  }
  gauss(A, n, x) {
    const w = n + 1;
    for (let c = 0; c < n; c++) {
      let p = c,
        m = Math.abs(A[c * w + c]);
      for (let r = c + 1; r < n; r++) {
        const v = Math.abs(A[r * w + c]);
        if (v > m) {
          m = v;
          p = r;
        }
      }
      if (p !== c)
        for (let k = c; k < w; k++) {
          const q = A[c * w + k];
          A[c * w + k] = A[p * w + k];
          A[p * w + k] = q;
        }
      const d = A[c * w + c];
      if (d === 0) continue;
      for (let r = c + 1; r < n; r++) {
        const f = A[r * w + c] / d;
        if (f) for (let k = c; k < w; k++) A[r * w + k] -= f * A[c * w + k];
      }
    }
    for (let r = n - 1; r >= 0; r--) {
      let s = A[r * w + n];
      for (let k = r + 1; k < n; k++) s -= A[r * w + k] * x[k];
      const d = A[r * w + r];
      x[r] = d ? s / d : 0;
    }
  }
  // A net floats when no current path goes to a rail.
  findFloating(i) {
    const fl = new Uint8Array(i.n).fill(1);
    if (!i.n) return fl;
    const known = n => n.rail || !fl[n.ix];
    for (let again = true; again;) {
      again = false;
      const link = (a, b) => {
        const ka = known(a),
          kb = known(b);
        if (ka && !kb) {
          fl[b.ix] = 0;
          again = true;
        } else if (kb && !ka) {
          fl[a.ix] = 0;
          again = true;
        }
      };
      for (const e of i.els) this.eachLink(e, link);
    }
    return fl;
  }
  // Calls link(a, b) for each two nets that this element connects now.
  eachLink(e, link) {
    switch (e.t) {
      case 'R':
        if (e.r < 5e6) link(e.a, e.b);
        break;
      case 'SW':
        if (e.closed) link(e.a, e.b);
        break;
      case 'V':
        if (e.r !== Infinity) link(e.a, e.b);
        break;
      case 'D':
        if (e.on && !e.open) link(e.a, e.b);
        break;
      case 'C':
        link(e.a, e.b);
        break;
      case 'Q':
        if (e.on) {
          link(e.b, e.e);
          link(e.c, e.e);
        }
        break;
    }
  }
  // True if parts, without the multimeter, connect its two probes. The voltage between them is then known.
  hasPath(i) {
    const node = n => (n.rail ? 'rail' : n),
      seen = new Set([node(i.probe.a)]),
      end = node(i.probe.b);
    let size;
    const link = (a, b) => {
      a = node(a);
      b = node(b);
      if (seen.has(a)) seen.add(b);
      else if (seen.has(b)) seen.add(a);
    };
    do {
      size = seen.size;
      for (const e of i.els) {
        if (!e.P && !e.uno) continue;
        if (e.t === 'R' && e.P && e.P.kind === 'resistor') link(e.a, e.b);
        else this.eachLink(e, link);
      }
    } while (seen.size > size && !seen.has(end));
    return seen.has(end);
  }
  isFloating(net) {
    return net.rail ? false : net.isl && net.isl.sol ? !!net.isl.sol.fl[net.ix] : true;
  }

  // ---------- Capacitors: small steps from the last time to t ----------
  capAdvance(i, t) {
    const dt = t - i.tc;
    if (dt <= 0) return;
    const steps = Math.min(40, Math.max(1, Math.ceil(dt / 50))),
      h = dt / steps;
    let moved = 0;
    for (let s = 0; s < steps; s++) {
      const sol = this.raw(i, h * 1e-6);
      for (let j = 0; j < i.els.length; j++) i.els[j].q += sol.i[j] * h;
      if (i.probe) this.record(i.probe, sol, h);
      for (const e of i.els)
        if (e.t === 'C') {
          const V = n => (n.rail ? n.v : sol.x[n.ix]),
            v = V(e.a) - V(e.b);
          moved = Math.max(moved, Math.abs(v - e.vc) / h);
          e.vc = v;
          e.P.st.vc = v;
        }
    }
    i.tc = i.tq = t;
    i.moved = moved;
    if (!i.tick) this.capTick(i, t, 200);
  }
  capTick(i, t, d) {
    i.tick = true;
    this.env.at(t + d, at => {
      if (i.gen !== this.gen) return;
      this.capAdvance(i, at);
      i.sol = this.raw(i, 1e-9);
      this.busy = true;
      this.publish(i, i.sol, at);
      this.busy = false;
      this.settle(at);
      this.capTick(i, at, i.moved > 2e-6 ? 200 : 5000);
    });
  }

  // ---------- Uno pins ----------
  // mode: 0 input, 1 output, 2 input with pull-up. The element codes are 0 open, 1 pull-up, 2 low, 3 high.
  applyPin(p, t) {
    const code = p.mode === 1 ? (p.val ? 3 : 2) : p.mode === 2 ? 1 : 0;
    if (code === p.el.code) return;
    this.change(p.el, { code, v: code === 2 ? 0 : 5, r: code === 0 ? Infinity : code === 1 ? 35000 : 25 }, t);
    if (!p.net.isl) {
      const lv = p.net.v >= 3 ? 1 : 0;
      p.level = lv;
    }
  }
  setMode(i, mode, t) {
    const p = this.pins[i];
    p.mode = mode;
    if (mode === 2) p.val = 1;
    else if (mode === 0) p.val = 0;
    this.applyPin(p, t);
  }
  setPin(i, val, t) {
    const p = this.pins[i];
    p.val = val;
    this.applyPin(p, t);
  }
  readDigital(i, t) {
    const p = this.pins[i];
    if (this.isFloating(p.net)) {
      if (t >= p.noiseT) {
        p.noiseT = t + 1000 + this.rng() * 5000;
        p.level = this.rng() < 0.5 ? 1 : 0;
      }
      p.floatRead = t;
    } else if (!p.net.isl) p.level = p.net.v >= 3 ? 1 : p.net.v <= 1.5 ? 0 : p.level;
    return p.level;
  }
  readVolts(i, t) {
    const p = this.pins[i];
    if (this.isFloating(p.net)) {
      p.floatRead = t;
      p.noise = AS.util.clamp(p.noise + (this.rng() - 0.5) * 40, 250, 550);
      return (p.noise * 5) / 1024;
    }
    if (p.net.isl) this.flush(p.net.isl, t);
    return p.net.v;
  }

  // ---------- Regular checks, each 10.2 ms ----------
  house(t) {
    const L = AS.LIMITS;
    let i5 = 0,
      i3 = 0,
      sum = 0;
    for (const i of this.islands) {
      this.flush(i, t);
      if (i.sol) {
        i5 += i.sol.i5;
        i3 += i.sol.i3;
      }
    }
    const dt = t - this.houseT;
    this.houseT = t;
    for (const p of this.pins) {
      const e = p.el,
        a = dt > 0 ? (e.q - (e.lq || 0)) / dt : 0;
      e.lq = e.q;
      p.ma += (a * 1000 - p.ma) * 0.5;
      sum += Math.abs(a);
      const m = Math.abs(a);
      if (m > L.pinMax) {
        p.over += dt;
        if (p.over > 30000)
          this.env.problem(p.net.rail ? 'P_PIN_FIGHT' : 'P_PIN_OVER', { pin: p.i, ma: m * 1000, net: p.net.rail });
      } else {
        p.over = 0;
        if (m > L.pinWarn * 1.05) this.env.problem('P_PIN_HIGH', { pin: p.i, ma: m * 1000 });
      }
      if (p.floatRead && t - p.floatRead < 12000) {
        p.fl = (p.fl || 0) + 1;
        if (p.fl > 5) this.env.problem('P_FLOATING', { pin: p.i });
      } else p.fl = 0;
    }
    const k = 0.05; // slow average: a short start current is not a problem
    this.rails['5V'] += (i5 - this.rails['5V']) * k;
    this.rails['3V3'] += (i3 - this.rails['3V3']) * k;
    if (sum > L.pinSum) this.env.problem('P_PIN_SUM', { ma: sum * 1000 });
    if (this.rails['5V'] > L.usb) this.env.problem('P_USB_POWER', { ma: this.rails['5V'] * 1000 });
    if (this.rails['3V3'] > L.reg3v3) this.env.problem('P_3V3_POWER', { ma: this.rails['3V3'] * 1000 });
    for (const P of this.P.values()) if (P.def.observe) P.def.observe(P, P.api, t, dt);
  }

  // ---------- Find parts ----------
  voltage(partId, pin) {
    const P = this.P.get(partId);
    if (P) return { v: P.net[pin].v, floating: this.isFloating(P.net[pin]) };
    return this.netVoltage(this.nl.netOf(partId, pin));
  }
  netVoltage(k) {
    const r = this.nl.railOf(k);
    if (r) return { v: this.volts[r], floating: false };
    for (const i of this.islands)
      for (const n of i.nets) if (n.k === k) return { v: n.v, floating: this.isFloating(n) };
    return { v: 0, floating: true };
  }
  partOnPin(kind, partPin, unoPin) {
    const n = this.pins[unoPin].net;
    for (const P of this.P.values())
      if ((Array.isArray(kind) ? kind.includes(P.kind) : P.kind === kind) && this.joined(P.net[partPin], n)) return P;
    return null;
  }
  i2c(addr) {
    const sda = this.pins[18].net,
      scl = this.pins[19].net;
    for (const P of this.P.values())
      if (
        P.def.i2c &&
        P.def.i2c.addr(P.props) === addr &&
        this.joined(P.net.SDA, sda) &&
        this.joined(P.net.SCL, scl) &&
        P.api.powered('VCC', 'GND', P.def.i2c.min)
      ) {
        const d = P.def.i2c;
        return {
          P,
          write: (b, t) => d.write && d.write(P, b, t),
          read: (n, t) => (d.read ? d.read(P, n, t) : []),
          lcd: d.lcd ? (...a) => d.lcd(P, ...a) : null
        };
      }
    return null;
  }
};
