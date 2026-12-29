// The work area: draws the project, and lets the user place parts, make wires and use the parts.
import AS from '../as.js';

// Runs fn one time, when the person releases the key or leaves the element. With no code, each key counts.
function onRelease(element, fn, code) {
  const off = e => {
    if (code !== undefined && e.type === 'keyup' && e.code !== code) return;
    fn();
    element.removeEventListener('keyup', off);
    element.removeEventListener('blur', off);
  };
  element.addEventListener('keyup', off);
  element.addEventListener('blur', off);
}

AS.Workspace = class {
  constructor(app, root) {
    this.app = app;
    this.root = root;
    this.view = { x: 40, y: 40, k: 1.4 };
    this.views = new Map();
    this.wireEls = new Map();
    this.sel = null;
    this.mode = null;
    this.pending = null;
    this.placing = null;
    this.touches = new Map();
    this.xray = false;
    this.group = new AS.Group(this);
    this.at = null; // the pointer on the work area
    this.lift = null; // wire ends that move with a group
    this.diagram = new AS.DiagramView(this);
    const E = AS.el,
      S = AS.svg;
    this.svg = S('svg', { class: 'mat', role: 'application', 'aria-label': 'Circuit work area' });
    this.svg.innerHTML = `<defs>${AS.viewDefs()}</defs>`;
    this.g = S('g');
    this.svg.append(this.g);
    this.L = {};
    for (const n of ['boards', 'xray', 'hl', 'parts', 'wires', 'guide', 'oper', 'over']) {
      this.L[n] = S('g', { class: 'l-' + n });
      this.g.append(this.L[n]);
    }
    this.ctl = E('div', { class: 'ctls' });
    this.tip = E('div', { class: 'tip', hidden: true });
    this.hint = E('div', { class: 'hint', hidden: true, role: 'status' });
    this.tools = E(
      'div',
      { class: 'tools' },
      AS.btn({ icon: 'minus', label: 'Zoom out', on: () => this.zoomBy(1 / 1.25) }),
      AS.btn({ icon: 'fit', label: 'Show all', on: () => this.fitAll(true) }),
      AS.btn({ icon: 'plus', label: 'Zoom in', on: () => this.zoomBy(1.25) }),
      AS.el('i', { class: 'sepv' }),
      (this.bS = AS.btn({
        icon: 'frame',
        label: 'Select many items: drag a frame',
        key: 'S',
        on: () => this.setFraming(!this.framing)
      })),
      AS.btn({ icon: 'note', label: 'Add a note', on: () => this.startPlacing('note') }),
      (this.bX = AS.btn({
        icon: 'xray',
        label: 'Show the connections inside the breadboard',
        on: () => {
          this.xray = !this.xray;
          this.bX.setAttribute('aria-pressed', this.xray);
          this.drawXray();
        }
      })),
      (this.bM = AS.btn({
        icon: 'meter',
        label: 'Multimeter: volts, current and resistance',
        on: () => this.meter.set(!this.meter.open)
      })),
      this.diagram.button,
      (this.bI = AS.btn({
        icon: 'info',
        label: 'Explain: click a port or a part',
        on: () => this.setExplain(!this.explain)
      })),
      (this.bW = AS.btn({ icon: 'keys', label: 'Make a wire with the keyboard', on: () => this.wireByName() }))
    );
    // The first lessons have fewer tools. The button "More tools" shows the others.
    const kids = [...this.tools.children],
      note = kids.find(b => b.title.startsWith('Add a note'));
    for (const [b, n] of [
      [kids[3], 2],
      [this.bS, 6],
      [note, 6],
      [this.bX, 2],
      [this.bM, 9],
      [this.diagram.button, 2],
      [this.bI, 2],
      [this.bW, 6]
    ])
      b.setAttribute('data-from', n);
    // On a phone, two fingers do the zoom. These tools are behind the button "More tools".
    for (const b of [kids[0], kids[2], this.bS, note, this.bW]) b.classList.add('notphone');
    const more = AS.btn({
      icon: 'more',
      label: 'More tools',
      on: () => more.setAttribute('aria-expanded', String(this.tools.classList.toggle('open')))
    });
    more.classList.add('moretools');
    more.setAttribute('aria-expanded', 'false');
    this.tools.append(more);
    this.bS.setAttribute('aria-pressed', 'false');
    this.bX.setAttribute('aria-pressed', 'false');
    this.bM.setAttribute('aria-pressed', 'false');
    this.bI.setAttribute('aria-pressed', 'false');
    this.card = new AS.InfoCard(this);
    this.meter = new AS.MeterTool(this);
    root.append(this.svg, this.ctl, this.hint, this.tools, this.diagram.el, this.meter.el, this.tip, this.card.el);
    const s = this.svg;
    s.addEventListener('pointerdown', e => this.down(e));
    s.addEventListener('pointermove', e => this.move(e));
    s.addEventListener('pointerup', e => this.up(e));
    s.addEventListener('pointercancel', e => {
      this.touches.delete(e.pointerId);
      this.abort();
    });
    s.addEventListener('pointerleave', e => {
      this.at = null;
      // A finger leaves after each tap. The card must stay then.
      if (!this.explain || e.pointerType === 'mouse') this.hover(null);
    });
    s.addEventListener('contextmenu', e => {
      e.preventDefault();
      this.cancel();
    });
    s.addEventListener(
      'wheel',
      e => {
        e.preventDefault();
        if (e.ctrlKey || e.metaKey)
          this.zoomAt(
            e.clientX,
            e.clientY,
            Math.exp(AS.util.clamp(-e.deltaY * (e.deltaMode ? 0.05 : 0.01), -0.22, 0.22))
          );
        else {
          this.view.x -= e.shiftKey && !e.deltaX ? e.deltaY : e.deltaX;
          this.view.y -= e.shiftKey && !e.deltaX ? 0 : e.deltaY;
          this.applyView();
        }
      },
      { passive: false }
    );
    s.addEventListener('keydown', e => this.key(e));
    s.addEventListener('dblclick', e => {
      const p = this.partAt(this.grid(e));
      if (p && p.kind === 'note') this.app.editNote();
    });
    s.addEventListener('focusin', e => {
      const g = e.target.closest && e.target.closest('[data-id]');
      if (g && !this.mode && this.byKeyboard && !this.meter.open) this.select({ part: g.dataset.id });
    });
    document.addEventListener(
      'keydown',
      () => {
        this.byKeyboard = true;
      },
      { capture: true, signal: app.signal }
    );
    document.addEventListener(
      'pointerdown',
      () => {
        this.byKeyboard = false;
      },
      { capture: true, signal: app.signal }
    );
    // Space and drag moves the view. A push button keeps the Space key while the sketch runs.
    document.addEventListener(
      'keydown',
      e => {
        if (e.key !== ' ' || !this.at || !(e.target === document.body || s.contains(e.target))) return;
        const id = e.target.closest('[data-id]')?.dataset.id,
          p = id && this.app.project.parts.find(q => q.id === id);
        if (p && p.kind === 'button' && this.buttonsWork) return;
        if (p && this.app.sim.state !== 'idle' && ['switch', 'joystick'].includes(p.kind)) return;
        e.preventDefault();
        e.stopPropagation();
        this.setSpace(true);
      },
      { capture: true, signal: app.signal }
    );
    document.addEventListener('keyup', e => e.key === ' ' && this.setSpace(false), { signal: app.signal });
    window.addEventListener('blur', () => this.setSpace(false), { signal: app.signal });
    this.seen = new ResizeObserver(() => {
      if (this.auto) this.fitAll();
      else this.app.map?.draw();
    });
    this.seen.observe(root);
    this.auto = true;
  }

  // ---------- Positions ----------
  grid(e) {
    const r = this.svg.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - this.view.x) / this.view.k / 10,
      y: (e.clientY - r.top - this.view.y) / this.view.k / 10
    };
  }
  screen(x, y) {
    return { x: x * 10 * this.view.k + this.view.x, y: y * 10 * this.view.k + this.view.y };
  }
  applyView() {
    const v = this.view;
    this.g.setAttribute('transform', `translate(${v.x} ${v.y}) scale(${v.k})`);
    const d = 20 * v.k;
    this.svg.style.backgroundSize = `${d}px ${d}px`;
    this.svg.style.backgroundPosition = `${v.x}px ${v.y}px`;
    this.placeControls();
    this.tip.hidden = true;
    this.app.map?.draw();
  }
  setSpace(on) {
    this.space = on;
    this.svg.classList.toggle('hand', on);
  }
  zoomAt(cx, cy, f) {
    const r = this.svg.getBoundingClientRect(),
      v = this.view,
      k = AS.util.clamp(v.k * f, 0.2, 6),
      x = cx - r.left,
      y = cy - r.top;
    v.x = x - ((x - v.x) * k) / v.k;
    v.y = y - ((y - v.y) * k) / v.k;
    v.k = k;
    this.auto = false;
    this.applyView();
  }
  zoomBy(f) {
    const r = this.svg.getBoundingClientRect();
    this.zoomAt(r.left + r.width / 2, r.top + r.height / 2, f);
  }
  bounds(list) {
    let x0 = 1e9,
      y0 = 1e9,
      x1 = -1e9,
      y1 = -1e9;
    for (const p of list || this.app.project.parts) {
      const b = AS.clip.box(p);
      x0 = Math.min(x0, b.x);
      x1 = Math.max(x1, b.x + b.w);
      y0 = Math.min(y0, b.y);
      y1 = Math.max(y1, b.y + b.h);
    }
    const C = this.app.coach;
    if (!list && C && C.active)
      for (const a of C.list)
        if (a.type === 'part') {
          const b = this.bounds([a]);
          x0 = Math.min(x0, b.x);
          x1 = Math.max(x1, b.x + b.w);
          y0 = Math.min(y0, b.y);
          y1 = Math.max(y1, b.y + b.h);
        }
    if (!list)
      for (const w of this.app.project.wires)
        for (const [x, y] of w.via) {
          x0 = Math.min(x0, x);
          x1 = Math.max(x1, x);
          y0 = Math.min(y0, y);
          y1 = Math.max(y1, y);
        }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  }
  fitAll(user) {
    const r = this.svg.getBoundingClientRect();
    if (r.width < 40 || r.height < 40) return;
    if (user) this.auto = true;
    const b = this.bounds(),
      m = 22,
      C = this.app.coach,
      small = AS.small(),
      // The compact panel changes the height of the diagram. Its own effect must not decide.
      height = this.root.classList.contains('dbelow') ? this.root.clientHeight / 2 : r.height,
      tight = this.root.classList.toggle('tight', this.meter.open && !small && (r.width < 560 || height < 371)),
      panel = this.meter.el,
      left = small || !panel.offsetWidth ? 0 : panel.offsetWidth + 10,
      top = small
        ? 12 + panel.offsetHeight
        : this.app.learn.lesson && !tight
          ? Math.max(70, C && !C.bar.hidden ? C.bar.offsetHeight + 24 : 0)
          : 14,
      bot = small ? this.tools.offsetHeight + 16 : 66,
      k = AS.util.clamp(Math.min((r.width - left - 2 * m) / (b.w * 10), (r.height - top - bot) / (b.h * 10)), 0.2, 3);
    this.view.k = k;
    this.view.x = left + (r.width - left - b.w * 10 * k) / 2 - b.x * 10 * k;
    this.view.y = top + (r.height - top - bot - b.h * 10 * k) / 2 - b.y * 10 * k;
    this.applyView();
  }
  /** Moves and zooms the view to a box. pad: free space around it in px. */
  fitBox(b, pad) {
    const r = this.svg.getBoundingClientRect();
    if (r.width < 40) return;
    const bot = this.tools.offsetHeight + 12,
      k = AS.util.clamp(
        Math.min((r.width - 2 * pad) / (Math.max(b.w, 1) * 10), (r.height - bot - 2 * pad) / (Math.max(b.h, 1) * 10)),
        0.4,
        1.7
      );
    this.auto = false;
    this.view.k = k;
    this.view.x = r.width / 2 - (b.x + b.w / 2) * 10 * k;
    this.view.y = (r.height - bot) / 2 - (b.y + b.h / 2) * 10 * k;
    this.applyView();
  }
  reveal(ref) {
    // makes a part visible and marks it for a moment
    const p = this.app.project.parts.find(q => q.id === ref.part);
    if (!p) return;
    this.show(this.bounds([p]));
    if (p.kind !== 'uno') this.select({ part: p.id });
  }
  /** Moves the view if this box is not fully visible. */
  show(b) {
    const a = this.screen(b.x, b.y),
      c = this.screen(b.x + b.w, b.y + b.h),
      r = this.svg.getBoundingClientRect();
    if (a.x >= 0 && a.y >= 0 && c.x <= r.width && c.y <= r.height) return;
    this.view.x += r.width / 2 - (a.x + c.x) / 2;
    this.view.y += r.height / 2 - (a.y + c.y) / 2;
    this.auto = false;
    this.applyView();
  }

  // ---------- Drawing ----------
  render() {
    const P = this.app.project;
    this.nl = AS.netlist(P);
    this.used = new Map();
    for (const l of this.nl.leads) this.used.set(l.hole.part + '.' + l.hole.pin, { part: l.part });
    for (const w of P.wires)
      for (const k of ['a', 'b']) this.used.set(w[k].part + '.' + w[k].pin, { wire: w.id, end: k });
    const live = new Set();
    for (const p of P.parts) {
      live.add(p.id);
      const sig = p.kind + JSON.stringify(p.props);
      let v = this.views.get(p.id);
      if (!v || v.sig !== sig) {
        const n = AS.makeView(p);
        n.sig = sig;
        const d = AS.parts.get(p.kind),
          sock = AS.geom.isSocket(p.kind);
        n.g.dataset.id = p.id;
        if (!sock) {
          n.g.setAttribute('tabindex', '0');
          n.g.setAttribute('role', 'button');
          n.g.setAttribute('aria-label', `${d.name} ${p.id}`);
        }
        if (v) v.g.replaceWith(n.g);
        else (sock ? this.L.boards : this.L.parts).append(n.g);
        this.views.set(p.id, (v = n));
        v.update(this.app.sim.part(p.id), this.app.sim);
      }
      v.part = p;
      this.placeView(p);
    }
    for (const [id, v] of this.views)
      if (!live.has(id)) {
        v.g.remove();
        this.views.delete(id);
      }
    this.group.prune();
    if (this.sel && !(this.sel.part ? live.has(this.sel.part) : P.wires.some(w => w.id === this.sel.wire))) {
      this.sel = null;
      this.app.onSelect(null);
    }
    this.meter.prune();
    this.drawWires();
    this.drawXray();
    this.drawSel();
    this.controls();
    if (this.auto && !this.mode) this.fitAll();
    else this.app.map?.draw();
    this.diagram.update();
  }
  placeView(p) {
    this.views
      .get(p.id)
      .g.setAttribute('transform', `translate(${p.x * 10} ${p.y * 10})${p.rot ? ` rotate(${p.rot})` : ''}`);
  }
  // The end of a wire. An end that moves with a group is not in its hole during the drag.
  endOf(w, k) {
    const c = this.posOf(w[k]),
      l = this.lift;
    return c && l && l.ends.has(w.id + k) ? { x: c.x + l.x, y: c.y + l.y } : c;
  }
  posOf(e) {
    const p = this.app.project.parts.find(q => q.id === e.part);
    return p && AS.geom.pinPos(p, e.pin);
  }
  static path(pts) {
    return AS.wirePath(pts);
  }
  drawWires() {
    const old = this.wireEls;
    this.wireEls = new Map();
    for (const w of this.app.project.wires) {
      const a = this.endOf(w, 'a'),
        b = this.endOf(w, 'b');
      if (!a || !b) continue;
      const r = AS.Workspace.path([
        [a.x * 10, a.y * 10],
        ...w.via.map(v => [v[0] * 10, v[1] * 10]),
        [b.x * 10, b.y * 10]
      ]);
      let q = old.get(w.id);
      if (q) old.delete(w.id);
      else {
        const g = AS.svg('g', { class: 'wire' });
        g.innerHTML = '<path class="wo"/><path class="wi"/><path class="ws"/><circle r="3"/><circle r="3"/>';
        g.dataset.w = w.id;
        this.L.wires.append(g);
        q = { g };
      }
      const c = q.g.children;
      for (let i = 0; i < 3; i++) c[i].setAttribute('d', r.d);
      c[1].setAttribute('stroke', w.color);
      c[3].setAttribute('cx', a.x * 10);
      c[3].setAttribute('cy', a.y * 10);
      c[4].setAttribute('cx', b.x * 10);
      c[4].setAttribute('cy', b.y * 10);
      q.pts = r.pts;
      this.wireEls.set(w.id, q);
    }
    for (const q of old.values()) q.g.remove();
    this.meter.cutWire();
  }
  drawXray() {
    let d = '';
    if (this.xray)
      for (const p of this.app.project.parts)
        if (p.kind.startsWith('breadboard')) {
          const m = new Map();
          for (const q of AS.geom.SOCKETS[p.kind]) {
            const s = AS.geom.strip(p.kind, q.name),
              r = m.get(s) || m.set(s, [q.x, q.y, q.x, q.y]).get(s);
            r[0] = Math.min(r[0], q.x);
            r[1] = Math.min(r[1], q.y);
            r[2] = Math.max(r[2], q.x);
            r[3] = Math.max(r[3], q.y);
          }
          for (const r of m.values())
            d += `M${(p.x + r[0]) * 10} ${(p.y + r[1]) * 10}L${(p.x + r[2]) * 10} ${(p.y + r[3]) * 10}`;
        }
    this.L.xray.innerHTML = d ? `<path d="${d}"/>` : '';
  }
  // Selects one item: { part }, { wire } or null.
  select(s) {
    if (!this.group.many && JSON.stringify(s) === JSON.stringify(this.sel)) return;
    this.group.clear();
    this.sel = s;
    this.drawSel();
    this.app.onSelect(s);
  }
  selBox(p, more = '') {
    const b = AS.partBox(p.kind);
    return `<rect class="selbox ${more}" transform="translate(${p.x * 10} ${p.y * 10}) rotate(${p.rot || 0})" x="${b.x * 10 - 3}" y="${b.y * 10 - 3}" width="${b.w * 10 + 6}" height="${b.h * 10 + 6}" rx="5"/>`;
  }
  drawSel() {
    const o = this.L.over,
      many = this.group.many;
    o.innerHTML = '';
    for (const q of this.wireEls.values()) q.g.classList.remove('sel');
    let h = many ? this.group.draw() : '';
    if (!many && this.sel && this.sel.part) {
      const p = this.app.project.parts.find(q => q.id === this.sel.part);
      if (p) h += this.selBox(p);
    }
    if (!many && this.sel && this.sel.wire) {
      const w = this.app.project.wires.find(q => q.id === this.sel.wire),
        q = this.wireEls.get(this.sel.wire);
      if (w && q) {
        q.g.classList.add('sel');
        this.L.wires.append(q.g);
        const a = this.posOf(w.a),
          b = this.posOf(w.b);
        for (const [x, y] of w.via)
          h += `<rect class="handle" x="${x * 10 - 3.4}" y="${y * 10 - 3.4}" width="6.8" height="6.8" rx="1.5"/>`;
        for (const p of [a, b]) h += `<circle class="handle" cx="${p.x * 10}" cy="${p.y * 10}" r="4.4"/>`;
      }
    }
    for (const b of this.badges || []) {
      const p = this.app.project.parts.find(q => q.id === b.part);
      if (!p) continue;
      if (b.pin) {
        const c = AS.geom.pinPos(p, b.pin);
        h += `<circle class="ring ${b.sev}" cx="${c.x * 10}" cy="${c.y * 10}" r="6"/>`;
      } else {
        const x = AS.partBox(p.kind),
          [u, v] = AS.geom.rotate(x.x + x.w, x.y, p.rot);
        h += `<g class="badge ${b.sev}" transform="translate(${(p.x + u) * 10} ${(p.y + v) * 10})"><circle r="6.5"/><path d="M0 -3.2v3.6M0 3.1v.1"/></g>`;
      }
    }
    h += this.meter.draw();
    const pw = this.pending;
    if (pw)
      h += `<path class="pend${pw.goal ? ' own" stroke="' + pw.goal.a.color : ''}" data-p="1"/><circle class="snap" data-s="1" r="6" style="display:none"/><circle class="snap from" cx="${pw.at.x * 10}" cy="${pw.at.y * 10}" r="6"/>`;
    o.innerHTML = h;
    this.diagram.refresh();
  }
  setBadges(list) {
    const s = JSON.stringify(list);
    if (s === this._bs) return;
    this._bs = s;
    this.badges = list;
    this.drawSel();
    if (this.pending) this.drawPending();
  }

  // ---------- What is at a place ----------
  // The nearest hole of a board or pin of a free part.
  endpointAt(g, r = 0.6) {
    let best = null,
      bd = r;
    for (const p of this.app.project.parts) {
      if (!AS.parts.get(p.kind).free) continue;
      for (const q of AS.geom.pinsOf(p)) {
        const d = Math.hypot(q.x - g.x, q.y - g.y);
        if (d < bd) {
          bd = d;
          best = { part: p.id, pin: q.name, x: q.x, y: q.y, free: true };
        }
      }
    }
    if (best) return Object.assign(best, { d: bd });
    for (let x = Math.floor(g.x); x <= Math.ceil(g.x); x++)
      for (let y = Math.floor(g.y); y <= Math.ceil(g.y); y++) {
        const h = this.nl.holes.get(x + ',' + y),
          d = Math.hypot(x - g.x, y - g.y);
        if (h && d < bd) {
          bd = d;
          best = { part: h.part, pin: h.pin, x, y };
        }
      }
    return best && Object.assign(best, { d: bd });
  }
  partAt(g) {
    const L = this.app.project.parts;
    for (let i = L.length - 1; i >= 0; i--) {
      const p = L[i];
      if (AS.geom.isSocket(p.kind)) continue;
      const b = AS.parts.get(p.kind).body,
        [x, y] = AS.geom.rotate(g.x - p.x, g.y - p.y, 360 - (p.rot || 0));
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return p;
    }
    return null;
  }
  boardAt(g) {
    return (
      this.app.project.parts.find(p => {
        if (!AS.geom.isSocket(p.kind)) return false;
        const b = AS.partBox(p.kind);
        return g.x >= p.x + b.x && g.x <= p.x + b.x + b.w && g.y >= p.y + b.y && g.y <= p.y + b.y + b.h;
      }) || null
    );
  }
  wireAt(g, r) {
    let best = null,
      bd = r * 10;
    const x = g.x * 10,
      y = g.y * 10;
    for (const [id, q] of this.wireEls)
      for (let i = 1; i < q.pts.length; i++) {
        const [a, b] = q.pts[i - 1],
          [c, d] = q.pts[i],
          l = (c - a) ** 2 + (d - b) ** 2,
          t = l ? AS.util.clamp(((x - a) * (c - a) + (y - b) * (d - b)) / l, 0, 1) : 0,
          e = Math.hypot(a + t * (c - a) - x, b + t * (d - b) - y);
        if (e < bd) {
          bd = e;
          best = { id, d: e / 10 };
        }
      }
    return best;
  }
  hit(g, touch) {
    const r = touch ? AS.util.clamp(16 / (10 * this.view.k), 0.5, 1) : 0.5;
    if (!this.group.many && this.sel && this.sel.wire) {
      const w = this.app.project.wires.find(q => q.id === this.sel.wire);
      if (w) {
        const i = w.via.findIndex(v => Math.hypot(v[0] - g.x, v[1] - g.y) < r);
        if (i >= 0) return { type: 'corner', wire: w.id, i };
      }
    }
    const ep = this.endpointAt(g, r),
      u = ep && this.used.get(ep.part + '.' + ep.pin);
    if (ep && ep.free && !(u && u.wire)) return { type: 'hole', ep };
    if (ep && u && u.wire) return { type: 'end', wire: u.wire, end: u.end, ep };
    const p = this.partAt(g);
    if (p) return { type: 'part', p };
    if (ep && u && u.part) return { type: 'part', p: this.app.project.parts.find(q => q.id === u.part), ep };
    const w = this.wireAt(g, touch ? 0.6 : 0.34);
    if (ep && (!w || ep.d < 0.3)) return { type: 'hole', ep };
    if (w) return { type: 'wire', wire: w.id };
    const b = this.boardAt(g);
    return b ? { type: 'board', p: b } : { type: 'none' };
  }

  // ---------- Pointer ----------
  down(e) {
    if (e.button === 2) return;
    const touch = e.pointerType !== 'mouse',
      g = this.grid(e);
    this.svg.setPointerCapture(e.pointerId);
    this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    this.hover(null);
    if (this.touches.size === 2) {
      this.abort();
      const [a, b] = [...this.touches.values()];
      this.mode = { type: 'pinch', d: Math.hypot(a.x - b.x, a.y - b.y), x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      return;
    }
    if (this.touches.size > 2) return;
    const M = (this.mode = {
      type: 'pan',
      x: e.clientX,
      y: e.clientY,
      sx: e.clientX,
      sy: e.clientY,
      g,
      touch,
      moved: false
    });
    if (e.button === 1 || this.space) return;
    if (this.placing) {
      this.movePlacing(g);
      this.dropPlacing();
      this.mode = null;
      return;
    }
    if (this.pending) {
      M.type = 'pend';
      this.drawPending(g, touch);
      return;
    }
    let h = this.hit(g, touch);
    if (this.explain) {
      const r = this.svg.getBoundingClientRect(),
        t = this.topic(h, g);
      if (t) this.card.show(t, e.clientX - r.left, e.clientY - r.top);
      M.click = () => {};
      return;
    }
    if (this.meter.open) {
      const p = this.partAt(g);
      if (p && p.kind === 'button' && !this.legAt(p, g, touch)) this.pushButton(M, p.id, e);
      else this.meter.down(M, g, touch);
      return;
    }
    const st = this.app.coach.startNear(g, touch ? 2 : 1.3);
    if (st && h.type !== 'part' && h.type !== 'end' && h.type !== 'corner' && !(h.type === 'hole' && h.ep.d < 0.3))
      h = { type: 'hole', ep: st };
    if ((e.shiftKey || this.framing) && this.many(M, h, e.shiftKey)) return;
    if (h.type === 'part') {
      const running = this.app.sim.state !== 'idle',
        k = h.p.kind;
      if (running && k === 'button') {
        this.pushButton(M, h.p.id, e);
        this.select({ part: M.id });
        return;
      }
      const key = running && this.keyAt(h.p, g);
      if (key) {
        M.type = 'press';
        M.id = h.p.id;
        M.key = key;
        this.app.press(M.id, true, key);
        this.select({ part: M.id });
        return;
      }
      if (running && k === 'pot') {
        M.type = 'knob';
        M.p = h.p;
        M.a = this.knobAngle(h.p, g);
        this.select({ part: h.p.id });
        return;
      }
      if (running && k === 'joystick') {
        M.type = 'stick';
        M.p = h.p;
        this.select({ part: h.p.id });
        return;
      }
      if (running && k === 'switch') {
        M.type = 'none';
        this.app.setProp(h.p.id, 'on', !h.p.props.on);
        this.select({ part: h.p.id });
        return;
      }
      M.type = 'part';
      M.p = h.p;
      return;
    }
    if (h.type === 'hole') {
      this.startWire(h.ep);
      M.type = 'wire';
      return;
    }
    if (h.type === 'end' || h.type === 'wire' || h.type === 'corner') {
      M.type = h.type;
      M.w = this.app.project.wires.find(w => w.id === h.wire);
      M.i = h.i;
      M.end = h.end;
      if (h.type !== 'corner') this.select({ wire: h.wire });
      return;
    }
    if (h.type === 'board' && this.group.sel.parts.includes(h.p.id)) {
      M.type = 'part';
      M.p = h.p;
      return;
    }
    M.click = () => this.select(h.type === 'board' && h.p.kind !== 'uno' ? { part: h.p.id } : null);
  }
  // A press on a push button. Shift and click, or two fast taps, keep the button down.
  pushButton(M, id, e) {
    const twice = M.touch && this._tap && this._tap.id === id && e.timeStamp - this._tap.t < 380;
    this._tap = { id, t: e.timeStamp };
    M.type = 'press';
    M.id = id;
    M.latch = e.shiftKey || twice;
    this.app.press(id, !M.latch || !this.app.sim.held.has(id));
  }
  // True if a leg of this part is at the place g.
  legAt(p, g, touch) {
    return AS.geom.pinsOf(p).some(q => Math.hypot(q.x - g.x, q.y - g.y) < (touch ? 0.5 : 0.3));
  }
  // True if the person can use the push buttons now.
  get buttonsWork() {
    return this.app.sim.state !== 'idle' || this.meter.open;
  }
  // Shift and click adds an item to the selection. Shift and drag, or the frame tool, makes a frame.
  many(M, h, shift) {
    const wire = h.type === 'wire' || h.type === 'end' ? h.wire : null,
      part = h.type === 'part' ? h.p.id : null;
    if (
      h.type === 'corner' ||
      (part && this.app.sim.state !== 'idle' && (h.p.kind === 'button' || AS.parts.get(h.p.kind).keys))
    )
      return false;
    if ((part || wire) && !shift) return false;
    if (part || wire) {
      M.type = 'none';
      this.group.toggle(part ? { part } : { wire });
      return true;
    }
    if (!shift && h.type === 'board' && this.group.sel.parts.includes(h.p.id)) return false;
    M.type = 'frame';
    M.add = shift;
    M.click = () => !shift && this.select(h.type === 'board' && h.p.kind !== 'uno' ? { part: h.p.id } : null);
    return true;
  }
  keyAt(p, g) {
    const keys = AS.parts.get(p.kind).keys;
    if (!keys) return null;
    const [x, y] = AS.geom.rotate(g.x - p.x, g.y - p.y, (360 - p.rot) % 360),
      k = keys.find(q => x >= q.x - 0.2 && x <= q.x + q.w + 0.2 && y >= q.y - 0.2 && y <= q.y + q.h + 0.2);
    return k ? k.id : null;
  }
  // With no place g, the spring moves the stick back to the middle.
  stick(p, g) {
    const { x, y, r } = AS.parts.get(p.kind).stick,
      [cx, cy] = AS.geom.rotate(x, y, p.rot),
      [dx, dy] = g ? AS.geom.rotate(g.x - p.x - cx, g.y - p.y - cy, (360 - p.rot) % 360) : [0, 0],
      d = Math.max(r, Math.hypot(dx, dy));
    this.app.setProp(p.id, 'x', 0.5 + dx / d / 2);
    this.app.setProp(p.id, 'y', 0.5 + dy / d / 2);
  }
  knobAngle(p, g) {
    const [cx, cy] = AS.geom.rotate(2, -2.9, p.rot);
    return Math.atan2(g.y - p.y - cy, g.x - p.x - cx);
  }
  move(e) {
    const t = this.touches.get(e.pointerId),
      M = this.mode,
      g = this.grid(e);
    this.at = g;
    if (t) {
      t.x = e.clientX;
      t.y = e.clientY;
    }
    if (M && M.type === 'pinch') {
      if (this.touches.size < 2) return;
      const [a, b] = [...this.touches.values()],
        d = Math.hypot(a.x - b.x, a.y - b.y),
        x = (a.x + b.x) / 2,
        y = (a.y + b.y) / 2;
      this.view.x += x - M.x;
      this.view.y += y - M.y;
      this.zoomAt(x, y, d / (M.d || d));
      M.d = d;
      M.x = x;
      M.y = y;
      return;
    }
    if (this.placing) {
      this.movePlacing(g);
      return;
    }
    if (!M) {
      if (this.pending) this.drawPending(g);
      else if (e.pointerType === 'mouse') this.hover(g, e);
      return;
    }
    if (!M.moved && Math.hypot(e.clientX - M.sx, e.clientY - M.sy) < (M.touch ? 9 : 4)) return;
    const first = !M.moved;
    M.moved = true;
    switch (M.type) {
      case 'pan':
        this.view.x += e.clientX - M.x;
        this.view.y += e.clientY - M.y;
        M.x = e.clientX;
        M.y = e.clientY;
        this.auto = false;
        this.applyView();
        this.svg.classList.add('panning');
        break;
      case 'frame':
        this.group.frame(M, g);
        break;
      case 'probe':
        this.meter.drag(M.i, M.touch ? this.grid({ clientX: e.clientX, clientY: e.clientY - 34 }) : g);
        break;
      case 'wire':
      case 'pend':
        this.drawPending(g, M.touch);
        break;
      case 'knob': {
        const a = this.knobAngle(M.p, g);
        let d = a - M.a;
        if (d > Math.PI) d -= 2 * Math.PI;
        if (d < -Math.PI) d += 2 * Math.PI;
        M.a = a;
        this.app.setProp(M.p.id, 'pos', AS.util.clamp(M.p.props.pos + d / (1.5 * Math.PI), 0, 1));
        break;
      }
      case 'stick':
        this.stick(M.p, g);
        break;
      case 'part':
        if (first) M.group = this.group.many && this.group.parts.has(M.p.id) ? this.group : null;
        if (first) M.group ? M.group.begin(M) : this.beginDrag(M);
        (M.group || this).drag(M, M.touch ? this.grid({ clientX: e.clientX, clientY: e.clientY - 34 }) : g, e);
        break;
      case 'corner':
        if (first) M.snap = this.app.snapshot();
        M.w.via[M.i] = [Math.round(g.x * 2) / 2, Math.round(g.y * 2) / 2];
        this.drawWires();
        this.drawSel();
        break;
      case 'wire2':
        break;
      case 'end':
        if (first) {
          M.snap = this.app.snapshot();
          const o = M.end === 'a' ? 'b' : 'a',
            at = this.posOf(M.w[o]);
          this.pending = {
            from: M.w[o],
            at,
            via: M.end === 'b' ? M.w.via.slice() : M.w.via.slice().reverse(),
            color: M.w.color,
            move: M.w.id,
            end: M.end
          };
          this.wireEls.get(M.w.id).g.style.opacity = 0.25;
          this.drawSel();
        }
        this.drawPending(g, M.touch);
        break;
      case 'wirebody':
        break;
    }
    if (M.type === 'wire' && M.w) {
      // drag the middle of a wire: this makes a new corner
      if (first) {
        M.snap = this.app.snapshot();
        M.i = this.cornerIndex(M.w, M.g);
        M.w.via.splice(M.i, 0, [0, 0]);
        this.cancelPending();
        this.sel = { wire: M.w.id };
      }
      M.w.via[M.i] = [Math.round(g.x * 2) / 2, Math.round(g.y * 2) / 2];
      this.drawWires();
      this.drawSel();
    }
  }
  cornerIndex(w, g) {
    const P = [this.posOf(w.a), ...w.via.map(v => ({ x: v[0], y: v[1] })), this.posOf(w.b)];
    let best = 0,
      bd = 1e9;
    for (let i = 1; i < P.length; i++) {
      const a = P[i - 1],
        b = P[i],
        l = (b.x - a.x) ** 2 + (b.y - a.y) ** 2 || 1,
        t = AS.util.clamp(((g.x - a.x) * (b.x - a.x) + (g.y - a.y) * (b.y - a.y)) / l, 0, 1),
        d = Math.hypot(a.x + t * (b.x - a.x) - g.x, a.y + t * (b.y - a.y) - g.y);
      if (d < bd) {
        bd = d;
        best = i - 1;
      }
    }
    return best;
  }
  up(e) {
    this.touches.delete(e.pointerId);
    const M = this.mode;
    if (!M) return;
    if (M.type === 'pinch') {
      if (!this.touches.size) this.mode = null;
      return;
    }
    this.mode = null;
    this.svg.classList.remove('panning');
    const g = this.grid(e);
    switch (M.type) {
      case 'pan':
        if (!M.moved && M.click) M.click();
        break;
      case 'frame':
        if (M.moved) this.group.endFrame(M);
        else M.click();
        break;
      case 'probe':
        if (M.moved) this.meter.drop();
        else M.click();
        break;
      case 'press':
        if (!M.latch) this.app.press(M.id, false, M.key);
        break;
      case 'knob':
        this.app.saveSoon();
        break;
      case 'stick':
        if (M.moved) this.stick(M.p);
        else if (this.app.sim.state !== 'idle') this.app.sim.act(M.p.id, 'push');
        break;
      case 'part':
        if (M.group) M.group.end(M);
        else if (M.moved) this.endDrag(M);
        else this.select({ part: M.p.id });
        break;
      case 'wire':
        if (M.w) {
          if (M.moved) this.app.commit(M.snap);
        } else if (M.moved) {
          const t = this.target(g, M.touch);
          if (t) this.finishWire(t);
          else this.cancelPending();
        }
        break;
      case 'pend': {
        const t = this.target(g, M.touch);
        if (t) this.finishWire(t);
        else if (!M.moved) {
          this.pending.via.push([Math.round(g.x), Math.round(g.y)]);
          this.drawPending(g);
        }
        break;
      }
      case 'corner':
        if (M.moved) this.app.commit(M.snap);
        break;
      case 'end':
        if (M.moved) {
          const t = this.target(g, M.touch);
          if (t) this.finishWire(t);
          else this.cancelPending();
        }
        break;
    }
  }
  abort() {
    const M = this.mode;
    this.mode = null;
    if (M && M.box) M.box.remove();
    if (M && M.type === 'probe') this.meter.cancelDrag();
    if (M && M.type === 'part') (M.group || this).dropped(M);
    if (M && M.type === 'press') this.app.press(M.id, false, M.key);
    if (M && M.type === 'stick') this.stick(M.p);
    if (M && M.snap) this.app.restore(M.snap);
    if (M && M.orig) this.app.restore(M.orig);
  }
  cancel() {
    if (this.mode && (this.mode.snap || this.mode.orig)) {
      this.abort();
      return true;
    }
    if (this.placing) {
      this.stopPlacing();
      return true;
    }
    if (this.pending) {
      this.cancelPending();
      return true;
    }
    if (this.meter.open) {
      this.meter.set(false);
      return true;
    }
    if (this.explain) {
      this.setExplain(false);
      return true;
    }
    if (this.framing && !this.sel) {
      this.setFraming(false);
      return true;
    }
    if (this.card.open) {
      this.card.hide();
      return true;
    }
    if (this.diagram.pinned) {
      this.diagram.pin(null);
      return true;
    }
    if (this.sel) {
      this.select(null);
      return true;
    }
    return false;
  }

  // ---------- Wires ----------
  // The hole that a new wire can use. It selects a free hole of the same row if the hole is full.
  freeHole(ep, quiet) {
    if (ep.free || !this.used.has(ep.part + '.' + ep.pin)) return ep;
    const p = this.app.project.parts.find(q => q.id === ep.part),
      s = AS.geom.strip(p.kind, ep.pin);
    const list = AS.geom
      .pinsOf(p)
      .filter(q => AS.geom.strip(p.kind, q.name) === s && !this.used.has(p.id + '.' + q.name))
      .sort((a, b) => Math.hypot(a.x - ep.x, a.y - ep.y) - Math.hypot(b.x - ep.x, b.y - ep.y));
    if (list.length) return { part: p.id, pin: list[0].name, x: list[0].x, y: list[0].y };
    if (!quiet)
      AS.toast(
        p.kind === 'uno'
          ? `Pin ${ep.pin} has a wire. Use a row of the breadboard to connect more parts.`
          : 'This row is full.'
      );
    return null;
  }
  // In a lesson the correct end attracts the wire. Another hole of the same row works too.
  target(g, touch) {
    const h = this.near(g, touch),
      G = this.pending && this.pending.goal;
    if (!G) return h;
    const d = Math.hypot(G.to.x - g.x, G.to.y - g.y);
    return d < (touch ? Math.max(3.4, 2.2 / this.view.k) : 2.6) &&
      !(h && this.nl.netOf(h.part, h.pin) === this.nl.netOf(G.to.part, G.to.pin))
      ? G.to
      : h;
  }
  near(g, touch) {
    const ep = this.endpointAt(g, touch ? AS.util.clamp(18 / (10 * this.view.k), 0.6, 1.2) : 0.6),
      f = this.pending;
    if (!ep || !f) return null;
    if (f.move) {
      const w = this.app.project.wires.find(q => q.id === f.move);
      if (w[f.end].part === ep.part && w[f.end].pin === ep.pin) return ep;
    }
    const h = this.freeHole(ep, true);
    if (!h) return null;
    return h.part === f.from.part && h.pin === f.from.pin ? null : h;
  }
  startWire(ep) {
    const h = this.freeHole(ep);
    if (!h) return;
    this.select(null);
    this.pending = { from: { part: h.part, pin: h.pin }, at: h, via: [], goal: this.app.coach.wireGoal(h) };
    const G = this.pending.goal;
    this.setHint(
      G
        ? `Release the wire at ${AS.Guide.where(this.app.project, G.to)}.`
        : 'Click the second hole or pin. Click an empty place to make a corner.',
      true
    );
    this.coachDrag(G ? { wire: G } : { none: true });
    this.drawSel();
    this.highlight(h);
  }
  drawPending(g, touch) {
    const w = this.pending,
      el = this.L.over.querySelector('[data-p]'),
      s = this.L.over.querySelector('[data-s]');
    if (!w || !el) return;
    if (g) this.lastG = g;
    else g = this.lastG || w.at;
    const t = this.target(g, touch),
      end = t || g;
    el.setAttribute(
      'd',
      AS.Workspace.path([
        [w.at.x * 10, w.at.y * 10],
        ...w.via.map(v => [v[0] * 10, v[1] * 10]),
        [end.x * 10, end.y * 10]
      ]).d
    );
    s.style.display = t ? '' : 'none';
    if (t) {
      s.setAttribute('cx', t.x * 10);
      s.setAttribute('cy', t.y * 10);
      const q = this.screen(t.x, t.y);
      if (w.goal && t.part === w.goal.to.part && t.pin === w.goal.to.pin) this.tip.hidden = true;
      else this.showTip(q.x, q.y, AS.placeName(this.app.project, t));
      this.highlight(t);
    } else {
      this.tip.hidden = true;
      this.highlight(w.at);
    }
  }
  cancelPending() {
    if (this.pending && this.pending.move) {
      const q = this.wireEls.get(this.pending.move);
      if (q) q.g.style.opacity = '';
    }
    this.pending = null;
    this.setHint(null);
    this.tip.hidden = true;
    this.highlight(null);
    this.drawSel();
    this.coachDrag(null);
  }
  coachDrag(d) {
    const c = this.app.coach;
    c.drag = d;
    c.draw();
  }
  finishWire(t) {
    const w = this.pending,
      e = { part: t.part, pin: t.pin },
      snap = this.app.snapshot(),
      P = this.app.project;
    if (w.move) {
      const q = P.wires.find(x => x.id === w.move);
      q[w.end] = e;
      this.cancelPending();
      this.app.commit(snap);
      return;
    }
    let n = 1;
    while (P.wires.some(x => x.id === 'w' + n)) n++;
    const net = [w.from, e].map(x => this.nl.railOf(this.nl.netOf(x.part, x.pin))),
      color = net.includes('GND')
        ? '#2b2f33'
        : net.includes('5V') || net.includes('3V3')
          ? '#d5342b'
          : AS.WIRE_COLORS[P.wires.filter(x => AS.WIRE_COLORS.includes(x.color)).length % AS.WIRE_COLORS.length];
    const G = w.goal,
      eq = (x, y) => x.part === y.part && x.pin === y.pin,
      exact = G && eq(G.to, e) && eq(G.from, w.from),
      via = w.via.length
        ? w.via
        : exact
          ? (G.from === G.a.a ? G.a.via : G.a.via.slice().reverse()).map(v => v.slice())
          : AS.route(P, w.from, e);
    P.wires.push({ id: 'w' + n, a: w.from, b: e, color: G && eq(G.to, e) ? G.a.color : color, via });
    this.cancelPending();
    this.app.commit(snap);
    this.pop([e, w.from].map(x => this.posOf(x)));
  }
  /** The names of all pins, for a list of suggestions. */
  pinNames() {
    return this.app.project.parts.flatMap(p =>
      p.kind === 'uno'
        ? AS.geom.SOCKETS.uno.map(q => q.name)
        : AS.parts.get(p.kind).free
          ? AS.parts.get(p.kind).pins.map(q => p.id + '.' + q.name)
          : []
    );
  }
  /** The hole or pin with this name: 8, D8, GND, A0, a19, SERVO1.SIG. With a breadboard, a5 is a hole and A5 is a pin. */
  pointByName(s) {
    const P = this.app.project;
    s = s.trim();
    if (/^gnd$/i.test(s)) s = ['GND3', 'GND1', 'GND2'].find(q => !this.used.has('uno.' + q)) || 'GND3';
    const find = (p, name) => {
      const up = p.kind === 'uno' ? name.toUpperCase().replace(/^D(\d+)$/, '$1') : name.toUpperCase(),
        q = AS.geom.pinsOf(p).find(x => x.name.toUpperCase() === up);
      return q ? { part: p.id, pin: q.name, x: q.x, y: q.y, free: !AS.geom.isSocket(p.kind) } : null;
    };
    const m = /^(\w+)\.(\w+)$/.exec(s);
    if (m) {
      const p = P.parts.find(q => q.id.toUpperCase() === m[1].toUpperCase());
      return p ? find(p, m[2]) : null;
    }
    const boards = P.parts.filter(p => p.kind.startsWith('breadboard')),
      unos = P.parts.filter(p => p.kind === 'uno'),
      places = !boards.length ? unos : /^[a-j]\d+$/.test(s) ? boards : [...unos, ...boards];
    return places.map(p => find(p, s)).find(Boolean) || null;
  }
  wireByName() {
    const E = AS.el;
    if (this.dlg) this.dlg.remove();
    const a = E('input', { list: 'pins', placeholder: '8', 'aria-label': 'From', size: 8, required: true }),
      b = E('input', { list: 'pins', placeholder: 'a19', 'aria-label': 'To', size: 8, required: true }),
      msg = E('p', { class: 'err', role: 'alert' });
    const d = (this.dlg = E(
      'dialog',
      { class: 'small' },
      E(
        'form',
        {
          onsubmit: e => {
            e.preventDefault();
            const x = this.pointByName(a.value),
              y = this.pointByName(b.value);
            msg.className = 'err';
            if (!x || !y) {
              msg.textContent = `There is no hole or pin with the name ${!x ? a.value : b.value}.`;
              return;
            }
            const h = this.freeHole(x, true),
              k = this.freeHole(y, true);
            if (!h || !k) {
              msg.textContent = 'One of the holes is full.';
              return;
            }
            this.pending = { from: { part: h.part, pin: h.pin }, at: h, via: [] };
            this.finishWire(k);
            a.value = b.value = '';
            msg.className = 'dim';
            msg.textContent = 'The wire is ready.';
            a.focus();
          }
        },
        E('h2', {}, 'Make a wire'),
        E('p', {}, 'Type a pin or a hole. Examples: 8, GND, a19, bp3, SERVO1.SIG. A5 is a pin, and a5 is a hole.'),
        E('div', { class: 'row' }, E('label', {}, 'From ', a), E('label', {}, 'To ', b)),
        msg,
        E(
          'datalist',
          { id: 'pins' },
          this.pinNames().map(n => E('option', { value: n }))
        ),
        E(
          'div',
          { class: 'row end' },
          AS.btn({ text: 'Close', on: () => d.close() }),
          E('button', { class: 'btn primary', type: 'submit' }, 'Connect')
        )
      )
    ));
    this.root.append(d);
    d.addEventListener('close', () => {
      d.remove();
      this.dlg = null;
    });
    d.showModal();
  }

  // ---------- Parts ----------
  used2(skip) {
    const s = new Set();
    for (const [k, u] of this.used) if (!skip.has(u.part)) s.add(k);
    return s;
  }
  // The nearest place where all pins of the part are in free holes.
  fit(p, x, y, skip = new Set([p.id])) {
    const d = AS.parts.get(p.kind);
    if (d.free || AS.geom.isSocket(p.kind)) return { x: Math.round(x), y: Math.round(y), ok: true };
    const used = this.used2(skip),
      L = [],
      R = 2,
      bb = !!this.app.learn.lesson && this.app.project.parts.some(q => q.kind.startsWith('breadboard')),
      no = h => this.nl.byId.get(h.part).kind === 'uno' && (bb || AS.Guide.HARD.has(h.pin));
    for (let i = Math.floor(x - R); i <= Math.ceil(x + R); i++)
      for (let j = Math.floor(y - R); j <= Math.ceil(y + R); j++) L.push([Math.hypot(i - x, j - y), i, j]);
    L.sort((a, b) => a[0] - b[0]);
    let touch = false;
    for (const [r, i, j] of L) {
      if (r > R) break;
      const pins = AS.geom.pinsOf({ ...p, x: i, y: j }),
        at = pins.map(q => this.nl.holes.get(q.x + ',' + q.y));
      if (r < 0.8 && at.some(Boolean)) touch = true;
      if (!at.every(h => h && !used.has(h.part + '.' + h.pin) && !no(h))) continue;
      if (!AS.clip.legsApart(p, at, id => this.nl.byId.get(id).kind)) continue;
      return { x: i, y: j, ok: true, at: pins };
    }
    const at = AS.geom.pinsOf({ ...p, x, y }),
      over = this.boardAt({
        x: at.reduce((s, q) => s + q.x, 0) / at.length,
        y: at.reduce((s, q) => s + q.y, 0) / at.length
      });
    return { x: Math.round(x), y: Math.round(y), ok: !touch && !over, loose: true, over };
  }
  // While the learner drags a part, the part follows the pointer. Rings show the holes where it lands.
  beginDrag(M) {
    M.orig = this.app.snapshot();
    M.dx = M.g.x - M.p.x;
    M.dy = M.g.y - M.p.y;
    this.select(null);
    M.start = { x: M.p.x, y: M.p.y, rot: M.p.rot };
    M.goal = this.app.coach.moveGoal(M.p.id);
    this.coachDrag(M.goal ? { move: M.p.id } : { none: true });
    if (AS.geom.isSocket(M.p.kind)) {
      const ids = new Set(this.nl.leads.filter(l => l.hole.part === M.p.id).map(l => l.part));
      M.along = this.app.project.parts.filter(q => ids.has(q.id)).map(q => ({ q, x: q.x, y: q.y }));
      const mine = e => e.part === M.p.id || ids.has(e.part);
      M.vias = this.app.project.wires
        .filter(w => mine(w.a) && mine(w.b))
        .map(w => ({ w, via: w.via.map(v => v.slice()) }));
    }
    this.views.get(M.p.id).g.classList.add('lift');
    if (M.p.kind !== 'uno') document.body.classList.add('dragging');
  }
  shift(M, x, y) {
    // moves the part, and for a breadboard also its parts and wires
    M.p.x = x;
    M.p.y = y;
    this.placeView(M.p);
    if (M.along) {
      const dx = x - M.start.x,
        dy = y - M.start.y;
      for (const a of M.along) {
        a.q.x = a.x + dx;
        a.q.y = a.y + dy;
        this.placeView(a.q);
      }
      for (const v of M.vias) v.w.via = v.via.map(c => [c[0] + dx, c[1] + dy]);
    }
  }
  overTray(e) {
    const t = this.app.$('tray').getBoundingClientRect();
    return e.clientY > t.top && e.clientX > t.left && e.clientX < t.right && t.height > 0;
  }
  drag(M, g, e) {
    const x = g.x - M.dx,
      y = g.y - M.dy,
      v = this.views.get(M.p.id);
    M.trash = M.p.kind !== 'uno' && this.overTray(e);
    document.body.classList.toggle('trash', M.trash);
    const f = (M.land = M.trash ? { x, y, ok: true } : this.magnet(M.goal, x, y) || this.fit(M.p, x, y));
    M.p.rot = f.goal ? f.rot : M.start.rot;
    this.shift(M, f.goal ? f.x : x, f.goal ? f.y : y);
    v.g.classList.toggle('bad', !f.ok);
    this.chip(M.trash ? M.p : null, e.clientX, e.clientY, M.dx, M.dy);
    v.g.style.visibility = M.trash ? 'hidden' : '';
    this.drawWires();
    this.marks(f.at);
  }
  // The marked place of the lesson attracts the part.
  magnet(goal, x, y) {
    return goal && Math.hypot(goal.x - x, goal.y - y) < Math.max(3.2, 4.4 / this.view.k)
      ? { x: goal.x, y: goal.y, rot: goal.rot || 0, at: goal.at, ok: true, goal: true }
      : null;
  }
  marks(pins) {
    this.L.hl.innerHTML = pins
      ? pins.map(q => `<circle class="drop" cx="${q.x * 10}" cy="${q.y * 10}" r="5"/>`).join('')
      : '';
    this._hk = null;
  }
  dropped(M) {
    const v = this.views.get(M.p.id);
    if (v) {
      v.g.classList.remove('bad', 'lift');
      v.g.style.visibility = '';
    }
    document.body.classList.remove('dragging', 'trash');
    this.chip(null);
    this.marks(null);
    this.coachDrag(null);
  }
  endDrag(M) {
    const o = M.orig,
      raw = { x: M.p.x, y: M.p.y };
    M.orig = null;
    let f = M.land;
    this.dropped(M);
    if (M.trash) {
      this.app.restore(o);
      this.sel = { part: M.p.id };
      this.remove();
      AS.toast('The part is back in the list. Undo brings it here again.');
      return;
    }
    if (M.goal && (!f.ok || f.loose)) f = { ...M.goal, ok: true, goal: true };
    if (!f.ok) {
      this.app.restore(o);
      this.noFit(f, M.p.kind);
      return;
    }
    if (f.goal) M.p.rot = f.rot || 0;
    this.shift(M, Math.round(f.x), Math.round(f.y));
    this.app.commit(o);
    this.glide(M.p.id, raw);
    this.pop(f.at);
    if (!this.app.coach.active) this.select({ part: M.p.id });
  }
  noFit(f, kind) {
    const L = this.app.learn,
      bb = this.app.project.parts.some(q => q.kind.startsWith('breadboard'));
    AS.toast(
      f.over && f.over.kind === 'uno'
        ? bb
          ? 'The Uno has no holes for these legs. Put the part on the breadboard.'
          : L.lesson && !this.app.coach.list.length
            ? 'This step needs no parts. Do the marked step in the lesson.'
            : `This part needs a breadboard. You find it in the parts list, group Board.`
        : 'The part does not fit here. Its legs need free holes.'
    );
  }
  // A part moves the last piece to its place. The holes flash for a moment.
  glide(id, from) {
    const v = this.views.get(id),
      p = this.app.project.parts.find(q => q.id === id);
    if (!v || !p || AS.calm()) return;
    const t = (x, y) => `translate(${x * 10}px, ${y * 10}px) rotate(${p.rot || 0}deg)`;
    v.g.animate([{ transform: t(from.x, from.y) }, { transform: t(p.x, p.y) }], {
      duration: AS.util.clamp(Math.hypot(from.x - p.x, from.y - p.y) * 22, 90, 320),
      easing: 'cubic-bezier(.2, .8, .2, 1)'
    });
  }
  pop(pins) {
    if (!pins || !pins.length || AS.calm()) return;
    const g = AS.svg('g', { class: 'pop' });
    g.innerHTML = pins.map(q => `<circle cx="${q.x * 10}" cy="${q.y * 10}" r="5"/>`).join('');
    this.L.oper.after(g);
    setTimeout(() => g.remove(), 520);
  }
  // A copy of a part that follows the pointer outside the work area.
  chipOf(part, dx, dy) {
    const k = AS.util.clamp(this.view.k, 0.9, 2.4),
      v = AS.makeView(part),
      s = AS.svg('svg', { width: 1, height: 1 }),
      e = AS.el('div', { class: 'chip' });
    v.update(null, { state: 'idle' });
    v.g.setAttribute('transform', `scale(${k}) translate(${-dx * 10} ${-dy * 10}) rotate(${part.rot || 0})`);
    s.append(v.g);
    e.append(s);
    return e;
  }
  chip(part, x, y, dx, dy) {
    if (!part) {
      if (this._chip) this._chip.remove();
      this._chip = null;
      return;
    }
    if (!this._chip) document.body.append((this._chip = this.chipOf(part, dx, dy)));
    this._chip.style.transform = `translate(${x}px, ${y}px)`;
  }

  startPlacing(kind, key) {
    this.cancel();
    const d = AS.parts.get(kind),
      P = this.app.project,
      goal = this.app.coach.goal(kind, key);
    if (d.single && P.parts.some(p => p.kind === kind)) {
      AS.toast('A project can have only one ' + d.name.toLowerCase() + '.');
      return false;
    }
    let n = 1;
    const pre = d.prefix || 'X';
    while (P.parts.some(p => p.id === pre + n)) n++;
    const part = {
        id: goal ? goal.id : pre + n,
        kind,
        x: 0,
        y: 0,
        rot: goal ? goal.rot || 0 : 0,
        props: goal ? { ...goal.props } : AS.parts.defaults(kind)
      },
      v = AS.makeView(part),
      b = AS.partBox(kind);
    v.g.classList.add('ghost', 'lift');
    v.g.style.display = 'none';
    v.update(null, { state: 'idle' });
    const sock = AS.geom.isSocket(kind) || d.free,
      px = d.pins ? d.pins.map(q => q.x) : [0],
      py = d.pins ? d.pins.map(q => q.y) : [0],
      mid = a => (Math.min(...a) + Math.max(...a)) / 2;
    this.placing = { part, v, goal, ox: sock ? b.x + b.w / 2 : mid(px), oy: sock ? b.y + b.h / 2 : mid(py) };
    this.L.over.after(v.g);
    this.setHint(
      goal
        ? `Put the ${AS.Guide.name(kind, part.props)} on the marked place.`
        : `${d.name}: click a place.${d.pins && d.pins.length ? ' Press R to turn it.' : ''}`,
      true
    );
    this.svg.classList.add('placing');
    this.coachDrag(goal ? { kind, key: goal.key } : { none: true });
    return true;
  }
  hold() {
    const q = this.placing;
    return AS.geom.isSocket(q.part.kind) ? [q.ox, q.oy] : AS.geom.rotate(q.ox, q.oy, q.part.rot);
  }
  movePlacing(g) {
    const q = this.placing;
    q.g = g;
    const [ox, oy] = this.hold(),
      x = g.x - ox,
      y = g.y - oy,
      f = (q.land = this.magnet(q.goal, x, y) || this.fit(q.part, x, y, new Set())),
      at = f.goal ? f : { x, y, rot: q.part.rot };
    q.raw = at;
    q.v.g.style.display = '';
    q.v.g.setAttribute('transform', `translate(${at.x * 10} ${at.y * 10}) rotate(${at.rot || 0})`);
    q.v.g.classList.toggle('bad', !f.ok);
    q.v.g.classList.toggle('snapped', !!f.goal);
    this.marks(f.at);
  }
  dropPlacing() {
    const q = this.placing;
    if (!q || !q.g) return this.stopPlacing();
    let f = q.land;
    const free = AS.parts.get(q.part.kind).free;
    if (q.goal && (!f.ok || f.loose || (free && !f.goal && this.boardAt(q.g)))) f = { ...q.goal, ok: true, goal: true };
    if (!f.ok) {
      this.noFit(f, q.part.kind);
      return;
    }
    this.stopPlacing();
    const s = this.app.snapshot();
    Object.assign(q.part, { x: f.x, y: f.y, rot: f.goal ? f.rot || 0 : q.part.rot });
    this.app.project.parts.push(q.part);
    this.app.commit(s);
    this.glide(q.part.id, q.raw);
    this.pop(f.at);
    if (q.goal) this.select(null);
    else this.select({ part: q.part.id });
    if (q.part.kind === 'note') this.app.editNote();
  }
  stopPlacing() {
    if (!this.placing) return;
    this.placing.v.g.remove();
    this.placing = null;
    this.marks(null);
    this.setHint(null);
    this.svg.classList.remove('placing');
    this.coachDrag(null);
  }
  rotate() {
    const fixed = p => AS.geom.isSocket(p.kind) || !AS.parts.get(p.kind).pins.length;
    if (this.group.many) {
      AS.toast('Select only one part to turn it.');
      return;
    }
    if (this.placing) {
      if (!fixed(this.placing.part)) {
        this.placing.part.rot = (this.placing.part.rot + 90) % 360;
        if (this.placing.g) this.movePlacing(this.placing.g);
      }
      return;
    }
    const p = this.sel && this.app.project.parts.find(q => q.id === this.sel.part);
    if (!p || fixed(p)) return;
    for (const r of [90, 180, 270]) {
      const q = { ...p, rot: (p.rot + r) % 360 },
        c = [
          mid(AS.geom.pinsOf(p).map(z => z.x)) - mid(AS.geom.pinsOf(q).map(z => z.x)),
          mid(AS.geom.pinsOf(p).map(z => z.y)) - mid(AS.geom.pinsOf(q).map(z => z.y))
        ],
        f = this.fit(q, p.x + c[0], p.y + c[1]);
      if (f.ok) {
        const s = this.app.snapshot();
        p.rot = q.rot;
        p.x = f.x;
        p.y = f.y;
        this.app.commit(s);
        return;
      }
    }
    AS.toast('There is no space to turn this part. Move it first.');
    function mid(a) {
      return (Math.min(...a) + Math.max(...a)) / 2;
    }
  }
  remove() {
    if (this.sel) this.group.remove();
  }
  key(e) {
    const g = e.target.closest && e.target.closest('[data-id]'),
      id = g && g.dataset.id,
      p = id && this.app.project.parts.find(q => q.id === id);
    if (!p) return;
    const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key],
      run = this.app.sim.state !== 'idle';
    const press =
      run &&
      !e.metaKey &&
      !e.ctrlKey &&
      (AS.parts.get(p.kind).keys || []).find(k => (k.key || k.id) === e.key.toUpperCase());
    if (press) {
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      this.app.press(p.id, true, press.id);
      onRelease(g, () => this.app.press(p.id, false, press.id), e.code);
      return;
    }
    if (D && this.group.many) return; // App.keys moves the group.
    if (D && !e.metaKey && !e.ctrlKey) {
      e.preventDefault();
      if (run && p.kind === 'pot') {
        this.app.setProp(p.id, 'pos', AS.util.clamp(p.props.pos + (D[0] - D[1]) * 0.05, 0, 1));
        return;
      }
      if (run && p.kind === 'joystick') {
        this.app.setProp(p.id, D[0] ? 'x' : 'y', (1 + D[0] + D[1]) / 2);
        if (!e.repeat) onRelease(g, () => this.stick(p));
        return;
      }
      for (let n = 1; n < 30; n++) {
        const x = p.x + D[0] * n,
          y = p.y + D[1] * n,
          f = this.fit(p, x, y);
        if (f.ok && f.x === x && f.y === y) {
          const s = this.app.snapshot();
          p.x = x;
          p.y = y;
          this.app.commit(s);
          break;
        }
      }
    }
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      if (this.buttonsWork && p.kind === 'button') {
        if (!e.repeat) {
          this.app.press(p.id, true);
          const off = () => {
            this.app.press(p.id, false);
            g.removeEventListener('keyup', off);
            g.removeEventListener('blur', off);
          };
          g.addEventListener('keyup', off);
          g.addEventListener('blur', off);
        }
      } else if (run && p.kind === 'joystick') this.app.sim.act(p.id, 'push');
      else if (run && p.kind === 'switch') this.app.setProp(p.id, 'on', !p.props.on);
      else this.select({ part: p.id });
    }
  }

  // ---------- Hover, voltage and tools ----------
  hover(g, e) {
    if (!g) {
      this.hov = null;
      this.tip.hidden = true;
      this.card.hide();
      if (!this.pending) this.highlight(null);
      return;
    }
    const h = this.hit(g),
      note = h.type === 'part' && h.p.kind === 'note',
      c =
        h.type === 'part'
          ? (h.p.kind === 'button' && this.buttonsWork) ||
            (this.app.sim.state !== 'idle' && (['pot', 'switch', 'joystick'].includes(h.p.kind) || this.keyAt(h.p, g)))
            ? 'operate'
            : 'part'
          : h.type === 'hole'
            ? 'hole'
            : h.type === 'none' || h.type === 'board'
              ? ''
              : 'wirec';
    this.svg.dataset.c = c;
    let ep = h.ep;
    if (h.type === 'part' && !ep) {
      const q = this.endpointAt(g, 0.45),
        u = q && this.used.get(q.part + '.' + q.pin);
      if (u && u.part === h.p.id) ep = q;
    }
    if (h.type === 'wire') {
      const w = this.app.project.wires.find(q => q.id === h.wire);
      ep = w && { ...w.a, ...this.posOf(w.a), wire: true };
    }
    this.hov = ep || null;
    this.highlight(ep);
    const r = this.svg.getBoundingClientRect();
    this.hx = e.clientX - r.left;
    this.hy = e.clientY - r.top;
    this.card.point(note ? null : this.topic(h, g), this.hx, this.hy);
    if (ep) this.tipText();
    else if (h.type === 'part' && !note) {
      const d = AS.parts.get(h.p.kind);
      this.showTip(
        this.hx,
        this.hy,
        `${h.p.id}: ${d.name}${h.p.kind === 'resistor' ? ', ' + AS.util.ohms(+h.p.props.ohms) : ''}`
      );
    } else this.tip.hidden = true;
  }
  // What the hover card explains: a leg, a hole, a part or an area of the Uno.
  topic(h, g) {
    if (h.type === 'part') {
      const q = h.ep || this.endpointAt(g, 0.45),
        u = q && this.nl.leads.find(l => l.part === h.p.id && l.hole.part === q.part && l.hole.pin === q.pin);
      return u ? { part: u.part, pin: u.pin } : { part: h.p.id };
    }
    if ((h.type === 'hole' || h.type === 'end') && h.ep) return { part: h.ep.part, pin: h.ep.pin };
    if (h.type === 'board' && h.p.kind === 'uno') {
      const area = AS.info.areaAt(g.x - h.p.x, g.y - h.p.y);
      return area ? { part: h.p.id, area } : null;
    }
    return null;
  }
  // The card for the selected part (key I).
  explainSel() {
    const p = this.sel && this.sel.part && this.app.project.parts.find(q => q.id === this.sel.part);
    if (!p) return;
    const b = this.bounds([p]),
      s = this.screen(b.x + b.w, b.y);
    this.card.show({ part: p.id }, s.x, s.y);
  }
  setFraming(on) {
    if (on) {
      this.cancelPending();
      this.stopPlacing();
      this.meter.set(false);
      if (this.explain) this.setExplain(false);
    }
    this.framing = on;
    this.bS.setAttribute('aria-pressed', String(on));
    this.svg.classList.toggle('framing', on);
    this.setHint(on ? 'Drag a frame around the items.' : null, true);
  }
  setExplain(on) {
    if (on) {
      this.cancelPending();
      if (this.framing) this.setFraming(false);
      this.meter.set(false);
    }
    this.explain = on;
    this.bI.setAttribute('aria-pressed', String(on));
    this.root.classList.toggle('explain', on);
    this.card.hide();
    this.setHint(on ? 'Click a port, a hole or a part to read what it does.' : null, true);
  }
  tipText() {
    const ep = this.hov;
    if (!ep) return;
    const P = this.app.project;
    let s = ep.wire
      ? `Wire: ${AS.placeName(P, P.wires.find(w => w.a.part === ep.part && w.a.pin === ep.pin).a)} to ${AS.placeName(P, P.wires.find(w => w.a.part === ep.part && w.a.pin === ep.pin).b)}`
      : AS.placeName(P, ep);
    if (!ep.wire) {
      const u = this.nl.leads.find(l => l.hole.part === ep.part && l.hole.pin === ep.pin);
      if (u) {
        const d = AS.parts.get(this.nl.byId.get(u.part).kind),
          q = d.pins.find(x => x.name === u.pin);
        s = `${u.part} ${q.label || (d.sym ? 'leg' : q.name)}, ${s}`;
      }
    }
    const v = this.volts(ep);
    this.showTip(this.hx, this.hy, v ? s + '. ' + v : s);
  }
  volts(ep) {
    const S = this.app.sim;
    if (S.state === 'idle' || !S.circuit) return '';
    const r = S.circuit.voltage(ep.part, ep.pin);
    return !r ? '' : r.floating ? 'No known voltage' : r.v.toFixed(2) + ' V';
  }
  showTip(x, y, text) {
    if (this.card.open) return;
    const t = this.tip,
      r = this.root.getBoundingClientRect();
    if (t.textContent !== text) t.textContent = text;
    t.hidden = false;
    const w = t.offsetWidth;
    t.style.transform = `translate(${Math.min(Math.max(6, x + 14), r.width - w - 6)}px, ${y > 46 ? y - 38 : y + 18}px)`;
  }
  highlight(ep) {
    ep = ep || this.diagram.mark;
    const key = ep ? ep.part + '.' + ep.pin : '';
    if (key === this._hk) return;
    this._hk = key;
    this.hotNet = ep ? this.nl.netOf(ep.part, ep.pin) : null;
    this.diagram.refresh();
    for (const q of this.wireEls.values()) q.g.classList.remove('net');
    if (!ep) {
      this.L.hl.innerHTML = '';
      return;
    }
    const net = this.nl.netOf(ep.part, ep.pin),
      me = this.nl.byId.get(ep.part),
      st = AS.geom.strip(me.kind, ep.pin);
    let a = '',
      b = '';
    for (const p of this.app.project.parts)
      for (const q of AS.geom.pinsOf(p)) {
        if (!AS.geom.isSocket(p.kind) && !AS.parts.get(p.kind).free) break;
        if (this.nl.netOf(p.id, q.name) !== net) continue;
        const c = `<circle cx="${q.x * 10}" cy="${q.y * 10}" r="4.2"/>`;
        if (p === me && AS.geom.strip(p.kind, q.name) === st) a += c;
        else b += c;
      }
    this.L.hl.innerHTML = `<g class="n2">${b}</g><g class="n1">${a}</g>`;
    for (const w of this.app.project.wires)
      if (this.nl.netOf(w.a.part, w.a.pin) === net) {
        const q = this.wireEls.get(w.id);
        if (q) q.g.classList.add('net');
      }
  }
  setHint(text, cancel) {
    this.hint.hidden = !text;
    this.root.classList.toggle('hinting', !!text);
    this.hint.textContent = '';
    if (text)
      this.hint.append(
        AS.el('span', {}, text),
        cancel
          ? AS.btn({
              text: this.explain || this.framing ? 'Close' : 'Cancel',
              on: () => this.cancel(),
              title: 'Esc'
            })
          : ''
      );
  }

  // ---------- Controls on the canvas ----------
  controls() {
    const run = this.app.sim.state !== 'idle',
      L = run
        ? this.app.project.parts.filter(p =>
            AS.parts.get(p.kind).controls.some(c => c.type === 'slider' || c.type === 'button')
          )
        : [],
      key = L.map(p => p.id).join();
    if (key === this._ck) {
      this.placeControls();
      return;
    }
    this._ck = key;
    this.ctl.textContent = '';
    this.ctlEls = L.map(p => {
      const d = AS.parts.get(p.kind),
        e = AS.el(
          'div',
          { class: 'ctl' },
          d.controls.map(c => this.app.control(p, c, true))
        );
      this.ctl.append(e);
      return { p: p.id, e };
    });
    this.placeControls();
  }
  placeControls() {
    for (const c of this.ctlEls || []) {
      const p = this.app.project.parts.find(q => q.id === c.p);
      if (!p) continue;
      const b = this.bounds([p]),
        s = this.screen(b.x + b.w / 2, b.y),
        r = this.root.clientWidth,
        w = c.e.offsetWidth;
      c.e.style.transform = `translate(${AS.util.clamp(s.x - w / 2, 4, Math.max(4, r - w - 4))}px, ${Math.max(4, s.y - c.e.offsetHeight - 6)}px)`;
    }
  }
  frame(n) {
    const S = this.app.sim;
    for (const [id, v] of this.views) v.update(S.part(id), S);
    if (n % 3 === 0) this.diagram.frame();
    if (n % 6 === 0) {
      if (this.hov && !this.tip.hidden) this.tipText();
      this.card.live();
    }
  }
};
