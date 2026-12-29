// The panel of the multimeter, its two probes and the open wire. lib/engine/circuit/meter.js does the measurement.
import AS from '../as.js';

const PROBES = ['Red', 'Black (COM)'],
  SHORT = ['Red', 'COM'],
  GAP = 26,
  HANDLE = [
    [12, -26],
    [-12, -26]
  ];

AS.MeterTool = class {
  constructor(ws) {
    this.ws = ws;
    this.app = ws.app;
    this.meter = new AS.Meter();
    this.open = false;
    this.next = 0; // the probe that the next click places
    this.moving = null; // the probe that follows the pointer: { i, x, y }
    this.beeps = false;
    this.known = new Set(); // the errors from before the meter had its present connection
    this.over = new WeakMap(); // an error that the meter caused, and its last time
    const E = AS.el;
    this.out = E('output', { class: 'mv' });
    this.unit = E('span', { class: 'mu' });
    this.msg = E('p', { class: 'mmsg', role: 'status' });
    this.bFuse = AS.btn({ text: 'Put in a new fuse', class: 'primary', on: () => this.newFuse() });
    this.dial = E(
      'fieldset',
      { class: 'mdial' },
      E('legend', {}, 'Dial of the multimeter'),
      Object.entries(AS.DIALS).map(([id, d]) =>
        E(
          'label',
          { title: d.about },
          E('input', {
            type: 'radio',
            name: 'meterdial',
            value: id,
            'aria-label': d.about,
            onchange: () => this.setDial(id)
          }),
          E('span', {}, d.name)
        )
      )
    );
    this.picks = PROBES.map((name, i) =>
      E(
        'button',
        {
          type: 'button',
          class: 'btn mpick m' + i,
          title: `The next click places the ${name.toLowerCase()} probe`,
          onclick: () => this.choose(i)
        },
        E('i', {}),
        E('span', {})
      )
    );
    this.inputs = PROBES.map((name, i) =>
      E('input', { list: 'meterpins', size: 8, 'aria-label': name + ' probe', onchange: () => this.typed(i) })
    );
    this.names = E('datalist', { id: 'meterpins' });
    this.wires = E('select', { 'aria-label': 'Wire', onchange: () => this.setWire(this.wires.value) });
    this.wireRow = E('label', {}, 'In this wire ', this.wires);
    this.err = E('p', { class: 'err', role: 'alert' });
    this.el = E(
      'section',
      {
        class: 'meter',
        hidden: true,
        'aria-label': 'Multimeter',
        onkeydown: e => {
          if (e.key !== 'Escape') return;
          e.stopPropagation();
          this.set(false);
          ws.bM.focus();
        }
      },
      E(
        'header',
        {},
        E('strong', {}, 'Multimeter'),
        AS.btn({ icon: 'close', label: 'Close the multimeter', on: () => this.set(false) })
      ),
      E('div', { class: 'mscreen' }, this.out, this.unit),
      this.dial,
      E(
        'div',
        { class: 'mprobes' },
        this.picks,
        AS.btn({ icon: 'reset', label: 'Swap the red and the black probe', on: () => this.swap() })
      ),
      this.msg,
      this.bFuse,
      E(
        'details',
        {},
        E('summary', {}, 'Type the points'),
        E(
          'div',
          { class: 'mtype' },
          E('label', {}, 'Red ', this.inputs[0]),
          E('label', {}, 'Black ', this.inputs[1]),
          this.wireRow
        ),
        this.err,
        this.names
      )
    );
  }

  // ---------- Open and close ----------
  set(on) {
    if (on === this.open) return;
    const { ws } = this;
    ws.cancelPending();
    if (on) {
      if (ws.explain) ws.setExplain(false);
      if (ws.framing) ws.setFraming(false);
      ws.select(null);
      this.meter = new AS.Meter(this.meter.dial);
      this.next = 0;
      this.err.textContent = '';
    }
    if (!on && this.app.sim.state === 'idle') for (const id of [...this.app.sim.held]) this.app.press(id, false);
    this.open = on;
    this.moving = null;
    this.el.hidden = !on;
    ws.bM.setAttribute('aria-pressed', String(on));
    ws.root.classList.toggle('metering', on);
    this.app.pdirty = true; // The error card depends on the meter.
    this.changed();
    if (ws.auto) ws.fitAll();
    else if (!on) ws.root.classList.remove('tight');
    if (on && ws.byKeyboard) this.dial.querySelector(':checked').focus();
  }
  /** The meter changed: connect it again and draw it. */
  changed() {
    this.forget();
    this.app.sim.connect(this.open ? this.meter : null);
    this.ws.drawSel();
    this.cutWire();
    this.show();
  }
  /** The project changed. A probe on a deleted part goes away. */
  prune() {
    if (!this.open) return;
    this.meter.prune(this.app.project);
    this.show();
  }

  // ---------- Actions ----------
  setDial(id) {
    this.app.audio.wake();
    this.meter.setDial(id);
    this.changed();
  }
  choose(i) {
    this.next = i;
    this.show();
  }
  place(i, point) {
    this.meter.setProbe(i, point);
    this.next = this.meter.probes[1] ? 0 : 1;
    if (!this.meter.probes[0]) this.next = 0;
    this.err.textContent = '';
    this.changed();
  }
  setWire(id) {
    if (id) this.meter.setWire(id);
    else this.meter.wire = null;
    this.next = 0;
    this.err.textContent = '';
    this.changed();
  }
  swap() {
    this.meter.swap();
    this.changed();
  }
  newFuse() {
    this.meter.newFuse();
    this.changed();
  }
  typed(i) {
    const text = this.inputs[i].value,
      point = this.ws.pointByName(text);
    if (point) this.place(i, point);
    else this.err.textContent = text.trim() ? `There is no hole or pin with the name ${text}.` : '';
  }

  /** The two ends of the open wire. Their voltages can be different. */
  get gap() {
    const w = this.open && this.app.project.wires.find(q => q.id === this.meter.wire);
    return w ? [w.a, w.b] : null;
  }

  // ---------- Pointer ----------
  reach(touch) {
    return touch ? AS.util.clamp(18 / (10 * this.ws.view.k), 0.6, 1.2) : 0.6;
  }
  /** A press on the work area. A probe can move. A click places a probe or selects a wire. */
  down(M, g, touch) {
    M.click = () => this.pick(g, touch);
    const i = this.probeAt(g, touch);
    if (i >= 0) Object.assign(M, { type: 'probe', i });
  }
  pick(g, touch) {
    const ep = this.ws.endpointAt(g, this.reach(touch)),
      w = this.meter.mode.fuse && !(ep && ep.d < 0.3) && this.ws.wireAt(g, touch ? 0.8 : 0.4);
    if (w) this.setWire(w.id);
    else if (ep) this.place(this.next, ep);
  }
  probeAt(g, touch) {
    const r = this.reach(touch);
    return this.meter.probes.findIndex((e, i) => {
      const c = e && this.ws.posOf(e);
      if (!c) return false;
      const [x, y] = HANDLE[i].map(v => v / 10),
        t = AS.util.clamp(((g.x - c.x) * x + (g.y - c.y) * y) / (x * x + y * y), 0, 1);
      return Math.hypot(c.x + t * x - g.x, c.y + t * y - g.y) < r;
    });
  }
  drag(i, g) {
    const ep = this.ws.endpointAt(g, 0.8);
    this.moving = { i, x: ep ? ep.x : g.x, y: ep ? ep.y : g.y, ep };
    this.ws.highlight(ep);
    this.ws.drawSel();
  }
  drop() {
    const m = this.moving;
    this.moving = null;
    this.ws.highlight(null);
    if (m && m.ep) this.place(m.i, m.ep);
    else this.ws.drawSel();
  }
  cancelDrag() {
    this.moving = null;
    this.ws.highlight(null);
    this.ws.drawSel();
  }

  // ---------- Drawing ----------
  draw() {
    if (!this.open) return '';
    return this.meter.probes
      .map((e, i) => {
        const c = this.moving && this.moving.i === i ? this.moving : e && this.ws.posOf(e),
          [x, y] = HANDLE[i];
        return c
          ? `<g class="probe p${i}" transform="translate(${c.x * 10} ${c.y * 10})"><path class="edge" d="M0 0 ${x} ${y}"/><circle r="4"/><path d="M0 0 ${x} ${y}"/></g>`
          : '';
      })
      .join('');
  }
  /** Shows the selected wire as an open wire with the meter between its two halves. */
  cutWire() {
    this.cut?.mark.remove();
    for (const p of this.cut?.paths || []) p.removeAttribute('stroke-dasharray');
    this.cut = null;
    const q = this.open && this.meter.wire && this.ws.wireEls.get(this.meter.wire);
    if (!q) return;
    const paths = [...q.g.querySelectorAll(':scope > path')],
      length = paths[0].getTotalLength(),
      gap = Math.min(GAP, length * 0.6),
      at = s => paths[0].getPointAtLength(s),
      ends = [at((length - gap) / 2), at((length + gap) / 2)],
      mid = { x: (ends[0].x + ends[1].x) / 2, y: (ends[0].y + ends[1].y) / 2 },
      mark = AS.svg('g', { class: 'amp' });
    for (const p of paths) p.setAttribute('stroke-dasharray', `${(length - gap) / 2} ${gap} ${length}`);
    mark.innerHTML =
      ends
        .map((e, i) => {
          const c = 'p' + (this.meter.turned ? 1 - i : i);
          return `<path class="${c}" d="M${e.x} ${e.y}L${mid.x} ${mid.y}"/><circle class="${c}" cx="${e.x}" cy="${e.y}" r="3"/>`;
        })
        .join('') +
      `<circle class="body" cx="${mid.x}" cy="${mid.y}" r="7.5"/><text x="${mid.x}" y="${mid.y + 3.6}">A</text>`;
    q.g.append(mark);
    this.cut = { mark, paths };
  }

  // ---------- Display ----------
  frame(n) {
    if (this.open && n % (this.app.sim.state === 'idle' ? 20 : 6) === 0) this.show();
  }
  nameOf(e) {
    const p = this.ws.pointByName(e.pin);
    return p && p.part === e.part && p.pin === e.pin ? e.pin : `${e.part}.${e.pin}`;
  }
  wireName(w) {
    return `${this.nameOf(w.a)} to ${this.nameOf(w.b)}`;
  }
  show() {
    const { meter } = this;
    if (!this.open) {
      this.beeps = false;
      return;
    }
    const r = meter.read(this.app.sim),
      put = (e, text) => e.textContent !== text && (e.textContent = text),
      P = this.app.project;
    this.beeps = !!r.beep;
    this.dial.querySelector(`[value="${meter.dial}"]`).checked = true;
    this.el.dataset.state = r.state;
    put(this.out, r.text);
    put(this.unit, r.unit);
    put(this.msg, AS.touch([this.error()?.message, this.text(r)].filter(Boolean).join(' ')));
    this.bFuse.hidden = r.state !== 'fuse';
    meter.probes.forEach((e, i) => {
      const name = e ? this.nameOf(e) : '';
      put(this.picks[i].lastChild, `${SHORT[i]}${name ? ': ' + name : ''}`);
      this.picks[i].setAttribute('aria-pressed', String(!meter.wire && this.next === i));
      if (document.activeElement !== this.inputs[i]) this.inputs[i].value = name;
    });
    this.wireRow.hidden = !meter.mode.fuse;
    const key = JSON.stringify([P.wires.map(w => [w.id, w.a, w.b]), P.parts.map(p => p.id)]);
    if (key !== this.listed) {
      this.listed = key;
      this.wires.replaceChildren(
        AS.el('option', { value: '' }, 'No wire'),
        ...P.wires.map(w => AS.el('option', { value: w.id }, this.wireName(w)))
      );
      this.names.replaceChildren(...this.ws.pinNames().map(n => AS.el('option', { value: n })));
    }
    this.wires.value = meter.wire || '';
  }
  /** A current input across two points can cause an error. This error ends when the meter changes. */
  forget() {
    const list = this.app.sim.problems();
    if (this.across) for (const p of list) if (!this.known.has(p)) this.over.set(p, p.t);
    this.known = new Set(list);
    this.across = this.open && this.meter.mode.fuse && !this.meter.wire && this.meter.probes.every(Boolean);
  }
  /** The circuit error to show. An error that occurs one time stays until the next run. */
  error() {
    return this.app.circuitError(this.app.sim.problems().filter(p => !(this.over.get(p) >= p.t)));
  }
  text(r) {
    const { meter } = this,
      { fuse, dead } = meter.mode,
      slow = this.app.sim.speed < 1,
      battery = dead && this.app.project.parts.some(p => p.kind === 'battery');
    switch (r.state) {
      case 'fuse':
        return `The fuse is open. The current was more than ${fuse < 1 ? fuse * 1000 + ' mA' : fuse + ' A'} for 10 ms. Do not connect a current input across a supply. Put it in series.`;
      case 'open':
        if (fuse && !meter.probes.some(Boolean)) return 'Click a wire. The meter then goes in series in this wire.';
        return `Click a point for the ${this.next ? 'black probe (COM)' : 'red probe'}.`;
      case 'stop':
        return 'Click Stop first. This dial measures only without power.';
      case 'run':
        return 'Click Run to measure. This dial needs power.';
      case 'wait':
        return slow
          ? 'Slow motion is on. One value needs 0.33 s of the sketch time.'
          : 'The meter calculates the first value.';
      case 'paused':
        return 'The sketch does not run now. The meter has no value yet.';
      case 'unknown':
        return 'One point has no known voltage. No path of parts connects the two probes.';
      case 'ol':
        if (meter.dial === 'diode') return 'OL: no current flows in this direction.';
        return dead
          ? 'OL: no path between the probes, or a very high resistance.'
          : 'OL: the value is above the range.';
    }
    if (meter.dial === 'beep') return r.beep ? 'Beep: the two points are connected.' : 'No beep: 50 Ω or more.';
    if (meter.wire) return 'The wire is open. Its current flows through the meter.';
    if (fuse) return 'Click a wire to measure its current.';
    if (battery) return 'The meter measures without the battery.';
    if (meter.dial === 'ohm') return 'Other parts on the same path change this value.';
    return '';
  }
};
