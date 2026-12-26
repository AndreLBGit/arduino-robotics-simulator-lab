// Finds the next action that brings a project nearer to the plan of a lesson step.
// The plan is a complete project. The learner can use other holes: only the connections count.
// An action is one of:
//   { type: 'part', id, kind, props, x, y, rot, at }   put a new part here
//   { type: 'move', part, x, y, rot, at, why }         move a part that is in a wrong place
//   { type: 'remove', part or wire, why }              remove a part or a wire
//   { type: 'wire', a, b, color, via }                 connect two places
import AS from '../../as.js';

// The corners of a wire from a Uno pin, so that it does not cross the board.
// To the breadboard: only the lower pins need corners. To a part on the right side: around the board.
AS.route = function (project, a, b) {
  const G = AS.geom,
    at = e => {
      const p = project.parts.find(q => q.id === e.part);
      return p && { ...G.pinPos(p, e.pin), p };
    },
    u = project.parts.find(p => p.kind === 'uno'),
    k = project.wires.filter(w => w.via.length >= 2).length * 0.6;
  let A = at(a),
    B = at(b),
    turn = false;
  if (!A || !B || !u) return [];
  if (B.p === u) {
    [A, B] = [B, A];
    turn = true;
  }
  if (A.p !== u || B.p === u) return [];
  const low = A.y > u.y + 18,
    d = low ? u.y + 22 + k : u.y - 1.4 - k;
  let via = [];
  if (B.p.kind.startsWith('breadboard')) {
    if (low && B.y < u.y + 2)
      via = [
        [A.x, d],
        [u.x + 28.4 + k, d],
        [u.x + 28.4 + k, u.y - 2]
      ];
  } else if (B.x > u.x + 30) {
    const c = AS.parts.get(B.p.kind).body,
      [cx, cy] = G.rotate(c.x + c.w / 2, c.y + c.h / 2, B.p.rot),
      dx = B.p.x + cx - B.x,
      dy = B.p.y + cy - B.y,
      r = u.x + (B.y < u.y ? 29.8 : 28.4) + k;
    if (Math.abs(dy) / c.h < Math.abs(dx) / c.w)
      via = [
        [A.x, d],
        [r, d],
        [r, B.y]
      ]; // the pins are on the side
    else if (dy < 0 && low && d > B.y)
      via = [
        [A.x, d],
        [B.x, d]
      ];
    else {
      const y = B.y + (dy < 0 ? 2 + k : -2 - k);
      via = [
        [A.x, d],
        [r, d],
        [r, y],
        [B.x, y]
      ];
    }
  }
  return turn ? via.reverse() : via;
};

AS.Guide = (function () {
  const G = AS.geom,
    HARD = new Set(['SCL', 'SDA', 'AREF', 'IOREF', 'RESET', 'VIN']),
    RAIL = /^[tb][pn]/;
  const isBB = k => k.startsWith('breadboard'),
    legs = p => !G.isSocket(p.kind) && !AS.parts.get(p.kind).free;
  const add = (m, k, v) => {
    let s = m.get(k);
    if (!s) m.set(k, (s = new Set()));
    s.add(v);
    return s;
  };
  const without = (P, k, id) => ({
    ...P,
    parts: k === 'part' ? P.parts.filter(q => q.id !== id) : P.parts,
    wires: P.wires.filter(w => (k === 'wire' ? w.id !== id : w.a.part !== id && w.b.part !== id))
  });
  const box = p => {
    const b = AS.parts.get(p.kind).body || { x: -2.4, y: 0, w: 29.7, h: 21 },
      r = G.isSocket(p.kind) ? 0 : p.rot,
      [a, c] = G.rotate(b.x, b.y, r),
      [d, e] = G.rotate(b.x + b.w, b.y + b.h, r);
    return { x0: p.x + Math.min(a, d), y0: p.y + Math.min(c, e), x1: p.x + Math.max(a, d), y1: p.y + Math.max(c, e) };
  };
  const hits = (a, b, m = 0) => a.x0 < b.x1 + m && b.x0 < a.x1 + m && a.y0 < b.y1 + m && b.y0 < a.y1 + m;

  // The connections of the plan. A term is a part pin, a Uno pin or a long row that the plan uses.
  const cache = new WeakMap();
  function read(T) {
    let R = cache.get(T);
    if (R) return R;
    const nl = AS.netlist(T),
      terms = [],
      used = new Set(),
      strip = e => e.part + '.' + G.strip(nl.byId.get(e.part).kind, e.pin),
      lead = new Map(nl.leads.map(l => [l.part + '.' + l.pin, strip(l.hole)]));
    for (const w of T.wires) used.add(strip(w.a)).add(strip(w.b));
    const put = (part, pin, at) => terms.push({ part, pin, at, net: nl.netOf(part, pin) });
    for (const p of T.parts) {
      if (p.kind === 'uno')
        for (const s of new Set(G.SOCKETS.uno.map(q => G.strip('uno', q.name)))) put(p.id, s, p.id + '.' + s);
      else if (isBB(p.kind)) {
        for (const r of ['tp', 'tn', 'bp', 'bn']) if (used.has(p.id + '.' + r)) put(p.id, r + '1', p.id + '.' + r);
      } else
        for (const q of AS.parts.get(p.kind).pins)
          put(p.id, q.name, lead.get(p.id + '.' + q.name) || p.id + '.' + q.name);
    }
    // An LED and its resistor in series: the order of the two is not important.
    const swaps = [];
    for (const p of T.parts)
      if (p.kind === 'led')
        for (const x of ['A', 'K']) {
          const n = nl.netOf(p.id, x),
            L = terms.filter(t => t.net === n),
            o = L.length === 2 && L.find(t => t.part !== p.id),
            r = o && nl.byId.get(o.part);
          if (r && r.kind === 'resistor') {
            swaps.push({ led: p.id, x, y: x === 'A' ? 'K' : 'A', r: r.id, rp: o.pin, ro: o.pin === 'A' ? 'B' : 'A' });
            break;
          }
        }
    cache.set(T, (R = { nl, terms, swaps, strip }));
    return R;
  }

  // Finds which part of the project is which part of the plan.
  function pair(T, P) {
    const m = new Map(),
      left = new Set(P.parts);
    for (const t of T.parts) {
      const p = P.parts.find(q => q.id === t.id && q.kind === t.kind);
      if (p) {
        m.set(t.id, p);
        left.delete(p);
      }
    }
    for (const t of T.parts)
      if (!m.has(t.id))
        for (const p of left)
          if (p.kind === t.kind || (isBB(p.kind) && isBB(t.kind))) {
            m.set(t.id, p);
            left.delete(p);
            break;
          }
    return m;
  }
  const FLIP = p =>
    AS.parts.get(p.kind).sym
      ? { A: 'B', B: 'A' }
      : p.kind === 'button'
        ? { '1a': '2a', '2a': '1a', '1b': '2b', '2b': '1b' }
        : null;

  // Compares the plan with the project. S = { m: pairs, flip: parts with exchanged legs, swap: LEDs before their resistor }
  function compare(R, S, nl) {
    const net = R.terms.map(t => t.net);
    for (const s of R.swaps)
      if (S.swap.has(s.led)) {
        const i = (p, q) => R.terms.findIndex(t => t.part === p && t.pin === q),
          a = i(s.led, s.x),
          b = i(s.led, s.y),
          c = i(s.r, s.ro),
          mid = net[a],
          end = net[b];
        net[a] = net[c];
        net[b] = mid;
        net[c] = end;
      }
    const by = new Map(),
      rev = new Map(),
      at = R.terms.map((t, i) => {
        const p = S.m.get(t.part);
        if (!p || !nl.byId.has(p.id)) return null;
        const f = S.flip.has(t.part) && FLIP(p),
          n = nl.netOf(p.id, f ? f[t.pin] : t.pin);
        add(by, net[i], n);
        add(rev, n, net[i]);
        return n;
      });
    let open = 0,
      bad = 0;
    for (const s of by.values()) open += s.size - 1;
    for (const s of rev.values()) bad += s.size - 1;
    return { net, at, by, rev, open, bad, cost: open + bad * 2.5 };
  }
  // Tries other pairs, exchanged legs and the other order of LED and resistor. It keeps the best result.
  function best(T, P, R, nl) {
    let S = { m: pair(T, P), flip: new Set(), swap: new Set() },
      C = compare(R, S, nl);
    if (!C.bad) return { S, C };
    const kinds = new Map();
    for (const t of T.parts) if (!G.isSocket(t.kind)) add(kinds, t.kind, t.id);
    const turn = (s, k) => {
      s = new Set(s);
      if (!s.delete(k)) s.add(k);
      return s;
    };
    for (let n = 0; n < 12 && C.bad; n++) {
      const L = [];
      for (const t of T.parts) {
        const p = S.m.get(t.id);
        if (p && FLIP(p)) L.push({ ...S, flip: turn(S.flip, t.id) });
      }
      for (const s of R.swaps) {
        L.push({ ...S, swap: turn(S.swap, s.led) }, { ...S, swap: turn(S.swap, s.led), flip: turn(S.flip, s.r) });
      }
      for (const ids of kinds.values()) {
        const a = [...ids];
        for (let i = 0; i < a.length; i++)
          for (let j = i + 1; j < a.length; j++) {
            const m = new Map(S.m),
              x = m.get(a[i]),
              y = m.get(a[j]);
            if (!x && !y) continue;
            m.delete(a[i]);
            m.delete(a[j]);
            if (y) m.set(a[i], y);
            if (x) m.set(a[j], x);
            L.push({ ...S, m });
          }
      }
      let b = null,
        bc = C;
      for (const s of L) {
        const c = compare(R, s, nl);
        if (c.cost < bc.cost) {
          b = s;
          bc = c;
        }
      }
      if (!b) break;
      S = b;
      C = bc;
    }
    return { S, C };
  }

  // The best place for a part of the plan. P must not hold this part.
  function place(t, T, P, R, S, C, nl) {
    const d = AS.parts.get(t.kind),
      others = P.parts.map(box),
      bb = T.parts.find(p => isBB(p.kind)),
      pb = bb && S.m.get(bb.id);
    if (!legs(t)) {
      let g = null;
      for (let r = 0; r < 40 && !g; r++)
        for (const [dx, dy] of r
          ? [
              [r, 0],
              [0, r],
              [0, -r],
              [r, r],
              [-r, 0]
            ]
          : [[0, 0]]) {
          const q = { ...t, x: t.x + dx, y: t.y + dy },
            b = box(q);
          if (!others.some(o => hits(o, b, -0.2))) {
            g = q;
            break;
          }
        }
      g = g || t;
      return { x: g.x, y: g.y, rot: t.rot || 0, at: [] };
    }
    if (!pb) return null;
    const pins = d.pins,
      idx = pins.map(q => R.terms.findIndex(x => x.part === t.id && x.pin === q.name)),
      used = taken(P, nl),
      full = new Set();
    for (const k of used) {
      const [a, b] = k.split('.');
      full.add(nl.netOf(a, b));
    }
    const near = idx.map(i => {
      const s = new Set();
      R.terms.forEach((x, j) => {
        if (
          x.part !== t.id &&
          x.at === R.terms[i].at &&
          C.at[j] &&
          !G.isSocket(T.parts.find(p => p.id === x.part).kind)
        )
          s.add(j);
      });
      return [...s];
    });
    let sx = pb.x - bb.x,
      sy = pb.y - bb.y;
    const n = near.flat()[0];
    if (n !== undefined) {
      const x = R.terms[n],
        q = S.m.get(x.part),
        f = S.flip.has(x.part) && FLIP(q),
        a = G.pinPos(q, f ? f[x.pin] : x.pin),
        b = G.pinPos(
          T.parts.find(p => p.id === x.part),
          x.pin
        );
      sx = a.x - b.x;
      sy = a.y - b.y;
    }
    let g = null,
      gc = 1e9;
    const inner = new Map();
    if (d.internal) for (const [a, b] of d.internal(t.props)) inner.set(b, a);
    for (const B of P.parts)
      if (isBB(B.kind))
        for (const h of G.pinsOf(B))
          for (const rot of [0, 90, 180, 270]) {
            const [ox, oy] = G.rotate(pins[0].x, pins[0].y, rot),
              q = { ...t, x: h.x - ox, y: h.y - oy, rot };
            let c = Math.abs(q.x - t.x - sx) + 1.5 * Math.abs(q.y - t.y - sy) + (rot !== (t.rot || 0) ? 6 : 0);
            if (c >= gc) continue;
            const own = new Map();
            let ok = true;
            const at = [];
            for (let i = 0; i < pins.length && ok; i++) {
              const [px, py] = G.rotate(pins[i].x, pins[i].y, rot),
                H = nl.holes.get(q.x + px + ',' + (q.y + py));
              if (!H || H.part !== B.id || used.has(H.part + '.' + H.pin) || RAIL.test(H.pin)) {
                ok = false;
                break;
              }
              const N = nl.netOf(H.part, H.pin),
                tn = C.net[idx[i]],
                r = C.rev.get(N);
              if (r ? r.size > 1 || !r.has(tn) : full.has(N)) {
                ok = false;
                break;
              }
              if (own.has(N) && own.get(N) !== tn) {
                ok = false;
                break;
              }
              own.set(N, tn);
              if (near[i].length && !near[i].some(j => C.at[j] === N)) c += 40;
              at.push({ name: pins[i].name, x: q.x + px, y: q.y + py });
            }
            if (!ok || c >= gc) continue;
            const b = box(q);
            if (
              (sx || sy || rot !== (t.rot || 0) || q.x !== t.x || q.y !== t.y) &&
              P.parts.some((p, i) => !isBB(p.kind) && hits(others[i], b, -0.25))
            )
              c += 10;
            if (c < gc) {
              gc = c;
              g = { x: q.x, y: q.y, rot, at };
            }
          }
    return g;
  }
  function taken(P, nl) {
    const s = new Set(nl.leads.map(l => l.hole.part + '.' + l.hole.pin));
    for (const w of P.wires) s.add(w.a.part + '.' + w.a.pin).add(w.b.part + '.' + w.b.pin);
    return s;
  }

  // The next action, or null if the project agrees with the plan.
  // o.place: only put parts of these kinds. o.drop: kinds of parts that must go away.
  function next(T, P, o = {}) {
    const R = read(T),
      nl = AS.netlist(P),
      { S, C } = best(T, P, R, nl),
      has = t => S.m.has(t.id);
    for (const t of T.parts)
      if (G.isSocket(t.kind) && !has(t))
        return {
          type: 'part',
          key: 'p:' + t.id,
          id: t.id,
          kind: t.kind,
          props: { ...t.props },
          x: t.x,
          y: t.y,
          rot: 0,
          at: []
        };
    const inHole = new Map();
    for (const l of nl.leads) add(inHole, l.part, l.pin);
    const move = (t, why) => {
      const p = S.m.get(t.id),
        Q = without(P, 'part', p.id),
        n2 = AS.netlist(Q),
        m = new Map(S.m);
      m.delete(t.id);
      const S2 = { ...S, m },
        g = place(t, T, { ...Q, wires: P.wires }, R, S2, compare(R, S2, n2), n2);
      return g && { type: 'move', key: 'm:' + t.id, part: p.id, kind: p.kind, props: p.props, why, ...g };
    };
    for (const t of T.parts)
      if (has(t) && legs(t)) {
        const p = S.m.get(t.id);
        if ((inHole.get(p.id) || new Set()).size < AS.parts.get(p.kind).pins.length) {
          const a = move(t, 'loose');
          if (a) return a;
        }
      }

    if (C.bad) {
      // something connects two places that must stay apart
      let g = null,
        gain = 0;
      const same = w =>
        T.wires.some(x =>
          [
            [x.a, x.b],
            [x.b, x.a]
          ].some(([a, b]) => a.part === w.a.part && a.pin === w.a.pin && b.part === w.b.part && b.pin === w.b.pin)
        );
      for (const w of P.wires) {
        const N = nl.netOf(w.a.part, w.a.pin);
        if (!C.rev.has(N) || C.rev.get(N).size < 2) continue;
        const c = C.bad - compare(R, S, AS.netlist(without(P, 'wire', w.id))).bad;
        if (c > 0 && c + (same(w) ? 0 : 0.5) >= gain) {
          gain = c + (same(w) ? 0 : 0.5);
          g = { type: 'remove', key: 'x:' + w.id, wire: w.id, ends: [w.a, w.b], why: 'wrong' };
        }
      }
      if (g) return g;
      let t = null;
      gain = 0;
      for (const q of T.parts)
        if (has(q) && legs(q)) {
          const p = S.m.get(q.id),
            m = new Map(S.m);
          m.delete(q.id);
          const c = C.bad - compare(R, { ...S, m }, AS.netlist({ ...P, parts: P.parts.filter(x => x !== p) })).bad;
          if (c > 0 && c >= gain) {
            gain = c;
            t = q;
          }
        }
      if (t) {
        const p = S.m.get(t.id),
          h = nl.leads.filter(l => l.part === p.id),
          nets = new Set(h.map(l => nl.netOf(l.hole.part, l.hole.pin))),
          a = move(t, nets.size < h.length && p.kind !== 'button' ? 'row' : 'wrong');
        if (a) return a;
      }
    }
    const mine = new Set([...S.m.values()].map(p => p.id));
    for (const k of o.drop || []) {
      const p = P.parts.find(q => q.kind === k && !mine.has(q.id));
      if (p) return { type: 'remove', key: 'x:' + p.id, part: p.id, kind: p.kind, props: p.props, why: 'plan' };
    }
    for (const t of T.parts)
      if (!has(t) && (!o.place || o.place.includes(t.kind))) {
        const g = place(t, T, P, R, S, C, nl);
        if (g) {
          let id = t.id;
          if (P.parts.some(p => p.id === id)) {
            const pre = AS.parts.get(t.kind).prefix || 'X';
            let n = 1;
            while (P.parts.some(p => p.id === pre + n)) n++;
            id = pre + n;
          }
          return { type: 'part', key: 'p:' + t.id, id, kind: t.kind, props: { ...t.props }, ...g };
        }
      }
    if (!o.place) return wire(T, P, R, S, C, nl);
    // Only parts in this step: the legs that share a row in the plan must also share a row here.
    const ix = t => R.terms.reduce((L, x, i) => (x.part === t.id ? L.concat(i) : L), []);
    for (const t of T.parts)
      if (o.place.includes(t.kind) && has(t) && legs(t))
        for (const i of ix(t)) {
          const j = R.terms.findIndex(
            (x, k) =>
              x.at === R.terms[i].at &&
              x.part !== t.id &&
              C.at[k] &&
              legs(T.parts.find(p => p.id === x.part)) &&
              C.at[k] !== C.at[i]
          );
          if (j < 0) continue;
          const w = S.m.get(R.terms[j].part),
            a = move(t, 'apart'),
            p = S.m.get(t.id);
          if (a && (a.x !== p.x || a.y !== p.y || a.rot !== p.rot))
            return { ...a, other: { kind: w.kind, props: w.props } };
        }
    return null;
  }

  function wire(T, P, R, S, C, nl) {
    if (!C.open) return null;
    const used = taken(P, nl),
      key = e => e.part + '.' + e.pin,
      bodies = P.parts.filter(legs).map(box);
    // A wire that ends in an empty row does nothing. Often the learner missed the correct row.
    const row = e =>
        nl.byId.get(e.part) &&
        isBB(nl.byId.get(e.part).kind) &&
        !RAIL.test(e.pin) &&
        e.part + '.' + G.strip(nl.byId.get(e.part).kind, e.pin),
      busy = {};
    for (const e of P.wires.flatMap(w => [w.a, w.b]).concat(nl.leads.map(l => l.hole))) {
      const s = row(e);
      if (s) busy[s] = (busy[s] || 0) + 1;
    }
    for (const w of P.wires) {
      const e = [w.a, w.b].find(x => busy[row(x)] === 1),
        o = e && [...C.by.values()].find(s => s.size > 1 && s.has(nl.netOf(e.part, e.pin)));
      if (o) return { type: 'remove', key: 'x:' + w.id, wire: w.id, ends: [w.a, w.b], why: 'empty' };
    }
    const first = N => {
      const i = C.at.indexOf(N);
      return i < 0 ? N : R.terms[i].part + '.' + R.terms[i].pin;
    };
    const make = (a, b, color, via) => {
      const u = e => nl.byId.get(e.part).kind === 'uno';
      if (u(b) && !u(a)) {
        [a, b] = [b, a];
        if (via) via = via.slice().reverse();
      }
      const pos = e => ({ part: e.part, pin: e.pin, ...G.pinPos(nl.byId.get(e.part), e.pin) }),
        rail = [a, b].map(e => nl.railOf(nl.netOf(e.part, e.pin))),
        c = rail.includes('GND')
          ? '#2b2f33'
          : rail.includes('5V') || rail.includes('3V3')
            ? '#d5342b'
            : color || AS.WIRE_COLORS[P.wires.length % 6];
      return {
        type: 'wire',
        key: 'w:' + [first(nl.netOf(a.part, a.pin)), first(nl.netOf(b.part, b.pin))].sort().join('|'),
        a: pos(a),
        b: pos(b),
        color: c,
        via: via || AS.route(P, a, b)
      };
    };
    const end = e => {
      const p = S.m.get(e.part),
        t = T.parts.find(q => q.id === e.part);
      return p && { part: p.id, pin: e.pin, same: p.x === t.x && p.y === t.y && G.pinPos(p, e.pin) };
    };
    // 1. A wire of the plan, if its two places are free and correct here.
    if (!S.swap.size)
      for (const w of T.wires) {
        const a = end(w.a),
          b = end(w.b);
        if (!a || !b || used.has(key(a)) || used.has(key(b))) continue;
        const A = nl.netOf(a.part, a.pin),
          B = nl.netOf(b.part, b.pin),
          set = C.by.get(R.nl.netOf(w.a.part, w.a.pin));
        if (A !== B && set && set.has(A) && set.has(B))
          return make(a, b, w.color, a.same && b.same ? w.via.map(v => v.slice()) : null);
      }
    // 2. The shortest wire between two groups that belong together.
    const free = new Map();
    for (const p of P.parts)
      if (!legs(p))
        for (const q of G.pinsOf(p)) {
          if ((p.kind === 'uno' && HARD.has(q.name)) || used.has(p.id + '.' + q.name)) continue;
          add(free, nl.netOf(p.id, q.name), {
            part: p.id,
            pin: q.name,
            x: q.x,
            y: q.y,
            c: bodies.some(b => q.x > b.x0 && q.x < b.x1 && q.y > b.y0 && q.y < b.y1) ? 3 : 0
          });
        }
    const join = (A, B, color) => {
      let g = null,
        d = 1e9;
      for (const a of free.get(A) || [])
        for (const b of free.get(B) || []) {
          const l = Math.hypot(a.x - b.x, a.y - b.y) + a.c + b.c;
          if (l < d) {
            d = l;
            g = [a, b];
          }
        }
      if (g) return make(g[0], g[1], color);
      for (const N of [A, B])
        if (!free.has(N)) {
          const u = nl.uno.id,
            w = P.wires.find(x => [x.a, x.b].some(e => e.part === u && nl.netOf(e.part, e.pin) === N));
          if (w) return { type: 'remove', key: 'x:' + w.id, wire: w.id, ends: [w.a, w.b], why: 'full' };
        }
      return null;
    };
    const on = e => {
      const s = R.strip(e),
        i = R.terms.findIndex((t, j) => t.at === s && C.at[j]);
      return i < 0 ? null : i;
    };
    for (const w of T.wires) {
      const i = on(w.a),
        j = on(w.b);
      if (i === null || j === null) continue;
      const A = C.at[i],
        B = C.at[j];
      if (A !== B && C.net[i] === C.net[j]) {
        const a = join(A, B, w.color);
        if (a) return a;
      }
    }
    for (const set of C.by.values())
      if (set.size > 1) {
        const L = [...set],
          a = join(L[0], L[1]);
        if (a) return a;
      }
    return null;
  }

  // Does an action in a copy of the project.
  function apply(P, a) {
    const Q = { ...P, parts: P.parts.slice(), wires: P.wires.slice() };
    if (a.type === 'part') Q.parts.push({ id: a.id, kind: a.kind, x: a.x, y: a.y, rot: a.rot, props: { ...a.props } });
    else if (a.type === 'move')
      Q.parts = Q.parts.map(p => (p.id === a.part ? { ...p, x: a.x, y: a.y, rot: a.rot } : p));
    else if (a.type === 'remove') return without(P, a.wire ? 'wire' : 'part', a.wire || a.part);
    else {
      let n = 1;
      while (Q.wires.some(w => w.id === 'w' + n)) n++;
      Q.wires.push({
        id: 'w' + n,
        a: { part: a.a.part, pin: a.a.pin },
        b: { part: a.b.part, pin: a.b.pin },
        color: a.color,
        via: a.via.map(v => v.slice())
      });
    }
    return Q;
  }
  // All actions in order.
  function all(T, P, o, max = 60) {
    const L = [];
    for (let a; L.length < max && (a = next(T, P, o)); P = apply(P, a)) L.push(a);
    return L;
  }

  // ---------- Text ----------
  const low = t => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t);
  const name = (kind, props) => {
    const d = AS.parts.get(kind),
      n = d.name;
    return kind === 'led'
      ? `${props.color} LED`
      : kind === 'resistor'
        ? `${AS.util.ohms(+props.ohms)} resistor`
        : low(n.replace(/ 16x2.*/, ''));
  };
  // A short name of a place: 'pin 8', 'GND', 'hole a15', 'the − row'.
  const where = (P, e) => {
    const p = P.parts.find(q => q.id === e.part);
    if (!p) return e.pin;
    if (p.kind === 'uno')
      return /^(\d+|A\d)$/.test(e.pin) ? 'pin ' + e.pin : e.pin.replace(/^GND\d$/, 'GND').replace('3V3', '3.3V');
    if (isBB(p.kind)) return RAIL.test(e.pin) ? `the ${e.pin[1] === 'p' ? '+' : '−'} row` : 'hole ' + e.pin;
    const q = AS.parts.get(p.kind).pins.find(x => x.name === e.pin);
    return `${q && /wire/.test(q.label) ? 'the ' : ''}${low((q && q.label) || e.pin).replace(/ \((to|5V|GND|signal).*/, '')} of the ${name(p.kind, p.props)}`;
  };
  // The part leg that uses the same row as this hole.
  const leg = (P, e) => {
    const p = P.parts.find(q => q.id === e.part);
    if (!p || !isBB(p.kind) || RAIL.test(e.pin)) return '';
    const s = G.strip(p.kind, e.pin),
      l = G.leads(P).find(x => x.hole.part === p.id && G.strip(p.kind, x.hole.pin) === s);
    if (!l) return '';
    const o = P.parts.find(q => q.id === l.part),
      d = AS.parts.get(o.kind),
      q = d.pins.find(x => x.name === l.pin);
    return o.kind === 'led'
      ? l.pin === 'A'
        ? 'long leg (+) of the LED'
        : 'short leg (−) of the LED'
      : d.sym || o.kind === 'button'
        ? 'leg of the ' + name(o.kind, o.props)
        : `${q.label || q.name}, ${name(o.kind, o.props)}`;
  };
  function text(P, a) {
    if (a.type === 'part')
      return G.isSocket(a.kind)
        ? 'Put the breadboard in the work area.'
        : AS.parts.get(a.kind).free
          ? `Put the ${name(a.kind, a.props)} next to the board.`
          : `Put the ${name(a.kind, a.props)} on the breadboard.`;
    if (a.type === 'move')
      return (
        `Move the ${name(a.kind, a.props)} to the marked place. ` +
        (a.why === 'loose'
          ? 'Its legs are not in the holes.'
          : a.why === 'row'
            ? 'Its legs share one row.'
            : a.why === 'apart'
              ? `One of its legs must share a row with the ${name(a.other.kind, a.other.props)}.`
              : 'One leg is in a wrong row.')
      );
    if (a.type === 'remove')
      return a.part
        ? `Remove the ${name(a.kind, a.props)}.`
        : `Remove the wire from ${where(P, a.ends[0])} to ${where(P, a.ends[1])}. ` +
            (a.why === 'full'
              ? 'The pin has only one hole. Use a long row for more parts.'
              : a.why === 'empty'
                ? 'It ends in an empty row.'
                : 'It connects two wrong places.');
    return `Connect ${where(P, a.a)} to ${where(P, a.b)}.`;
  }
  return { next, all, apply, text, name, where, leg, HARD };
})();
