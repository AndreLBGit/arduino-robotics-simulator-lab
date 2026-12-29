// Reads a circuit diagram as a person does: only lines, dots and tag names. It does not use the field "net" of the diagram.

/** The names and projects of all lessons, examples, build projects and challenges. */
export function builtIn(AS) {
  const list = [],
    add = (name, make) => {
      const project = make && make();
      if (project) list.push([name, project]);
    };
  for (const l of AS.lessons) {
    add(`${l.id} start`, () => l.start());
    if (l.solution) add(`${l.id} solution`, () => l.solution());
    for (const s of l.steps.concat(l.challenge || [])) if (s.sol) add(`${l.id}.${s.id}`, () => s.sol());
  }
  for (const p of AS.projects) {
    add(`${p.id} start`, () => p.start());
    for (const s of p.steps) add(`${p.id}.${s.id}`, () => s.sol());
  }
  for (const e of AS.examples) add(`example ${e.id}`, () => e.make());
  for (const c of AS.challenges) {
    add(`challenge ${c.id} start`, () => c.start());
    add(`challenge ${c.id} solution`, () => c.solution());
  }
  return list;
}

function groups() {
  const up = new Map(),
    find = a => {
      while (up.has(a)) a = up.get(a);
      return a;
    };
  return {
    find,
    join(a, b) {
      a = find(a);
      b = find(b);
      if (a !== b) up.set(a, b);
    }
  };
}
const collect = (names, find) => {
  const m = new Map();
  for (const n of names) m.set(find(n), [...(m.get(find(n)) || []), n]);
  return [...m.values()].map(list => list.sort()).sort((a, b) => (a[0] < b[0] ? -1 : 1));
};

const inside = (l, p) =>
    p.x >= Math.min(l.x1, l.x2) &&
    p.x <= Math.max(l.x1, l.x2) &&
    p.y >= Math.min(l.y1, l.y2) &&
    p.y <= Math.max(l.y1, l.y2),
  ends = l => [
    { x: l.x1, y: l.y1 },
    { x: l.x2, y: l.y2 }
  ],
  same = (p, q) => p.x === q.x && p.y === q.y,
  /** True if the point is on the line. It can be a slanted line, because a test adds one. */
  on = (l, p) => inside(l, p) && (l.x2 - l.x1) * (p.y - l.y1) === (l.y2 - l.y1) * (p.x - l.x1);

/** The groups of legs that the drawing connects. A crossing without a dot is not a connection. */
export function connectionsIn(d) {
  const G = groups(),
    place = p => `at ${p.x},${p.y}`,
    names = [];
  d.lines.forEach((l, i) => {
    for (const p of ends(l)) G.join('line ' + i, place(p));
    for (const dot of d.dots) if (on(l, dot)) G.join('line ' + i, place(dot));
  });
  for (const s of d.symbols)
    for (const pin of s.pins)
      for (const leg of pin.legs) {
        names.push(`${s.part}.${leg}`);
        G.join(`${s.part}.${leg}`, place(pin));
      }
  for (const t of d.tags) if (t.type !== 'open') G.join('tag ' + t.name, place(t));
  return collect(names, G.find);
}

/** The groups of legs in the circuit. A Uno pin with no connection is not in the diagram. */
export function netsOf(AS, project) {
  const nl = AS.netlist(project),
    G = groups(),
    names = [],
    unos = new Set();
  for (const p of project.parts) {
    if (p.kind.startsWith('breadboard')) continue;
    if (p.kind === 'uno') unos.add(p.id);
    const legs =
      p.kind === 'uno'
        ? new Set(AS.geom.SOCKETS.uno.map(q => AS.geom.strip('uno', q.name)))
        : AS.parts.get(p.kind).pins.map(q => q.name);
    for (const leg of legs) {
      names.push(`${p.id}.${leg}`);
      G.join(`${p.id}.${leg}`, 'net ' + nl.netOf(p.id, leg));
    }
  }
  return collect(names, G.find).filter(
    list => list.length > 1 || !unos.has(list[0].slice(0, list[0].lastIndexOf('.')))
  );
}

/** Compares two lists of groups. Gives '' or the first difference. */
export function sameNets(drawn, real) {
  const keys = list => new Set(list.map(g => g.join(' '))),
    [a, b] = [keys(drawn), keys(real)],
    extra = [...a].find(k => !b.has(k)),
    missing = [...b].find(k => !a.has(k));
  return extra || missing ? `drawn: ${extra || '-'} / circuit: ${missing || '-'}` : '';
}

const overlap = (a, b, by = 0) =>
  a.x + a.w - by > b.x && b.x + b.w - by > a.x && a.y + a.h - by > b.y && b.y + b.h - by > a.y;

/** The errors that a person can see: things that overlap, slanted lines, missing dots, things outside the page. */
export function faultsIn(d) {
  const out = [],
    texts = [...d.symbols.flatMap(s => s.texts.map(t => ({ ...t, of: s }))), ...d.notes],
    bodies = d.symbols.map(s => ({ name: s.part, box: s.box, of: s })),
    tags = d.tags.map(t => ({ name: `tag ${t.name} ${t.x},${t.y}`, box: t.box })),
    solid = [...bodies, ...tags, ...texts.map(t => ({ name: `text ${t.text}`, box: t.box, text: true, of: t.of }))],
    page = { x: 0, y: 0, w: d.w, h: d.h };
  solid.forEach((a, i) => {
    if (a.box.x < page.x || a.box.y < page.y || a.box.x + a.box.w > page.w || a.box.y + a.box.h > page.h)
      out.push(`${a.name} is outside`);
    for (const b of solid.slice(i + 1)) {
      const own = a.of && a.of === b.of && a.of.type === 'box' && !(a.text && b.text);
      if (!own && overlap(a.box, b.box, 0.1)) out.push(`${a.name} covers ${b.name}`);
    }
  });
  d.lines.forEach((l, i) => {
    if ((l.x1 === l.x2) === (l.y1 === l.y2)) out.push(`line ${i} is slanted or has no length`);
    const box = {
      x: Math.min(l.x1, l.x2),
      y: Math.min(l.y1, l.y2),
      w: Math.abs(l.x1 - l.x2),
      h: Math.abs(l.y1 - l.y2)
    };
    if (box.x < 0 || box.y < 0 || box.x + box.w > d.w || box.y + box.h > d.h) out.push(`line ${i} is outside`);
    for (const s of solid) {
      const thin = { x: box.x - 0.1, y: box.y - 0.1, w: box.w + 0.2, h: box.h + 0.2 };
      if (overlap(thin, s.box, 0.3)) out.push(`line ${i} goes through ${s.name}`);
    }
  });
  const pins = d.symbols.flatMap(s => s.pins),
    points = [...d.lines.flatMap(ends), ...pins, ...d.tags];
  for (const p of points) {
    const n =
      d.lines.reduce((sum, l) => sum + (ends(l).some(e => same(e, p)) ? 1 : on(l, p) ? 2 : 0), 0) +
      pins.filter(q => same(p, q)).length;
    if (n > 2 && !d.dots.some(q => same(p, q))) out.push(`no dot at ${p.x},${p.y}`);
  }
  for (const t of d.tags)
    if (!d.lines.some(l => ends(l).some(e => same(e, t)))) out.push(`tag ${t.name} at ${t.x},${t.y} has no line`);
  for (const q of d.dots) if (!points.some(p => same(p, q))) out.push(`a dot with no junction at ${q.x},${q.y}`);
  return [...new Set(out)];
}
