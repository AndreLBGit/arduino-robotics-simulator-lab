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
    solid = [
      ...bodies,
      ...tags,
      ...texts.map(t => ({ name: `text ${t.text}`, box: t.box, text: true, leg: t.role === 'leg', of: t.of }))
    ],
    page = { x: 0, y: 0, w: d.w, h: d.h };
  solid.forEach((a, i) => {
    if (a.box.x < page.x || a.box.y < page.y || a.box.x + a.box.w > page.w || a.box.y + a.box.h > page.h)
      out.push(`${a.name} is outside`);
    for (const b of solid.slice(i + 1)) {
      const own = a.of && a.of === b.of && !(a.text && b.text) && (a.of.type === 'box' || a.leg || b.leg);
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

/** The corners of a path, in the units of the page. The path has only the commands M, L, H, V and z. */
function corners(path, s) {
  const out = [],
    angle = (s.rot * Math.PI) / 180,
    [cos, sin] = [Math.round(Math.cos(angle)), Math.round(Math.sin(angle))];
  let [x, y] = [0, 0];
  for (const [, command, values] of path.matchAll(/([MLHV])([^MLHVz]*)/g)) {
    const [a, b] = values.trim().split(/[ ,]+/).map(Number);
    if (command === 'H') x = a;
    else if (command === 'V') y = a;
    else [x, y] = [a, b];
    out.push({ x: s.x + x * cos - y * sin, y: s.y + x * sin + y * cos });
  }
  return out;
}
const far = (p, q) => Math.hypot(p.x - q.x, p.y - q.y),
  nearest = (point, pins) => pins.reduce((a, b) => (far(point, b) < far(point, a) ? b : a)).legs[0];

/**
 * The leg that the picture shows as special: the cathode of a diode or LED, the emitter of an NPN, the + side of a battery.
 * It reads the shapes in the SVG text: the tip of the triangle, the tip of the arrow, the long plate.
 */
export function shownLeg(svg, s) {
  const own = svg.split(`<g data-part="${s.part}">`)[1].split('class="dsymbol"')[1].split('<text')[0],
    turned = own.match(/translate\((-?[\d.]+) (-?[\d.]+)\)(?: rotate\((\d+)\))?/),
    at = { x: +turned[1], y: +turned[2], rot: +(turned[3] || 0) },
    paths = [...own.matchAll(/<path d="([^"]+)" fill="([^"]+)"/g)].map(([, d, fill]) => ({ d, fill }));
  if (s.kind === 'battery') {
    const plates = paths[0].d
        .match(/M[^M]+/g)
        .concat(paths[1].d.match(/M[^M]+/g))
        .map(d => corners(d, at)),
      middle = ([p, q]) => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 }),
      outer = plates.sort((a, b) => far(middle(b), at) - far(middle(a), at)).slice(0, 2),
      long = outer.reduce((a, b) => (far(...b) > far(...a) ? b : a));
    return nearest(middle(long), s.pins);
  }
  const closed = paths.filter(p => p.d.endsWith('z')),
    shape = corners((s.kind === 'npn' ? closed.find(p => p.fill === 'currentColor') : closed[0]).d, at),
    // The tip is the corner with the largest distance to the middle of the two others.
    tip = shape.reduce((best, p) => {
      const [a, b] = shape.filter(q => q !== p),
        d = Math.abs(far(p, a) - far(p, b));
      return !best || d < best.d - 0.01 ? { p, d } : best;
    }, null).p;
  return nearest(tip, s.pins);
}
