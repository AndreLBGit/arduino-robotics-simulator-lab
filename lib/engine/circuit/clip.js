// Copy, paste and move of many parts and wires together.
//
// sel    { parts, wires }: the ids of the selected items (two arrays or sets)
// clip   a copy that does not depend on the project, so another project can use it
// place  an offset { dx, dy, at }. at has the holes where the legs land.
import AS from '../../as.js';

// The space that a part needs, in holes: body and pins together.
AS.partBox = function (kind) {
  const d = AS.parts.get(kind),
    b = d.body || { x: -2.4, y: 0, w: 29.7, h: 21 },
    P = AS.geom.isSocket(kind) ? [] : d.pins;
  let x0 = b.x,
    y0 = b.y,
    x1 = b.x + b.w,
    y1 = b.y + b.h;
  for (const p of P) {
    x0 = Math.min(x0, p.x - 0.5);
    x1 = Math.max(x1, p.x + 0.5);
    y0 = Math.min(y0, p.y - 0.5);
    y1 = Math.max(y1, p.y + 0.5);
  }
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

AS.clip = (function () {
  const G = AS.geom,
    socket = p => G.isSocket(p.kind),
    loose = p => AS.parts.get(p.kind).free,
    onBoard = p => !socket(p) && !loose(p),
    bread = p => !!p && p.kind.startsWith('breadboard'),
    copyOf = x => JSON.parse(JSON.stringify(x)),
    ENDS = ['a', 'b'];

  /** The box of a part at its place: { x, y, w, h }. */
  function box(p) {
    const b = AS.partBox(p.kind),
      turn = (x, y) => (socket(p) ? [x, y] : G.rotate(x, y, p.rot)),
      [ax, ay] = turn(b.x, b.y),
      [bx, by] = turn(b.x + b.w, b.y + b.h);
    return {
      x: p.x + Math.min(ax, bx),
      y: p.y + Math.min(ay, by),
      w: Math.abs(ax - bx),
      h: Math.abs(ay - by)
    };
  }
  /** The box around all these parts. */
  function around(parts) {
    const L = parts.map(box),
      x = Math.min(...L.map(b => b.x)),
      y = Math.min(...L.map(b => b.y));
    return { x, y, w: Math.max(...L.map(b => b.x + b.w)) - x, h: Math.max(...L.map(b => b.y + b.h)) - y };
  }

  /** True if no two legs of a chip are in the same strip. at: the hole of each leg. kindOf(id): the kind of a board. */
  function legsApart(part, at, kindOf) {
    const d = AS.parts.get(part.kind);
    if (d.pins.length <= 3) return true;
    const inner = new Map(),
      seen = new Map();
    if (d.internal) for (const [a, b] of d.internal(part.props)) inner.set(b, a);
    return at.every((h, i) => {
      const s = h.part + '.' + G.strip(kindOf(h.part), h.pin),
        n = inner.get(d.pins[i].name) || d.pins[i].name;
      if (seen.has(s) && seen.get(s) !== n) return false;
      seen.set(s, n);
      return true;
    });
  }

  /** The parts and wires that move with the selection. A board takes its parts and the wires between them. */
  function group(project, sel) {
    const parts = new Set(sel.parts),
      boards = new Set(project.parts.filter(p => socket(p) && parts.has(p.id)).map(p => p.id)),
      wires = new Set(sel.wires);
    if (boards.size) for (const l of G.leads(project)) if (boards.has(l.hole.part)) parts.add(l.part);
    for (const w of project.wires) if (parts.has(w.a.part) && parts.has(w.b.part)) wires.add(w.id);
    return {
      parts: project.parts.filter(p => parts.has(p.id)),
      wires: project.wires.filter(w => wires.has(w.id))
    };
  }

  /**
   * Makes a test for the places of a group.
   * rest: the project without the group. parts: the group. ends: wire ends [{ x, y }] that need a hole of a breadboard.
   * The test gives a place, or null if the group does not fit at the offset.
   * o.seated: each leg needs a hole. o.clear: the group must not cover other parts. o.header: legs can use the Uno.
   * o.apart: the legs and wire ends need rows that no other item uses, so the copy has no connection to the original.
   */
  function tester(rest, parts, ends, o = {}) {
    const holes = G.holeMap(rest),
      kinds = new Map([...rest.parts, ...parts].map(p => [p.id, p.kind])),
      kindOf = id => kinds.get(id),
      used = new Set(G.leads(rest, holes).map(l => l.hole.part + '.' + l.hole.pin)),
      own = G.holeMap({ parts: parts.filter(socket) }),
      seats = parts
        .filter(onBoard)
        .map(p => ({ p, pins: G.pinsOf(p) }))
        .filter(s => !s.pins.every(q => own.has(q.x + ',' + q.y))),
      restBoards = rest.parts.filter(socket).map(box),
      boards = parts.filter(socket).map(box),
      less = b => ({ x: b.x + 0.3, y: b.y + 0.3, w: b.w - 0.6, h: b.h - 0.6 }),
      bodies = parts.map(p => ({ b: less(box(p)), seat: onBoard(p) })),
      others = rest.parts.map(p => ({ b: less(box(p)), board: socket(p) })),
      hit = (a, b, dx, dy) =>
        a.x + dx < b.x + b.w && a.x + dx + a.w > b.x && a.y + dy < b.y + b.h && a.y + dy + a.h > b.y,
      row = h => h.part + '.' + G.strip(kindOf(h.part), h.pin),
      rail = h => /^[tb][pn]/.test(h.pin),
      open = h =>
        h &&
        !used.has(h.part + '.' + h.pin) &&
        (kindOf(h.part) !== 'uno' || o.header) &&
        !(o.apart && !rail(h) && rows.has(row(h)));
    for (const w of rest.wires) for (const k of ENDS) used.add(w[k].part + '.' + w[k].pin);
    const rows = new Set(
      [...used].map(s => ({ part: s.slice(0, s.indexOf('.')), pin: s.slice(s.indexOf('.') + 1) })).map(row)
    );
    return (dx, dy) => {
      if (boards.some(a => restBoards.some(b => hit(a, b, dx, dy)))) return null;
      const at = [];
      for (const { p, pins } of seats) {
        const L = pins.map(q => own.get(q.x + ',' + q.y) || holes.get(q.x + dx + ',' + (q.y + dy)));
        if (L.some(Boolean)) {
          if (!pins.every((q, i) => own.has(q.x + ',' + q.y) || open(L[i])) || !legsApart(p, L, kindOf)) return null;
          for (const q of pins) at.push({ x: q.x + dx, y: q.y + dy });
        } else {
          if (o.seated) return null;
          const mx = pins.reduce((n, q) => n + q.x, 0) / pins.length + dx,
            my = pins.reduce((n, q) => n + q.y, 0) / pins.length + dy;
          if (restBoards.some(b => mx >= b.x && mx <= b.x + b.w && my >= b.y && my <= b.y + b.h)) return null;
        }
      }
      for (const e of ends) {
        const h = holes.get(e.x + dx + ',' + (e.y + dy));
        if (!open(h) || kindOf(h.part) === 'uno') return null;
        at.push({ x: e.x + dx, y: e.y + dy });
      }
      if (o.clear && bodies.some(a => others.some(b => !(a.seat && b.board) && hit(a.b, b.b, dx, dy)))) return null;
      return { dx, dy, at };
    };
  }

  /** The nearest good place around an offset. Places to the right and below come first if the distance is equal. */
  function nearest(test, x, y, far) {
    const X = Math.round(x),
      Y = Math.round(y),
      L = [];
    for (let i = X - far; i <= X + far; i++)
      for (let j = Y - far; j <= Y + far; j++) {
        const r = Math.hypot(i - x, j - y);
        if (r <= far) L.push([r + (i < x ? 0.02 : 0) + (j < y ? 0.01 : 0), i, j]);
      }
    L.sort((a, b) => a[0] - b[0]);
    for (const [, i, j] of L) {
      const f = test(i, j);
      if (f) return f;
    }
    return null;
  }

  // The ends of the wires that are in a breadboard outside the group.
  const outside = (project, g) => {
    const mine = new Set(g.parts.map(p => p.id)),
      by = new Map(project.parts.map(p => [p.id, p]));
    return g.wires.flatMap(w =>
      ENDS.filter(k => !mine.has(w[k].part) && bread(by.get(w[k].part))).map(k => ({
        w,
        k,
        ...G.pinPos(by.get(w[k].part), w[k].pin)
      }))
    );
  };

  /** Gives a function (dx, dy, far) that finds the nearest place for a move of the selection, or null. */
  function mover(project, sel) {
    const P = copyOf({ parts: project.parts, wires: project.wires }),
      g = group(P, sel),
      rest = { parts: P.parts.filter(p => !g.parts.includes(p)), wires: P.wires.filter(w => !g.wires.includes(w)) },
      ends = outside(P, g),
      test = tester(rest, g.parts, ends, { header: true });
    return (dx, dy, far = 0) => nearest(test, dx, dy, far);
  }
  /** Moves the selection. Use an offset that mover() gives. */
  function move(project, sel, dx, dy) {
    const g = group(project, sel),
      ends = outside(project, g);
    for (const p of g.parts) {
      p.x += dx;
      p.y += dy;
    }
    const holes = G.holeMap(project);
    for (const e of ends) e.w[e.k] = { ...holes.get(e.x + dx + ',' + (e.y + dy)) };
    for (const w of g.wires) w.via = w.via.map(v => [v[0] + dx, v[1] + dy]);
  }

  /** Copies the selection. A project has only one Uno, so the copy never has the Uno or a wire to it. */
  function copy(project, sel) {
    const g = group(project, sel),
      by = new Map(project.parts.map(p => [p.id, p])),
      parts = g.parts.filter(p => !AS.parts.get(p.kind).single && p.kind !== 'uno'),
      mine = new Set(parts.map(p => p.id)),
      wires = g.wires.filter(w => ENDS.every(k => mine.has(w[k].part) || bread(by.get(w[k].part))));
    if (!parts.length && !wires.length) return null;
    return copyOf({
      parts,
      wires: wires.map(w => ({
        color: w.color,
        via: w.via,
        ends: ENDS.map(k => (mine.has(w[k].part) ? w[k] : G.pinPos(by.get(w[k].part), w[k].pin)))
      }))
    });
  }

  /**
   * Adds a clip to the project near the offset. Returns the new ids { parts, wires }, or null if there is no space.
   * If no place is good for all items, legs can be free and wires without a hole go away.
   */
  function paste(project, clip, x = 0, y = 0) {
    const free = clip.wires.flatMap(w => w.ends.filter(e => !e.part)),
      find = (ends, o) => nearest(tester(project, clip.parts, ends, o), x, y, 80),
      f =
        find(free, { seated: true, clear: true, apart: true }) ||
        find(free, { seated: true, clear: true }) ||
        find([], { seated: true, clear: true }) ||
        (clip.parts.length ? find([], { clear: true }) : null);
    if (!f) return null;
    const ids = new Set(project.parts.map(p => p.id)),
      names = new Set(project.wires.map(w => w.id)),
      map = new Map(),
      out = { parts: [], wires: [] },
      next = (set, pre) => {
        let n = 1;
        while (set.has(pre + n)) n++;
        set.add(pre + n);
        return pre + n;
      };
    for (const p of clip.parts) {
      const id = next(ids, AS.parts.get(p.kind).prefix || 'X');
      map.set(p.id, id);
      project.parts.push({ ...copyOf(p), id, x: p.x + f.dx, y: p.y + f.dy });
      out.parts.push(id);
    }
    const holes = G.holeMap(project),
      used = new Set(G.leads(project, holes).map(l => l.hole.part + '.' + l.hole.pin));
    for (const w of project.wires) for (const k of ENDS) used.add(w[k].part + '.' + w[k].pin);
    for (const w of clip.wires) {
      const [a, b] = w.ends.map(e =>
        e.part ? { part: map.get(e.part), pin: e.pin } : holes.get(e.x + f.dx + ',' + (e.y + f.dy))
      );
      if (!a || !b || [a, b].some(e => used.has(e.part + '.' + e.pin))) continue;
      const id = next(names, 'w');
      project.wires.push({
        id,
        a: { ...a },
        b: { ...b },
        color: w.color,
        via: w.via.map(v => [v[0] + f.dx, v[1] + f.dy])
      });
      out.wires.push(id);
    }
    return out.parts.length || out.wires.length ? out : null;
  }

  /** The items in a frame { x, y, w, h }. A board must be fully in the frame. A wire needs both ends in the frame. */
  function inFrame(project, r) {
    const by = new Map(project.parts.map(p => [p.id, p])),
      has = (x, y) => x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
    return {
      parts: project.parts
        .filter(p => {
          const b = box(p);
          return socket(p)
            ? has(b.x, b.y) && has(b.x + b.w, b.y + b.h)
            : b.x < r.x + r.w && b.x + b.w > r.x && b.y < r.y + r.h && b.y + b.h > r.y;
        })
        .map(p => p.id),
      wires: project.wires
        .filter(w =>
          ENDS.every(k => {
            const c = by.has(w[k].part) && G.pinPos(by.get(w[k].part), w[k].pin);
            return c && has(c.x, c.y);
          })
        )
        .map(w => w.id)
    };
  }
  return { box, around, legsApart, group, outside, mover, move, copy, paste, inFrame };
})();
