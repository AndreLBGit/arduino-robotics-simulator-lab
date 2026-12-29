// Makes a circuit diagram from a project. No DOM code here: diagram-svg.js draws it, lib/ui/diagram.js shows it.
//
// 1. readNets: the nets of AS.netlist, with one entry for each pin of each part.
// 2. Plan: a tree for each block. A tree starts at a pin and follows the nets through the parts.
// 3. Blocks: each tree gets a place. A block has a frame, and the frames never overlap.
//
// A net that has more than one piece in the diagram gets a tag with its name at each piece.
import AS from '../../as.js';

const LEAD = 40,
  ROW = 20,
  GAP = 10,
  STUB = 20,
  MARGIN = 20,
  COLUMN = 420;
const textWidth = (text, bold) => Math.ceil([...text].length * (bold ? 7.2 : 6.4)) + 2;
const ceil10 = v => Math.ceil(v / 10) * 10;

// ---------- Nets ----------
/** Damaged parts and wires have no place in a diagram. */
function usable(project) {
  const byId = new Map();
  for (const p of (project && project.parts) || [])
    if (p && p.id !== undefined && AS.parts.has(p.kind) && Number.isFinite(p.x) && Number.isFinite(p.y))
      byId.set(p.id, { ...p, props: { ...AS.parts.defaults(p.kind), ...p.props } });
  const end = e => e && e.part !== undefined && typeof e.pin === 'string';
  return {
    parts: [...byId.values()],
    wires: ((project && project.wires) || []).filter(w => w && end(w.a) && end(w.b))
  };
}

function readNets(project) {
  const clean = usable(project),
    nl = AS.netlist(clean),
    nets = new Map(),
    parts = [];
  const netAt = key => {
    if (!nets.has(key)) nets.set(key, { key, rail: nl.railOf(key), pins: [], pieces: 0, home: false });
    return nets.get(key);
  };
  for (const part of clean.parts) {
    const uno = part.kind === 'uno';
    if (!uno && (AS.geom.isSocket(part.kind) || !AS.parts.get(part.kind).pins.length)) continue;
    const symbol = AS.symbolOf(part.kind, part.props),
      q = { part, symbol, uno, placed: false };
    q.pins = symbol.ends.map(end => ({ ...end, of: q, net: netAt(nl.netOf(part.id, end.legs[0])) }));
    for (const pin of q.pins) pin.net.pins.push(pin);
    parts.push(q);
  }
  // The Uno shows only the pins that have a connection.
  for (const q of parts)
    if (q.uno) {
      const used = pin => pin.net.pins.length > 1;
      for (const pin of q.pins) if (!used(pin)) nets.delete(pin.net.key);
      q.pins = q.pins.filter(used);
    }
  const main = parts.find(q => q.uno);
  if (main) main.main = true;
  nameNets(nets, parts);
  return { parts, nets, shorts: nl.shorts };
}

/** A supply net is not a line through the whole diagram. Each part has its own supply symbol. */
function nameNets(nets, parts) {
  const taken = new Set(),
    batteries = parts.filter(q => q.part.kind === 'battery');
  for (const net of nets.values()) {
    const own = net.pins.filter(pin => pin.of.uno),
      signal = own.find(pin => pin.side === 'right'),
      battery = batteries.find(q => q.pins[0].net === net),
      first = net.pins[0];
    net.uno = own.length > 0;
    let name;
    if (net.rail) name = net.rail;
    else if (own.some(pin => pin.name === 'VIN')) name = 'VIN';
    else if (battery) name = `${battery.part.props.volts}V`;
    else if (signal) name = signal.name;
    else name = `${first.of.part.id}.${first.name}`;
    if (taken.has(name)) name = battery ? `${battery.part.id} ${name}` : `${first.of.part.id}.${first.legs[0]}`;
    taken.add(name);
    net.name = name;
    net.type = net.rail === 'GND' ? 'gnd' : net.rail || battery || name === 'VIN' ? 'supply' : 'signal';
  }
}

// ---------- Plan ----------
const farPin = (q, pin) => q.pins.find(p => p !== pin);

class Plan {
  constructor({ parts, nets }) {
    this.parts = parts;
    this.nets = nets;
    this.roots = [];
    for (const q of parts) if (q.uno) this.root(q);
    for (const q of parts) if (q.symbol.type === 'box') this.root(q);
    for (const q of parts) if (q.part.kind === 'battery') this.root(q);
    for (const q of parts) if (q.symbol.type === 'three') this.root(q);
    for (const q of parts) this.root(q);
  }
  root(q) {
    if (q.placed) return;
    q.placed = true;
    const { type } = q.symbol;
    if (type === 'box') this.roots.push({ t: 'box', ...this.box(q) });
    else if (q.part.kind === 'battery')
      this.roots.push({ t: 'battery', q, up: this.end(q.pins[0].net), down: this.end(q.pins[1].net) });
    else if (type === 'three') this.roots.push({ t: 'start', from: this.end(q.pins[0].net), next: this.three(q) });
    else {
      const start = q.pins.find(pin => pin.net.type === 'supply') || q.pins.find(pin => pin.net.pins.length === 1);
      const pin = start || q.pins[0];
      this.roots.push({ t: 'start', from: this.end(pin.net), next: this.chain([{ q, pin }], 'right') });
    }
  }
  end(net) {
    net.pieces++;
    return { t: 'end', net };
  }
  /** All that hangs on a net. dir: the direction in which the tree grows. */
  node(net, dir, fromUno) {
    if (net.type !== 'signal' || net.home || (net.uno && !fromUno) || net.pins.length === 1) return this.end(net);
    net.home = true;
    net.pieces++;
    const groups = new Map(),
      kids = [];
    for (const pin of net.pins) {
      const q = pin.of;
      if (q.placed || q.symbol.type !== 'two' || q.part.kind === 'battery') continue;
      q.placed = true;
      const far = farPin(q, pin).net,
        key = far === net ? q : far;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push({ q, pin });
    }
    const enter = [];
    if (dir === 'right')
      for (const pin of net.pins) {
        const q = pin.of;
        if (q.placed || !(q.symbol.type === 'three' ? pin === q.pins[0] : this.oneSignal(q, pin))) continue;
        q.placed = true;
        enter.push({ q, pin });
      }
    for (const list of groups.values()) kids.push(this.chain(list, dir));
    for (const { q, pin } of enter)
      kids.push(q.symbol.type === 'three' ? this.three(q) : { t: 'box', ...this.box(q, [pin]) });
    return { t: 'node', net, kids };
  }
  /** One part, or some parts side by side between the same two nets. */
  chain(list, dir) {
    const { q, pin } = list[0];
    return { t: 'chain', net: pin.net, list, far: this.node(farPin(q, pin).net, dir) };
  }
  three(q) {
    let [, up, down] = q.pins;
    if (q.symbol.swap && (up.net.type === 'gnd' || down.net.type === 'supply') && up.net.type !== down.net.type) {
      [up, down] = [down, up];
      q.swapped = true;
    }
    return { t: 'three', q, up: [up, this.node(up.net, 'up')], down: [down, this.node(down.net, 'down')] };
  }
  oneSignal(q, pin) {
    if (q.symbol.type !== 'box' || q.uno || pin.side !== 'left') return false;
    return q.pins.every(p => p === pin || p.net.type !== 'signal' || p.net.pins.length === 1);
  }
  /** Follows one way without branches from a pin to a pin on the left side of a different box. */
  way(start) {
    const steps = [];
    let pin = start;
    for (;;) {
      const { net } = pin,
        next = net.pins.length === 2 && net.type === 'signal' && net.pins.find(p => p !== pin);
      if (next && steps.length && next.of === start.of && next.side === 'right') return { start, steps, to: next };
      if (!next || next.of.placed || steps.some(s => s.q === next.of) || (net.uno && pin !== start)) return null;
      if (next.of.symbol.type === 'box')
        return next.side === 'left' && !next.of.uno ? { start, steps, to: next } : null;
      if (next.of.symbol.type !== 'two' || next.of.part.kind === 'battery') return null;
      steps.push({ q: next.of, pin: next });
      pin = farPin(next.of, next);
    }
  }
  /** Boxes that take two or more pins of this box stand next to it, with straight lines. */
  docks(pins) {
    const ways = new Map();
    for (const pin of pins) {
      const w = this.way(pin);
      if (!w) continue;
      if (!ways.has(w.to.of)) ways.set(w.to.of, []);
      ways.get(w.to.of).push(w);
    }
    return [...ways].filter(([other, list]) => list.length > 1 && other !== pins[0].of);
  }
  /** Parts between two pins of the same box. Each way comes two times, one time from each end. */
  loops(pins) {
    const list = [];
    for (const w of pins.map(pin => this.way(pin)))
      if (w && w.to.of === w.start.of && !list.some(v => v.start === w.to)) list.push(w);
    return list;
  }
  box(q, entry = []) {
    const side = s => q.pins.filter(pin => pin.side === s),
      right = side('right'),
      docks = this.docks(right),
      done = new Map();
    const take = w => {
      const use = net => {
        net.home = true;
        net.pieces++;
      };
      use(w.start.net);
      for (const step of w.steps) {
        step.q.placed = true;
        use(farPin(step.q, step.pin).net);
      }
    };
    for (const w of this.loops(right)) {
      take(w);
      const item = { t: 'loop', way: w, pins: [w.start, w.to] };
      for (const pin of item.pins) done.set(pin, item);
    }
    for (const [other, ways] of docks) {
      other.placed = true;
      ways.forEach(take);
      const item = { t: 'dock', ways, box: null, pins: ways.map(w => w.start) };
      for (const pin of item.pins) done.set(pin, item);
    }
    const items = [];
    for (const pin of right) {
      const item = done.get(pin);
      if (item) {
        if (items.includes(item)) continue;
        items.push(item);
        if (item.ways)
          item.box = this.box(
            item.ways[0].to.of,
            item.ways.map(w => w.to)
          );
      } else items.push({ t: 'row', pins: [pin], next: this.node(pin.net, 'right', q.uno) });
    }
    return {
      q,
      entry,
      items,
      left: side('left')
        .filter(pin => !entry.includes(pin))
        .map(pin => ({ pin, next: this.end(pin.net) })),
      top: side('top').map(pin => ({ pin, next: this.node(pin.net, 'up', q.uno) })),
      bottom: side('bottom').map(pin => ({ pin, next: this.node(pin.net, 'down', q.uno) }))
    };
  }
}

// ---------- Blocks ----------
/** A piece of the drawing with a frame. Its entry is at 0, 0. */
class Block {
  constructor(x0 = 0, y0 = 0, x1 = 0, y1 = 0) {
    Object.assign(this, { x0, y0, x1, y1, symbols: [], lines: [], tags: [] });
  }
  frame(x0, y0, x1, y1) {
    this.x0 = Math.min(this.x0, x0);
    this.y0 = Math.min(this.y0, y0);
    this.x1 = Math.max(this.x1, x1);
    this.y1 = Math.max(this.y1, y1);
    return this;
  }
  line(net, x1, y1, x2, y2) {
    if (x1 === x2 && y1 === y2) return this;
    this.lines.push({ net: net.key, x1, y1, x2, y2 });
    return this.frame(Math.min(x1, x2), Math.min(y1, y2), Math.max(x1, x2), Math.max(y1, y2));
  }
  put(b, dx, dy) {
    for (const s of b.symbols) this.symbols.push(moved(s, dx, dy));
    for (const t of b.tags) this.tags.push({ ...t, x: t.x + dx, y: t.y + dy, box: shift(t.box, dx, dy) });
    for (const l of b.lines) this.lines.push({ ...l, x1: l.x1 + dx, y1: l.y1 + dy, x2: l.x2 + dx, y2: l.y2 + dy });
    return this.frame(b.x0 + dx, b.y0 + dy, b.x1 + dx, b.y1 + dy);
  }
}
const shift = (b, dx, dy) => ({ ...b, x: b.x + dx, y: b.y + dy });
const moved = (s, dx, dy) => ({
  ...s,
  x: s.x + dx,
  y: s.y + dy,
  box: shift(s.box, dx, dy),
  pins: s.pins.map(p => ({ ...p, x: p.x + dx, y: p.y + dy })),
  texts: s.texts.map(t => ({ ...t, x: t.x + dx, y: t.y + dy, box: shift(t.box, dx, dy) }))
});

// "along" is the direction of growth, "across" is at 90 degrees to it.
const TURN = {
  right: (a, c) => [a, c],
  left: (a, c) => [-a, c],
  up: (a, c) => [c, -a],
  down: (a, c) => [c, a]
};
const ROT = { right: 0, down: 90, left: 180, up: 270 };
/** The frame of a block as { a0, a1, c0, c1 }: along and across. */
function span(b, dir) {
  if (dir === 'right') return { a0: b.x0, a1: b.x1, c0: b.y0, c1: b.y1 };
  if (dir === 'left') return { a0: -b.x1, a1: -b.x0, c0: b.y0, c1: b.y1 };
  if (dir === 'up') return { a0: -b.y1, a1: -b.y0, c0: b.x0, c1: b.x1 };
  return { a0: b.y0, a1: b.y1, c0: b.x0, c1: b.x1 };
}
const lineTo = (b, net, dir, a1, c1, a2, c2) => b.line(net, ...TURN[dir](a1, c1), ...TURN[dir](a2, c2));
/** Puts a block at a place. A line fills the space that the block needs before its entry. */
function join(b, net, dir, child, a, c) {
  const space = ceil10(Math.max(0, -span(child, dir).a0));
  lineTo(b, net, dir, a, c, a + space, c);
  return b.put(child, ...TURN[dir](a + space, c));
}

const TEXT = 11,
  SMALL = 9;
const textAt = (text, x, y, anchor, bold, role, size = TEXT) => {
  const w = Math.ceil((textWidth(text, bold) * size) / TEXT),
    left = anchor === 'middle' ? x - w / 2 : anchor === 'end' ? x - w : x;
  return { text, x, y, anchor, bold: !!bold, role, size, box: { x: left, y: y + 1 - size, w, h: size + 2 } };
};

/** An open leg is a fault if the part needs it. Signal pins of a box and spare legs can stay open. */
function needed(pin) {
  const { symbol, pins } = pin.of,
    spare = p => symbol.spare?.includes(p.legs[0]);
  if (symbol.type === 'box') return pin.side === 'top' || pin.side === 'bottom';
  return !spare(pin) || !pins.some(p => spare(p) && p.net.pins.length > 1);
}

/** The end of a net: a ground symbol, a supply symbol, a tag with a name, or an open end. */
function drawEnd({ net }, dir) {
  const b = new Block(),
    base = { net: net.key, name: net.name };
  if (net.type === 'signal') {
    const [x, y] = TURN[dir](GAP, 0),
      open = net.pins.length === 1,
      w = open ? 8 : textWidth(net.name) + 14,
      h = open ? 8 : 16,
      box = {
        right: { x, y: y - h / 2, w, h },
        left: { x: x - w, y: y - h / 2, w, h },
        up: { x: x - w / 2, y: y - h, w, h },
        down: { x: x - w / 2, y, w, h }
      }[dir];
    b.line(net, 0, 0, x, y);
    b.tags.push({ ...base, type: open ? 'open' : 'signal', loose: open && needed(net.pins[0]), x, y, dir, box });
    return b.frame(box.x - 1, box.y - 1, box.x + box.w + 1, box.y + box.h + 1);
  }
  const side = dir === 'left' || dir === 'right',
    grow = net.type === 'gnd' ? 'down' : 'up',
    face = side ? grow : dir,
    w = Math.max(24, net.type === 'gnd' ? 0 : textWidth(net.name, true)),
    [x, y] = TURN[dir](side ? Math.max(STUB, ceil10(w / 2 + 2)) : GAP, 0),
    h = net.type === 'gnd' ? 16 : 24,
    box = { x: x - w / 2, y: face === 'up' ? y - h : y, w, h };
  b.line(net, 0, 0, x, y);
  b.tags.push({ ...base, type: net.type, x, y, dir: face, box });
  return b.frame(box.x - 2, box.y - 2, box.x + w + 2, box.y + h + 2);
}

const labelOf = q => ({
  label: q.part.id,
  value: String(q.symbol.value ? q.symbol.value(q.part.props) : '')
});

/** A symbol with two ends. Its first end in the direction of growth is at 0, 0. */
function drawTwo({ q, pin }, dir) {
  const { label, value } = labelOf(q),
    b = new Block(),
    high = q.symbol.high || 12,
    flat = dir === 'right' || dir === 'left',
    [x, y] = TURN[dir](LEAD, 0),
    first = q.pins[0] === pin,
    rot = (ROT[dir] + (first ? 0 : 180)) % 360,
    end = TURN[dir](2 * LEAD, 0);
  const texts = [];
  if (flat) {
    const w = textWidth(label, true),
      v = value ? textWidth(value) + 4 : 0,
      left = x - (w + v) / 2;
    texts.push(textAt(label, left, y - high - 4, 'start', true, 'label'));
    if (value) texts.push(textAt(value, left + w + 4, y - high - 4, 'start', false, 'value'));
  } else {
    texts.push(textAt(label, x + high + 6, value ? y - 2 : y + 4, 'start', true, 'label'));
    if (value) texts.push(textAt(value, x + high + 6, y + 12, 'start', false, 'value'));
  }
  b.symbols.push({
    part: q.part.id,
    kind: q.part.kind,
    type: 'two',
    x,
    y,
    rot,
    label,
    value,
    texts,
    pins: q.pins.map(p => {
      const [px, py] = p === pin ? [0, 0] : end;
      return { name: p.name, legs: p.legs, net: p.net.key, x: px, y: py };
    }),
    box: flat
      ? { x: Math.min(0, end[0]), y: y - high, w: 2 * LEAD, h: 2 * high }
      : { x: x - high, y: Math.min(0, end[1]), w: 2 * high, h: 2 * LEAD }
  });
  return frameSymbol(b);
}
function frameSymbol(b) {
  const [s] = b.symbols;
  for (const r of [s.box, ...s.texts.map(t => t.box)]) b.frame(r.x, r.y, r.x + r.w, r.y + r.h);
  return b;
}

function drawChain({ net, list, far }, dir) {
  const b = new Block(),
    kids = list.map(item => drawTwo(item, dir)),
    farNet = farPin(list[0].q, list[0].pin).net,
    next = drawNode(far, dir);
  if (kids.length === 1) {
    const s = span(kids[0], dir),
      before = ceil10(Math.max(0, -s.a0)),
      after = ceil10(Math.max(far.t === 'end' ? 0 : ROW, s.a1 - 2 * LEAD));
    join(b, net, dir, kids[0], 0, 0);
    lineTo(b, farNet, dir, before + 2 * LEAD, 0, before + 2 * LEAD + after, 0);
    return join(b, farNet, dir, next, before + 2 * LEAD + after, 0);
  }
  const spans = kids.map(k => span(k, dir)),
    before = ceil10(Math.max(0, ...spans.map(s => -s.a0))) + 2 * GAP,
    end = before + 2 * LEAD + ceil10(Math.max(0, ...spans.map(s => s.a1 - 2 * LEAD))) + GAP;
  let c = 0;
  kids.forEach((k, i) => {
    if (i) c += ceil10(spans[i - 1].c1 - spans[i].c0) + GAP;
    lineTo(b, net, dir, GAP, c, before, c);
    b.put(k, ...TURN[dir](before, c));
    lineTo(b, farNet, dir, before + 2 * LEAD, c, end, c);
  });
  lineTo(b, net, dir, 0, 0, GAP, 0);
  lineTo(b, net, dir, GAP, 0, GAP, c);
  lineTo(b, farNet, dir, end, 0, end, c);
  lineTo(b, farNet, dir, end, 0, end + GAP, 0);
  return join(b, farNet, dir, next, end + GAP, 0);
}

function drawNode(n, dir) {
  if (n.t === 'end') return drawEnd(n, dir);
  const { net } = n,
    kids = net.pieces > 1 ? [...n.kids, { t: 'end', net }] : n.kids;
  if (!kids.length) return drawEnd(n, dir);
  if (kids.length === 1) return drawAny(kids[0], dir);
  const b = new Block(),
    upright = dir === 'right' ? kids.filter(k => k.t === 'chain' && k.far.t === 'end') : [],
    ups = upright.filter(k => k.far.net.type === 'supply').map(k => drawChain(k, 'up')),
    downs = upright.filter(k => k.far.net.type === 'gnd').map(k => drawChain(k, 'down')),
    rest = kids.filter(k => !(upright.includes(k) && k.far.net.type !== 'signal')).map(k => drawAny(k, dir));
  let a = 0;
  for (let i = 0; i < Math.max(ups.length, downs.length); i++) {
    const pair = [ups[i], downs[i]].filter(Boolean),
      x = a + ceil10(Math.max(GAP, ...pair.map(k => GAP - k.x0)));
    if (ups[i]) join(b.line(net, x, 0, x, -GAP), net, 'up', ups[i], GAP, x);
    if (downs[i]) join(b.line(net, x, 0, x, GAP), net, 'down', downs[i], GAP, x);
    a = x + ceil10(Math.max(GAP, ...pair.map(k => k.x1)));
    b.line(net, 0, 0, x, 0);
    if (i + 1 === Math.max(ups.length, downs.length) && rest.length) b.line(net, x, 0, a, 0);
  }
  return drawRest(b, net, dir, rest, a);
}
/** Puts blocks side by side after a common line. */
function drawRest(b, net, dir, rest, start) {
  if (!rest.length) return b;
  if (rest.length === 1) return join(b, net, dir, rest[0], start, 0);
  const at = start + GAP;
  let c = 0;
  rest.forEach((k, i) => {
    if (i) c += ceil10(span(rest[i - 1], dir).c1 - span(k, dir).c0) + GAP;
    lineTo(b, net, dir, at, c, at + GAP, c);
    join(b, net, dir, k, at + GAP, c);
  });
  lineTo(b, net, dir, start, 0, at, 0);
  lineTo(b, net, dir, at, 0, at, c);
  return b;
}

const drawAny = (n, dir) =>
  n.t === 'chain' ? drawChain(n, dir) : n.t === 'three' ? drawThree(n) : n.t === 'box' ? drawBox(n) : drawNode(n, dir);

function drawThree({ q, up, down }) {
  const b = new Block(),
    { label, value } = labelOf(q),
    x = LEAD + q.symbol.x,
    at = new Map([
      [q.pins[0], [0, 0]],
      [up[0], [x, -LEAD]],
      [down[0], [x, LEAD]]
    ]),
    tx = LEAD + 28,
    texts = [textAt(label, tx, value ? -2 : 4, 'start', true, 'label')];
  if (value) texts.push(textAt(value, tx, 12, 'start', false, 'value'));
  if (q.symbol.swap)
    for (const [pin, [px, py]] of at) {
      const ty = { [-LEAD]: -28, 0: -4, [LEAD]: 36 }[py];
      texts.push(textAt(pin.legs[0], px + 5, ty, 'start', false, 'leg', SMALL));
    }
  b.symbols.push({
    part: q.part.id,
    kind: q.part.kind,
    type: 'three',
    x: LEAD,
    y: 0,
    rot: 0,
    swapped: !!q.swapped,
    label,
    value,
    texts,
    pins: q.pins.map(p => ({ name: p.name, legs: p.legs, net: p.net.key, x: at.get(p)[0], y: at.get(p)[1] })),
    box: { x: 0, y: -LEAD, w: LEAD + 24, h: 2 * LEAD }
  });
  frameSymbol(b);
  join(b, up[0].net, 'up', drawNode(up[1], 'up'), LEAD, x);
  join(b, down[0].net, 'down', drawNode(down[1], 'down'), LEAD, x);
  return b;
}

/** Puts blocks in a row or a column with free space between them. Gives the place of each entry and the full size. */
function stack(blocks, dir, min) {
  const at = [];
  let c = 0;
  blocks.forEach((k, i) => {
    if (i) c += Math.max(min, ceil10(span(blocks[i - 1], dir).c1 - span(k, dir).c0) + GAP);
    at.push(c);
  });
  return at;
}

/** A row of parts between two boxes. */
function drawDock({ ways, box }) {
  const b = new Block(),
    columns = Math.max(...ways.map(w => w.steps.length)),
    parts = ways.map(w => w.steps.map(s => drawTwo(s, 'right'))),
    all = parts.flat(),
    pad = ceil10(Math.max(0, ...all.map(k => -k.x0), ...all.map(k => k.x1 - 2 * LEAD))),
    step = 2 * LEAD + 2 * pad + ROW,
    pitch = all.length ? ceil10(Math.max(...all.map(k => k.y1 - k.y0))) + GAP : ROW,
    end = columns * step + (columns ? 0 : ROW),
    ys = ways.map((w, i) => i * pitch),
    high = all.length ? Math.min(...all.map(k => k.y0)) : 0,
    child = drawBox(box, ys, [high, ys.at(-1) + GAP]),
    x = end + ceil10(Math.max(0, -child.x0));
  ways.forEach((w, i) => {
    let { net } = w.start,
      from = 0;
    w.steps.forEach((s, j) => {
      const at = j * step + pad;
      b.line(net, from, ys[i], at, ys[i]).put(parts[i][j], at, ys[i]);
      net = farPin(s.q, s.pin).net;
      from = at + 2 * LEAD;
    });
    b.line(net, from, ys[i], x, ys[i]);
  });
  b.put(child, x, 0);
  return { block: b, ys };
}

/** Parts between two pins of the same box, from top to bottom. */
function drawLoop({ way }) {
  const b = new Block(),
    parts = way.steps.map(s => drawTwo(s, 'down')),
    x = ceil10(Math.max(0, ...parts.map(k => -k.x0)));
  let { net } = way.start,
    y = 0;
  b.line(net, 0, 0, x, 0);
  way.steps.forEach((s, i) => {
    if (i) b.line(net, x, y, x, (y += ROW));
    b.put(parts[i], x, y);
    y += 2 * LEAD;
    net = farPin(s.q, s.pin).net;
  });
  return { block: b.line(net, x, y, 0, y), ys: [0, y] };
}

function titleLines(q) {
  const name = AS.parts.get(q.part.kind).name,
    lines = [];
  for (const word of name.split(' ')) {
    const last = lines.length - 1;
    if (last >= 0 && (lines[last] + ' ' + word).length <= 12) lines[last] += ' ' + word;
    else lines.push(word);
  }
  return { id: q.main ? '' : q.part.id, name, lines };
}

/** A box with named pins. ys: the places of the entry pins, for straight lines from the box before it. */
function drawBox({ q, entry, items, left, top, bottom }, ys = entry.map(() => 0), reach = [0, 0]) {
  const b = new Block(),
    title = titleLines(q),
    drawn = side =>
      side.map(e => drawNode(e.next, e.pin.side === 'top' ? 'up' : e.pin.side === 'bottom' ? 'down' : 'left')),
    [L, T, B] = [left, top, bottom].map(drawn),
    pins = [];

  // Left side: the entry pins, then the others below them.
  let y = ys.length ? ys.at(-1) : 0;
  const leftYs = [];
  L.forEach((k, i) => {
    if (i) y += Math.max(ROW, ceil10(L[i - 1].y1 - k.y0));
    else if (ys.length) y += Math.max(ROW, ceil10(reach[1] - ys.at(-1) - k.y0));
    leftYs.push(y);
  });
  // Right side.
  const right = items.map(item =>
      item.t === 'dock'
        ? drawDock(item)
        : item.t === 'loop'
          ? drawLoop(item)
          : { block: drawNode(item.next, 'right'), ys: [0] }
    ),
    rightYs = stack(
      right.map(r => r.block),
      'right',
      ROW
    );
  const rows = [...ys, ...leftYs, ...right.flatMap((r, i) => r.ys.map(v => v + rightYs[i]))],
    names = list => Math.max(0, ...list.map(pin => textWidth(pin.name))),
    leftW = names([...entry, ...left.map(e => e.pin)]),
    rightW = names(items.flatMap(item => item.pins));

  // The middle column has the title and the pins at the top and at the bottom.
  const across = (list, blocks) => {
    const wide = blocks.map((k, i) => {
      const half = textWidth(list[i].pin.name) / 2 + 4;
      return new Block(Math.min(k.x0, -half), 0, Math.max(k.x1, half), 0);
    });
    const at = stack(wide, 'up', ROW),
      x0 = wide.length ? wide[0].x0 : 0,
      x1 = wide.length ? at.at(-1) + wide.at(-1).x1 : 0;
    return { at, x0, w: x1 - x0 };
  };
  const topX = across(top, T),
    bottomX = across(bottom, B),
    titleW = Math.max(textWidth(title.id, true), ...title.lines.map(l => textWidth(l))),
    middle = Math.max(titleW, topX.w, bottomX.w) + 12,
    w = ceil10((leftW + middle + rightW + 12) / 2) * 2,
    lines = title.lines.length + (title.id ? 1 : 0),
    need = 13 * lines + (top.length ? 18 : 8) + (bottom.length ? 18 : 8);
  let y0 = Math.min(rows.length ? Math.min(...rows) - 16 : 0, reach[0] - 6),
    y1 = Math.max(rows.length ? Math.max(...rows) + 16 : 0, reach[1] + 6);
  const more = Math.max(0, need - (y1 - y0));
  y0 = -ceil10(-y0 + more / 2);
  y1 = ceil10(y1 + more / 2);

  const texts = [],
    addPin = (pin, x, py, tx, ty, anchor) => {
      pins.push({ name: pin.name, legs: pin.legs, net: pin.net.key, x, y: py });
      texts.push(textAt(pin.name, tx, ty, anchor, false, pin.net.pins.length === 1 ? 'unused' : 'pin'));
    };
  const line = (net, dir, block, x, py) => {
    const [a, c] = dir === 'left' ? [-x, py] : dir === 'right' ? [x, py] : dir === 'up' ? [-py, x] : [py, x];
    join(b, net, dir, block, a, c);
  };
  const child = new Block();
  entry.forEach((pin, i) => addPin(pin, 0, ys[i], 5, ys[i] + 4, 'start'));
  left.forEach(({ pin }, i) => {
    addPin(pin, 0, leftYs[i], 5, leftYs[i] + 4, 'start');
    line(pin.net, 'left', L[i], 0, leftYs[i]);
  });
  const mid = 5 + leftW + (w - 10 - leftW - rightW) / 2,
    column = (list, blocks, place, dir, py, ty) => {
      const start = Math.round((mid - place.w / 2 - place.x0) / 10) * 10;
      list.forEach(({ pin }, i) => {
        const x = start + place.at[i];
        addPin(pin, x, py, x, ty, 'middle');
        line(pin.net, dir, blocks[i], x, py);
      });
    };
  column(top, T, topX, 'up', y0, y0 + 13);
  column(bottom, B, bottomX, 'down', y1, y1 - 5);
  right.forEach((r, i) => {
    const space = STUB + ceil10(Math.max(0, -r.block.x0));
    items[i].pins.forEach((pin, j) => {
      const py = rightYs[i] + r.ys[j];
      addPin(pin, w, py, w - 5, py + 4, 'end');
      b.line(pin.net, w, py, w + space, py);
    });
    b.put(r.block, w + space, rightYs[i]);
  });
  let ty = (y0 + (top.length ? 18 : 0) + y1 - (bottom.length ? 18 : 0)) / 2 - (13 * lines) / 2 + 10;
  for (const [i, t] of [title.id, ...title.lines].filter(Boolean).entries()) {
    texts.push(textAt(t, mid, ty, 'middle', !i, i ? 'value' : 'label'));
    ty += 13;
  }
  child.symbols.push({
    part: q.part.id,
    kind: q.part.kind,
    type: 'box',
    x: w / 2,
    y: (y0 + y1) / 2,
    rot: 0,
    label: title.id || title.name,
    value: title.name,
    texts,
    pins,
    box: { x: 0, y: y0, w, h: y1 - y0 }
  });
  return b.put(frameSymbol(child), 0, 0);
}

function drawRoot(root) {
  if (root.t === 'box') return drawBox(root);
  const b = new Block();
  if (root.t === 'battery') {
    const { q, up, down } = root;
    b.put(drawTwo({ q, pin: q.pins[0] }, 'down'), 0, 0);
    join(b, q.pins[0].net, 'up', drawEnd(up, 'up'), 0, 0);
    return join(b, q.pins[1].net, 'down', drawEnd(down, 'down'), 2 * LEAD, 0);
  }
  const net = root.from.net;
  b.put(drawEnd(root.from, 'left'), 0, 0);
  return join(b, net, 'right', drawAny(root.next, 'right'), 0, 0);
}

// ---------- The page ----------
/** Joins straight pieces, and finds the places where three or more ends meet. */
function tidy(lines, ends) {
  const key = (x, y) => `${x},${y}`,
    pins = new Map();
  for (const e of ends) pins.set(key(e.x, e.y), (pins.get(key(e.x, e.y)) || 0) + 1);
  for (let again = true; again;) {
    again = false;
    const at = new Map();
    for (const l of lines) for (const k of [key(l.x1, l.y1), key(l.x2, l.y2)]) at.set(k, [...(at.get(k) || []), l]);
    for (const [k, list] of at) {
      const [p, q] = list;
      if (list.length !== 2 || p === q || pins.has(k)) continue;
      const flat = l => l.y1 === l.y2;
      if (flat(p) !== flat(q)) continue;
      const xs = [p.x1, p.x2, q.x1, q.x2],
        ys = [p.y1, p.y2, q.y1, q.y2];
      Object.assign(p, { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) });
      lines.splice(lines.indexOf(q), 1);
      again = true;
      break;
    }
  }
  const dots = new Map();
  for (const net of new Set(lines.map(l => l.net))) {
    const own = lines.filter(l => l.net === net);
    for (const [x, y] of own.flatMap(l => [
      [l.x1, l.y1],
      [l.x2, l.y2]
    ])) {
      let n = pins.get(key(x, y)) || 0;
      for (const l of own) n += (l.x1 === x && l.y1 === y) || (l.x2 === x && l.y2 === y) ? 1 : onLine(l, x, y) ? 2 : 0;
      if (n > 2) dots.set(key(x, y), { net, x, y });
    }
  }
  return [...dots.values()];
}
const onLine = (l, x, y) =>
  l.y1 === l.y2
    ? y === l.y1 && x > Math.min(l.x1, l.x2) && x < Math.max(l.x1, l.x2)
    : x === l.x1 && y > Math.min(l.y1, l.y2) && y < Math.max(l.y1, l.y2);

/** The first block is on the left. The other blocks fill columns on its right side. */
function place(blocks) {
  const page = new Block();
  if (!blocks.length) return page;
  const [first, ...others] = blocks,
    limit = Math.max(COLUMN, first.y1 - first.y0);
  let x = 0,
    y = 0,
    width = 0;
  const add = b => {
    page.put(b, x - Math.floor(b.x0 / 10) * 10, y - Math.floor(b.y0 / 10) * 10);
    y += ceil10(b.y1 - b.y0) + 3 * GAP;
    width = Math.max(width, ceil10(b.x1 - b.x0));
  };
  const column = () => {
    x += width + 4 * GAP;
    y = width = 0;
  };
  add(first);
  column();
  for (const b of others) {
    if (y && y + b.y1 - b.y0 > limit) column();
    add(b);
  }
  return page;
}

const SHORTS = {
  '5V': '5V and GND are connected. This is a short circuit.',
  '3V3': '3V3 and GND are connected. This is a short circuit.',
  '5V-3V3': '5V and 3V3 are connected. This damages the Uno.'
};
const EMPTY = 'There are no parts yet. Add parts to the breadboard. Then the diagram shows them.';

/**
 * The circuit diagram of a project. The same project always gives the same diagram.
 * symbols: x, y is the middle, rot turns the drawing, pins have the place of each leg, box is the frame.
 * tags: the ends of a net. The type is signal, supply, gnd or open. loose: an open leg that needs a connection.
 * notes: texts for the full diagram, for example a warning.
 */
AS.diagram = function (project) {
  const read = readNets(project),
    plan = read.parts.length ? new Plan(read) : { roots: [] },
    page = place(plan.roots.map(drawRoot)),
    empty = read.parts.every(q => q.uno && !q.pins.length),
    texts = empty ? [EMPTY] : read.shorts.map(s => SHORTS[s]);
  if (empty) Object.assign(page, new Block());
  const top = MARGIN + (texts.length ? texts.length * 18 + GAP : 0),
    dx = MARGIN - page.x0,
    dy = top - page.y0,
    out = new Block().put(page, dx, dy),
    notes = texts.map((t, i) => ({ ...textAt(t, MARGIN, MARGIN + 10 + i * 18, 'start', true, 'note'), bad: !empty }));
  const { symbols, lines, tags } = out,
    dots = tidy(lines, [...symbols.flatMap(s => s.pins), ...tags]);
  return {
    w: ceil10(Math.max(out.x1, ...notes.map(n => n.box.x + n.box.w)) + MARGIN),
    h: ceil10(Math.max(out.y1, ...notes.map(n => n.box.y + n.box.h)) + MARGIN),
    symbols,
    lines,
    dots,
    tags,
    notes,
    empty
  };
};

/** The connections as text, one sentence for each net. at: one leg of the net. */
AS.connections = function (project) {
  const { nets } = readNets(project),
    nameOf = pin => (pin.of.uno ? `Uno ${pin.name}` : `${pin.of.part.id} ${pin.name}`),
    out = [];
  for (const net of nets.values()) {
    const [first, ...others] = net.pins.map(nameOf);
    if (!first) continue;
    const text = !others.length
      ? `${first} is not connected.`
      : others.length === 1
        ? `${first} is connected to ${others[0]}.`
        : `${net.name} connects ${[first, ...others.slice(0, -1)].join(', ')} and ${others.at(-1)}.`;
    out.push({
      net: net.key,
      name: net.name,
      at: { part: net.pins[0].of.part.id, pin: net.pins[0].legs[0] },
      open: !others.length,
      text
    });
  }
  return out.sort((a, b) => a.open - b.open);
};
