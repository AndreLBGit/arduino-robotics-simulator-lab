// The circuit diagram next to the breadboard. AS.diagram makes it from the project. Nothing of it goes into the project.
import AS from '../as.js';

const PNG_SCALE = 2,
  SMALLEST = 0.2,
  LARGEST = 5,
  SIDE_BY_SIDE = 720,
  SAME_VOLTAGE = 0.05;

/** The condition of a running part that its symbol can show. */
function conditionOf(P) {
  if (!P) return null;
  const { b = 0, burned = false, down = false } = P.st;
  return {
    light: P.kind === 'led' ? Math.round(b * 10) / 10 : 0,
    burned: !!burned,
    closed: P.kind === 'button' && down
  };
}

AS.DiagramView = class {
  constructor(ws) {
    this.ws = ws;
    this.app = ws.app;
    this.view = { x: 0, y: 0, k: 1 };
    this.touches = new Map();
    this.shown = new Map();
    const E = AS.el,
      B = AS.btn;
    this.button = B({ icon: 'diagram', label: 'Circuit diagram', on: () => this.toggle() });
    this.button.setAttribute('aria-pressed', 'false');
    this.sheet = E('div', { class: 'dsheet' });
    // The voltage is not in the live region. A screen reader would say each new value.
    this.now = E('span', { role: 'status' });
    this.volts = E('span', { class: 'dvolts' });
    this.list = E('ul', {});
    this.bList = B({ icon: 'tidy', label: 'Show the list of connections', on: () => this.showList(!this.listed) });
    this.saves = [
      B({ text: 'SVG', label: 'Save the diagram as SVG', on: () => this.saveSvg() }),
      B({ text: 'PNG', label: 'Save the diagram as PNG', on: () => this.savePng() })
    ];
    this.words = E('div', { class: 'dlist unseen', role: 'region', 'aria-label': 'List of connections' }, this.list);
    this.el = E(
      'section',
      { class: 'diagram', hidden: true, 'aria-label': 'Circuit diagram' },
      E(
        'header',
        {},
        E('strong', {}, 'Circuit diagram'),
        B({ icon: 'minus', class: 'dzoom', label: 'Zoom out of the diagram', on: () => this.zoomBy(1 / 1.25) }),
        B({ icon: 'fit', label: 'Show the full diagram', on: () => this.fit() }),
        B({ icon: 'plus', class: 'dzoom', label: 'Zoom in on the diagram', on: () => this.zoomBy(1.25) }),
        this.bList,
        this.saves,
        B({ icon: 'close', label: 'Close the diagram', on: () => this.toggle(false) })
      ),
      this.sheet,
      this.words,
      E('p', { class: 'dnow' }, this.now, this.volts)
    );
    this.bList.setAttribute('aria-pressed', 'false');
    this.listen();
    this.seen = new ResizeObserver(() => this.open && (this.split(), this.auto ? this.fit() : this.applyView()));
    for (const e of [ws.root, this.sheet]) this.seen.observe(e);
    ws.app.signal.addEventListener('abort', () => {
      this.seen.disconnect();
      ws.root.classList.remove('dside', 'dbelow', 'dchosen');
    });
  }
  get open() {
    return !this.el.hidden;
  }
  toggle(on = !this.open) {
    const focused = this.el.contains(document.activeElement);
    this.el.hidden = !on;
    this.button.setAttribute('aria-pressed', String(on));
    this.split();
    if (on) {
      this.key = '';
      this.update();
      this.fit();
    } else {
      this.pin(null);
      if (focused) this.button.focus();
    }
    if (this.ws.auto) this.ws.fitAll();
    else this.ws.applyView();
  }
  /** The diagram is on the right side of a wide stage, and below the breadboard on a narrow stage. */
  split() {
    const { root } = this.ws,
      wide = root.clientWidth >= SIDE_BY_SIDE;
    root.classList.toggle('dside', this.open && wide);
    root.classList.toggle('dbelow', this.open && !wide);
  }

  // ---------- Drawing ----------
  /** Draws the diagram again if the circuit is different. */
  update() {
    if (!this.open) return;
    const { project } = this.app;
    if (project !== this.project) {
      this.project = project;
      this.auto = true;
      this.pinned = null;
      this.key = '';
    }
    const { parts, wires } = project,
      key = JSON.stringify([parts, wires.map(w => [w.a, w.b])]);
    if (key !== this.key) {
      this.key = key;
      this.draw();
      this.frame();
    }
    this.remark();
  }
  propsOf(id) {
    return this.app.project.parts.find(p => p.id === id)?.props;
  }
  draw() {
    const d = (this.d = AS.diagram(this.app.project)),
      focus = document.activeElement?.closest('.dsheet [data-part]')?.dataset.part;
    this.sheet.innerHTML = AS.diagramSvg(d, { props: id => this.propsOf(id) });
    this.svg = this.sheet.firstChild;
    this.svg.setAttribute('role', 'group');
    this.svg.setAttribute('aria-label', d.empty ? d.notes[0].text : 'Circuit diagram');
    this.shown.clear();
    this.marks = AS.svg('g', { class: 'dmarks' });
    this.svg.append(this.marks);
    const hits = AS.svg('g', { class: 'dhits', 'aria-hidden': 'true' });
    for (const l of d.lines) hits.append(AS.svg('path', { 'data-net': l.net, d: `M${l.x1} ${l.y1}L${l.x2} ${l.y2}` }));
    for (const t of d.tags) {
      const { x, y, w, h } = t.box;
      hits.append(AS.svg('rect', { 'data-net': t.net, x, y, width: w, height: h }));
    }
    this.svg.querySelector('.dparts').before(hits);
    for (const s of d.symbols) {
      const g = this.partEl(s.part);
      g.setAttribute('tabindex', '0');
      g.setAttribute('role', 'button');
      g.setAttribute('aria-label', [...new Set([AS.parts.get(s.kind).name, s.label])].join(' '));
      const { x, y, w, h } = s.box;
      g.prepend(AS.svg('rect', { class: 'dbody', x, y, width: w, height: h }));
      if (s.part === focus) g.focus({ preventScroll: true });
    }
    for (const b of this.saves) b.disabled = d.empty;
    this.connections = AS.connections(this.app.project);
    this.list.replaceChildren(
      ...(this.connections.length
        ? this.connections.map(c =>
            AS.el(
              'li',
              {},
              AS.el('button', { type: 'button', 'data-net': c.net, onclick: () => this.pin(c.at, true) }, c.text)
            )
          )
        : [AS.el('li', {}, 'There are no connections.')])
    );
    if (this.auto) this.fit();
    else this.applyView();
  }
  partEl(id) {
    return [...this.svg.querySelectorAll('.dparts > [data-part]')].find(g => g.dataset.part === id);
  }
  /** Shows the light of an LED, a pressed button and the voltage of the marked line during a run. */
  frame() {
    if (!this.open || !this.d) return;
    const { sim } = this.app;
    for (const s of this.d.symbols) {
      if (s.type === 'box') continue;
      const state = sim.state === 'idle' ? null : conditionOf(sim.part(s.part)),
        props = this.propsOf(s.part) || {},
        key = JSON.stringify([state, props.on, props.color]);
      if (this.shown.get(s.part) === key) continue;
      this.shown.set(s.part, key);
      const g = this.partEl(s.part).querySelector('.dsymbol');
      g.innerHTML = AS.symbolSvg(s, state, props);
    }
    this.say();
  }

  // ---------- Selection, the same as on the breadboard ----------
  select(id, x, y) {
    const { ws } = this,
      part = this.app.project.parts.find(p => p.id === id);
    if (!part) return;
    this.chosen = id;
    ws.show(ws.bounds([part]));
    ws.select(part.kind === 'uno' ? null : { part: id });
    this.refresh();
    ws.card.show({ part: id }, x, y);
  }
  /** Marks a full net in both views. A second click on the same line removes the mark. */
  pin(at, keep) {
    const { ws } = this,
      net = at && ws.nl.netOf(at.part, at.pin);
    this.pinned = !at || (!keep && this.pinnedNet === net) ? null : at;
    this.remark();
  }
  /** Draws the mark again on the breadboard and here. */
  remark() {
    this.ws._hk = null;
    this.ws.highlight(null);
    this.refresh();
  }
  /** The place of the marked net, if its part is in the project. */
  get mark() {
    return this.pinned && this.ws.nl.byId.has(this.pinned.part) ? this.pinned : null;
  }
  get pinnedNet() {
    return this.mark && this.ws.nl.netOf(this.mark.part, this.mark.pin);
  }
  /** Marks the selected part, and the nets that have a mark on the breadboard. */
  refresh() {
    if (!this.open || !this.d) return;
    const { ws } = this,
      wire = ws.sel?.wire && this.app.project.wires.find(w => w.id === ws.sel.wire),
      ids = ws.group.many ? ws.group.parts : new Set(ws.sel?.part ? [ws.sel.part] : []),
      nets = new Set([this.pinnedNet, wire && ws.nl.netOf(wire.a.part, wire.a.pin), ws.hotNet].filter(Boolean));
    if (this.chosen !== ws.sel?.part) this.chosen = null;
    ws.root.classList.toggle('dchosen', !!this.chosen);
    this.marks.innerHTML = this.d.symbols
      .filter(s => ids.has(s.part))
      .map(s => {
        const all = [s.box, ...s.texts.map(t => t.box)],
          x = Math.min(...all.map(b => b.x)) - 4,
          y = Math.min(...all.map(b => b.y)) - 4,
          w = Math.max(...all.map(b => b.x + b.w)) + 4 - x,
          h = Math.max(...all.map(b => b.y + b.h)) + 4 - y;
        return `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
      })
      .join('');
    for (const g of this.svg.querySelectorAll('.dlines [data-net], .ddots [data-net], .dtags [data-net]'))
      g.classList.toggle('on', nets.has(g.dataset.net));
    for (const g of this.svg.querySelectorAll('.dparts > [data-part]'))
      g.setAttribute('aria-pressed', String(ids.has(g.dataset.part)));
    for (const b of this.list.querySelectorAll('button'))
      b.setAttribute('aria-pressed', String(nets.has(b.dataset.net)));
    this.say();
  }
  say() {
    const c = this.mark && this.connections.find(q => q.net === this.pinnedNet),
      write = (e, text) => e.textContent !== text && (e.textContent = text);
    write(this.now, c ? c.text : '');
    write(this.volts, c ? this.voltage() : '');
  }
  /** The voltage of the marked net. The multimeter can divide this net into two sides. */
  voltage() {
    const { ws } = this,
      [a, b] = ws.meter.gap || [];
    if (a && ws.nl.netOf(a.part, a.pin) === this.pinnedNet) {
      const sides = [a, b].map(e => ws.volts(e)),
        [x, y] = sides.map(parseFloat);
      if (sides[0] !== sides[1] && !(Math.abs(x - y) < SAME_VOLTAGE))
        return `The two sides of the multimeter: ${sides.join(' / ')}`;
    }
    return ws.volts(this.pinned);
  }
  showList(on) {
    this.listed = on;
    this.words.classList.toggle('unseen', !on);
    this.bList.setAttribute('aria-pressed', String(on));
  }

  // ---------- Zoom and move ----------
  applyView() {
    if (!this.svg) return;
    const { x, y, k } = this.view,
      { clientWidth: w, clientHeight: h } = this.sheet;
    this.svg.setAttribute('width', w);
    this.svg.setAttribute('height', h);
    if (w && h) this.svg.setAttribute('viewBox', `${-x / k} ${-y / k} ${w / k} ${h / k}`);
  }
  fit() {
    const { clientWidth: w, clientHeight: h } = this.sheet,
      { d } = this;
    if (!d || !w || !h) return;
    const k = AS.util.clamp(Math.min(w / d.w, h / d.h), SMALLEST, 1.6);
    this.auto = true;
    this.view = { k, x: Math.max(0, (w - d.w * k) / 2), y: Math.max(0, (h - d.h * k) / 2) };
    this.applyView();
  }
  zoomAt(x, y, f) {
    const v = this.view,
      k = AS.util.clamp(v.k * f, SMALLEST, LARGEST);
    this.auto = false;
    this.view = { k, x: x - ((x - v.x) * k) / v.k, y: y - ((y - v.y) * k) / v.k };
    this.applyView();
  }
  zoomBy(f) {
    this.zoomAt(this.sheet.clientWidth / 2, this.sheet.clientHeight / 2, f);
  }
  move(dx, dy) {
    this.auto = false;
    this.view.x += dx;
    this.view.y += dy;
    this.applyView();
  }
  listen() {
    const s = this.sheet,
      at = e => {
        const r = s.getBoundingClientRect();
        return { x: e.clientX - r.left, y: e.clientY - r.top };
      },
      middle = () => {
        const [a, b] = [...this.touches.values()];
        return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) || 1 };
      };
    s.addEventListener('pointerdown', e => {
      if (e.button) return;
      this.ws.card.hide();
      this.touches.set(e.pointerId, at(e));
      this.tap = this.touches.size === 1 ? { at: at(e), touch: e.pointerType !== 'mouse' } : null;
      s.setPointerCapture(e.pointerId);
    });
    s.addEventListener('pointermove', e => {
      const from = this.touches.get(e.pointerId),
        to = at(e);
      if (!from) return;
      if (this.tap && Math.hypot(to.x - this.tap.at.x, to.y - this.tap.at.y) < (this.tap.touch ? 9 : 4)) return;
      this.tap = null;
      if (this.touches.size === 2) {
        const a = middle();
        this.touches.set(e.pointerId, to);
        const b = middle();
        this.move(b.x - a.x, b.y - a.y);
        this.zoomAt(b.x, b.y, b.d / a.d);
      } else {
        this.touches.set(e.pointerId, to);
        this.move(to.x - from.x, to.y - from.y);
      }
    });
    s.addEventListener('pointerup', e => {
      this.touches.delete(e.pointerId);
      if (this.tap) this.click(this.tap, e);
      this.tap = null;
    });
    s.addEventListener('pointercancel', e => {
      this.touches.delete(e.pointerId);
      this.tap = null;
    });
    s.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        const p = at(e);
        if (e.ctrlKey || e.metaKey) this.zoomAt(p.x, p.y, Math.exp(AS.util.clamp(-e.deltaY * 0.01, -0.22, 0.22)));
        else if (e.shiftKey && !e.deltaX) this.move(-e.deltaY, 0);
        else this.move(-e.deltaX, -e.deltaY);
      },
      { passive: false }
    );
    this.el.addEventListener('keydown', e => this.press(e));
  }
  /** The part or the net at a place on the sheet. A finger can be a little beside a line. */
  hit({ at, touch }) {
    const { x, y, k } = this.view,
      px = (at.x - x) / k,
      py = (at.y - y) / k,
      away = b => Math.hypot(Math.max(b.x - px, 0, px - b.x - b.w), Math.max(b.y - py, 0, py - b.y - b.h)),
      part = this.d.symbols.find(s => [s.box, ...s.texts.map(t => t.box)].some(b => !away(b)));
    if (part) return { part: part.part };
    const near = [
      ...this.d.lines.map(l => ({
        net: l.net,
        d: away({
          x: Math.min(l.x1, l.x2),
          y: Math.min(l.y1, l.y2),
          w: Math.abs(l.x1 - l.x2),
          h: Math.abs(l.y1 - l.y2)
        })
      })),
      ...this.d.tags.map(t => ({ net: t.net, d: away(t.box) }))
    ].reduce((a, b) => (b.d < a.d ? b : a), { d: (touch ? 18 : 7) / k });
    return { net: near.net };
  }
  click(tap, e) {
    const { part, net } = this.hit(tap),
      r = this.ws.root.getBoundingClientRect();
    if (part) this.select(part, e.clientX - r.left, e.clientY - r.top);
    else if (net) this.pin(this.connections.find(c => c.net === net)?.at);
    else {
      this.pin(null);
      this.ws.select(null);
    }
  }
  press(e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const part = e.target.closest('.dparts > [data-part]'),
      go = { ArrowLeft: [40, 0], ArrowRight: [-40, 0], ArrowUp: [0, 40], ArrowDown: [0, -40] }[e.key];
    if (part && (e.key === 'Enter' || e.key === ' ')) {
      const r = this.ws.root.getBoundingClientRect(),
        b = part.getBoundingClientRect();
      this.select(part.dataset.part, b.right - r.left, b.top - r.top);
    } else if (part && go) this.move(...go);
    else if (e.key === '+' || e.key === '=') this.zoomBy(1.25);
    else if (e.key === '-') this.zoomBy(1 / 1.25);
    else if (e.key === '0') this.fit();
    else return;
    e.preventDefault();
    e.stopPropagation();
  }

  // ---------- Save ----------
  get picture() {
    return AS.diagramSvg(this.d, { props: id => this.propsOf(id) });
  }
  fileName(type) {
    const name = (this.app.project.name || '').replace(/[^\p{L}\p{M}\p{N}]+/gu, '_').replace(/^_+|_+$/g, '');
    return `${name || 'circuit'}_diagram.${type}`;
  }
  saveSvg() {
    AS.download(this.fileName('svg'), this.picture, 'image/svg+xml');
  }
  async savePng() {
    try {
      const image = new Image();
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(this.picture);
      await image.decode();
      const canvas = AS.el('canvas', {});
      canvas.width = this.d.w * PNG_SCALE;
      canvas.height = this.d.h * PNG_SCALE;
      canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
      const blob = await new Promise(done => canvas.toBlob(done, 'image/png'));
      if (!blob) throw new Error('no picture');
      AS.download(this.fileName('png'), blob, 'image/png');
    } catch {
      AS.toast('The browser cannot make this picture. Save the diagram as SVG.', 'bad');
    }
  }
};
