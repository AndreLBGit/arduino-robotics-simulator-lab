// The coach shows the next action of a lesson step: the place of a part, the two ends of a wire, or the Run button.
// AS.Guide finds the actions. This file draws them and makes the cards that the learner can drag.
import AS from '../as.js';

AS.Coach = class {
  constructor(app) {
    this.app = app;
    this.list = [];
    this.done = [];
    this.off = new Set();
    this.show = new Set();
    this.id = '';
    this.step = null;
    this.plan = null;
    const E = AS.el;
    this.bar = E('div', { class: 'coach', hidden: true, role: 'status' });
    app.ws.root.append(this.bar);
    this.hand = E('div', { class: 'handy', hidden: true, 'aria-hidden': 'true' });
    this.hand.innerHTML =
      '<svg viewBox="0 0 28 32" width="28" height="32"><path d="M9 3.5a2.4 2.4 0 0 1 4.8 0V14l6.9 1.5a4 4 0 0 1 3.1 4.6l-1 6A5 5 0 0 1 17.900 30.300h-5.200a5 5 0 0 1-4-2L3 20.300a2.300 2.300 0 0 1 3.500-3L9 19.500z" fill="#fff" stroke="#1c2326" stroke-width="1.800" stroke-linejoin="round"/></svg>';
    document.body.append(this.hand);
    document.addEventListener('pointerdown', () => this.stopDemo(), { capture: true, signal: app.signal });
  }

  // ---------- Which actions ----------
  planOf(l, s) {
    return s.plan ? s.plan() : s.sol ? s.sol() : l.solution ? l.solution() : null;
  }
  static circuit(p) {
    return p ? JSON.stringify([p.parts.map(q => [q.id, q.kind, q.x, q.y]), p.wires.map(w => [w.a, w.b])]) : '';
  }
  // True if this step shows its marks. A challenge shows them only after a click.
  get on() {
    return !!this.step && !this.off.has(this.id) && (this.step.id !== 'challenge' || this.show.has(this.id));
  }
  get active() {
    return this.on && this.list.length > 0;
  }
  sync() {
    // the app calls this after each change of the project, the step or the run state
    const A = this.app,
      L = A.learn,
      l = L.lesson,
      s = l && L.run ? L.run.current() : null,
      id = s ? l.id + '.' + s.id : '';
    if (id !== this.id) this.enter(l, s, id);
    const before = this.list;
    let list = [];
    if (this.on && this.plan && !this.skip) {
      list = AS.Guide.all(this.plan, A.project, { place: s.place, drop: s.drop });
      if (s.undo && list.length && A.undoL.length) list = [{ type: 'undo', key: 'undo' }];
    }
    let P = A.project;
    for (const a of list) {
      this.words(P, a);
      if (a.type !== 'undo') P = AS.Guide.apply(P, a);
    }
    const now = new Set(list.map(a => a.key));
    this.done = this.done.filter(a => !now.has(a.key));
    if (list.length < before.length)
      for (const a of before) if ((a.type === 'part' || a.type === 'wire') && !now.has(a.key)) this.done.push(a);
    this.list = list;
    this.draw();
    this.nudge();
    const sig = id + this.on + list.map(a => a.key + a.label).join() + '/' + this.done.length;
    if (sig !== this.sig) {
      this.sig = sig;
      this.lists();
    }
  }
  enter(l, s, id) {
    this.id = id;
    this.step = s;
    this.list = [];
    this.done = [];
    this.skip = false;
    this.used = new Set();
    this.plan = s ? this.planOf(l, s) : null;
    this.code0 = this.app.editor ? this.app.editor.code : '';
    this.stopDemo();
    clearTimeout(this.wait);
    if (s && s.run && this.plan) {
      // The checks accept other circuits than the plan. If the last step accepted this circuit, the coach accepts it too.
      const R = this.app.learn.run.all,
        i = R.indexOf(R.find(x => x.id === s.id)),
        C = AS.Coach.circuit,
        prev = i ? this.planOf(l, R[i - 1]) : l.start();
      if (C(prev) === C(this.plan) && AS.Guide.next(this.plan, this.app.project, s)) {
        const c = R.slice(0, i)
          .reverse()
          .find(x => !x.run && !x.place);
        let ok = i > 0 && !R[i - 1].place;
        if (c)
          try {
            ok = !!c.check(this.app.learn.run.h);
          } catch (e) {
            ok = false;
          }
        this.skip = ok;
      }
    }
    this.app.trayStep(true);
    if (s && s.id !== 'challenge') this.wait = setTimeout(() => this.firstDemo(), 1100);
  }
  words(P, a) {
    const G = AS.Guide,
      cap = t => t[0].toUpperCase() + t.slice(1);
    a.sub = '';
    if (a.type === 'undo') {
      a.label = 'Undo';
      a.text = 'Click Undo until the resistor is back.';
      return;
    }
    if (a.type === 'part') {
      a.label = cap(G.name(a.kind, a.props));
      a.text = `Drag the ${G.name(a.kind, a.props)} to the marked place.`;
      return;
    }
    if (a.type === 'wire') {
      const x = G.where(P, a.a),
        y = G.where(P, a.b),
        leg = G.leg(P, a.b) || G.leg(P, a.a);
      a.label = cap(x) + ' to ' + y;
      a.text = `Drag from ${x} to ${y}.`;
      a.sub = leg ? cap(leg) : '';
      a.la = G.where(P, a.a).replace('hole ', '');
      a.lb = y
        .replace('hole ', '')
        .replace(/ of the .*/, '')
        .replace(/^the /, '');
      return;
    }
    const t = G.text(P, a),
      i = t.indexOf('. ');
    a.text = i < 0 ? t : t.slice(0, i + 1);
    a.sub = i < 0 ? '' : t.slice(i + 2).replace(/\.$/, '');
    a.label = a.text.replace(/\.$/, '');
  }
  // The action for a part of this kind, for a drag from any list.
  goal(kind, key) {
    return this.on
      ? this.list.find(a => a.type === 'part' && a.kind === kind && (!key || a.key === key)) || null
      : null;
  }
  moveGoal(id) {
    return this.on ? this.list.find(a => a.type === 'move' && a.part === id) || null : null;
  }
  // The other end for a wire that starts in this hole.
  wireGoal(e) {
    if (!this.on) return null;
    const nl = this.app.ws.nl,
      n = nl.netOf(e.part, e.pin);
    for (const a of this.list)
      if (a.type === 'wire') {
        if (nl.netOf(a.a.part, a.a.pin) === n) return { a, to: a.b, from: a.a };
        if (nl.netOf(a.b.part, a.b.pin) === n) return { a, to: a.a, from: a.b };
      }
    return null;
  }
  // The marked end that is near this place. A press near the mark is enough.
  startNear(g, r) {
    if (!this.on) return null;
    let b = null,
      d = r;
    for (const a of this.list)
      if (a.type === 'wire') {
        for (const e of [a.a, a.b]) {
          const l = Math.hypot(e.x - g.x, e.y - g.y);
          if (l < d) {
            d = l;
            b = e;
          }
        }
        break;
      }
    return b;
  }

  // ---------- Marks in the work area ----------
  // o.kind: the learner drags this kind. o.wire: the learner pulls this wire.
  draw(o = this.drag || {}) {
    const ws = this.app.ws,
      g = ws.L.guide,
      a = !this.on
        ? null
        : o.move
          ? this.moveGoal(o.move)
          : o.kind
            ? this.goal(o.kind, o.key)
            : o.wire
              ? o.wire.a
              : o.none
                ? null
                : this.list[0];
    g.textContent = '';
    for (const q of ws.wireEls.values()) q.g.classList.remove('wrong');
    this.cur = a;
    this.drawBar(o.kind || o.wire || o.move || o.none ? null : this.list[0]);
    if (!a) return;
    const S = AS.svg,
      pill = (x, y, t) => {
        const w = t.length * 5.4 + 10,
          e = S('g', { class: 'pill', transform: `translate(${x} ${y})` });
        e.innerHTML = `<rect x="${-w / 2}" y="-7" width="${w}" height="14" rx="7"/><text y="3.2" text-anchor="middle"></text>`;
        e.lastChild.textContent = t;
        return e;
      };
    const ring = (x, y, c = '') => {
      const e = S('g', { class: 'goal ' + c, transform: `translate(${x * 10} ${y * 10})` });
      e.innerHTML = '<circle class="w" r="7"/><circle class="r" r="5.4"/>';
      return e;
    };
    if (a.type === 'part' || a.type === 'move') {
      const v = AS.makeView({ kind: a.kind, props: a.props, rot: a.rot }),
        b = AS.partBox(a.kind);
      v.update(null, { state: 'idle' });
      v.g.setAttribute('class', v.g.getAttribute('class') + ' want');
      v.g.setAttribute('transform', `translate(${a.x * 10} ${a.y * 10}) rotate(${a.rot || 0})`);
      const box = S('rect', {
        class: 'wantbox',
        x: b.x * 10 - 3,
        y: b.y * 10 - 3,
        width: b.w * 10 + 6,
        height: b.h * 10 + 6,
        rx: 6,
        transform: `translate(${a.x * 10} ${a.y * 10}) rotate(${a.rot || 0})`
      });
      g.append(v.g, box, ...a.at.map(q => S('circle', { class: 'leg', cx: q.x * 10, cy: q.y * 10, r: 3.9 })));
      if (a.type === 'move') {
        const p = this.app.project.parts.find(q => q.id === a.part);
        if (p) {
          const f = ws.bounds([p]);
          g.append(
            S('rect', {
              class: 'wrongbox',
              x: f.x * 10 - 3,
              y: f.y * 10 - 3,
              width: f.w * 10 + 6,
              height: f.h * 10 + 6,
              rx: 6
            })
          );
        }
      }
    } else if (a.type === 'wire') {
      const from = o.wire ? o.wire.from : a.a,
        to = o.wire ? o.wire.to : a.b,
        p = this.app.project.parts.find(q => q.id === to.part),
        via = from === a.a ? a.via : a.via.slice().reverse(),
        d = AS.Workspace.path([
          [from.x * 10, from.y * 10],
          ...via.map(v => [v[0] * 10, v[1] * 10]),
          [to.x * 10, to.y * 10]
        ]).d;
      if (!o.wire) {
        const w = S('g', { class: 'pull' });
        w.innerHTML = `<path class="u" d="${d}"/><path class="v" d="${d}" stroke="${a.color}"/>`;
        g.append(w);
      }
      // All free holes of the same short row are correct too.
      if (p && p.kind.startsWith('breadboard') && !/^[tb][pn]/.test(to.pin)) {
        const s = AS.geom.strip(p.kind, to.pin);
        for (const q of AS.geom.pinsOf(p))
          if (q.name !== to.pin && AS.geom.strip(p.kind, q.name) === s && !ws.used.has(p.id + '.' + q.name))
            g.append(S('circle', { class: 'also', cx: q.x * 10, cy: q.y * 10, r: 4 }));
      }
      // Each label is beside its end, on the side with no wire.
      const n = e => (e === a.a ? a.la : a.lb),
        u = this.app.project.parts.find(q => q.kind === 'uno'),
        off = (e, o, t) => {
          const s = e.x < o.x || (e.x === o.x && e.x < 15) ? -1 : 1,
            uno = u && e.part === u.id;
          return pill(e.x * 10 + s * (t.length * 2.7 + 14), e.y * 10 + (uno ? (e.y < u.y + 10 ? -13 : 13) : 0), t);
        };
      if (!o.wire) g.append(ring(from.x, from.y), off(from, to, 'Start: ' + n(from)));
      g.append(ring(to.x, to.y, 'end'), off(to, from, 'End: ' + n(to)));
    } else if (a.type === 'remove') {
      if (a.wire) {
        const q = ws.wireEls.get(a.wire);
        if (q) q.g.classList.add('wrong');
      } else {
        const p = this.app.project.parts.find(q => q.id === a.part);
        if (p) {
          const f = ws.bounds([p]);
          g.append(
            S('rect', {
              class: 'wrongbox',
              x: f.x * 10 - 3,
              y: f.y * 10 - 3,
              width: f.w * 10 + 6,
              height: f.h * 10 + 6,
              rx: 6
            })
          );
        }
      }
    }
  }
  drawBar(a) {
    const b = this.bar,
      E = AS.el,
      n = this.done.length,
      was = b.hidden;
    b.hidden = !a;
    this.app.ws.root.classList.toggle('coached', !!a);
    if (!a) {
      this.barKey = '';
      return;
    }
    const key = a.key + a.text + n + this.list.length;
    if (key === this.barKey) return;
    this.barKey = key;
    const fix =
        a.type === 'remove'
          ? AS.btn({ text: 'Remove it', on: () => this.doRemove(a) })
          : a.type === 'part' || a.type === 'wire'
            ? AS.btn({ text: 'Show me', title: 'Shows the movement', on: () => this.demo() })
            : null,
      all = n + this.list.length;
    b.replaceChildren(
      E('div', { class: 'ct' }, E('strong', {}, a.text), a.sub ? E('span', {}, a.sub + '.') : null),
      all > 1 ? E('span', { class: 'cn' }, `${n + 1} of ${all}`) : '',
      fix || '',
      AS.btn({
        icon: 'close',
        label: 'Hide the help marks',
        on: () => {
          this.off.add(this.id);
          this.show.delete(this.id);
          this.sync();
        }
      })
    );
    if (was && this.app.ws.auto) this.app.ws.fitAll();
  }
  doRemove(a) {
    const ws = this.app.ws;
    ws.select(a.wire ? { wire: a.wire } : { part: a.part });
    ws.remove();
  }

  // ---------- Cards in the lesson and in the parts list ----------
  lists() {
    const L = this.app.learn;
    if (L.todoEl && L.view === 'lesson') this.fill(L.todoEl);
    this.app.trayStep();
  }
  thumb(a) {
    if (a.type === 'part' || a.kind) return AS.thumb(a.kind, a.props);
    if (a.type === 'undo') return AS.icon('undo');
    if (a.type === 'remove') return AS.icon('trash');
    const s = AS.svg('svg', { viewBox: '0 0 40 26', class: 'thumb', 'aria-hidden': 'true' });
    s.innerHTML = `<path d="M6 20C6 4 34 22 34 6" fill="none" stroke="var(--wo)" stroke-width="5.4" stroke-linecap="round"/><path d="M6 20C6 4 34 22 34 6" fill="none" stroke="${a.color}" stroke-width="3.6" stroke-linecap="round"/><circle cx="6" cy="20" r="2.6" fill="#22282b"/><circle cx="34" cy="6" r="2.6" fill="#22282b"/>`;
    return s;
  }
  card(a, cls) {
    const b = AS.el(
      'button',
      { type: 'button', class: cls, 'data-card': a.key, title: a.text },
      this.thumb(a),
      AS.el(
        'span',
        {},
        a.type === 'wire' && cls !== 'tcard' ? `${a.la} → ${a.lb}` : a.label,
        a.sub && cls === 'tcard' && a.type === 'wire' ? AS.el('small', {}, a.sub) : null
      )
    );
    if (a.type === 'part') this.app.dragItem(b, a.kind, a.key);
    else if (a.type === 'wire') this.app.dragWire(b, a);
    else if (a.type === 'remove') b.addEventListener('click', () => this.doRemove(a));
    else if (a.type === 'undo') b.addEventListener('click', () => this.app.undo());
    else b.addEventListener('click', () => this.app.ws.reveal({ part: a.part }));
    return b;
  }
  fill(box) {
    const E = AS.el;
    box.replaceChildren();
    box.hidden = !this.on || !(this.list.length + this.done.length);
    if (box.hidden) return;
    box.append(
      ...this.done.map(a => E('li', { class: 'ok' }, AS.icon('check'), E('span', {}, a.label))),
      ...this.list.map((a, i) => E('li', { class: i ? '' : 'now' }, this.card(a, 'tcard')))
    );
  }
  // The content of the tab "This step" in the parts list.
  tray(list) {
    const E = AS.el,
      s = this.step,
      say = (icon, t, ...x) => list.append(E('div', { class: 'say' }, AS.icon(icon), E('p', {}, t), ...x)),
      P = this.list.filter(a => a.type === 'part'),
      W = this.list.filter(a => a.type === 'wire');
    if (!this.on) {
      say(
        'bulb',
        s && s.id === 'challenge' ? 'This is a challenge. Select the parts yourself.' : 'The help marks are off.',
        AS.btn({ text: 'Show me where', on: () => this.help() })
      );
      return;
    }
    for (const a of P) list.append(E('div', { role: 'listitem' }, this.card(a, 'item want1')));
    for (const a of W) list.append(E('div', { role: 'listitem' }, this.card(a, 'item wire1')));
    if (!P.length && !W.length)
      say(
        'check',
        this.done.length
          ? 'The circuit is ready.'
          : this.plan || !s
            ? 'This step needs no new parts.'
            : 'This step needs no parts.',
        s && s.run
          ? E('span', { class: 'dim' }, this.ready() ? 'Click Run.' : 'Change the code. Then click Run.')
          : null
      );
  }
  help() {
    this.app.ws.select(null);
    this.off.delete(this.id);
    if (this.step && this.step.id === 'challenge') this.show.add(this.id);
    this.sync();
    this.app.trayStep(true);
  }

  // ---------- The Run button, the Undo button and the parts to operate ----------
  // True if the learner can click Run now: the circuit is ready and the code is changed, or needs no change.
  ready() {
    const s = this.step,
      A = this.app;
    if (!s || !s.run || this.list.length || !A.codeOk) return false;
    const n = t => t.replace(/\s+/g, ' ').trim(),
      c = A.editor.code;
    return /^Click Run/.test(s.text[0]) || c !== this.code0 || !this.plan || n(this.plan.code) === n(c);
  }
  nudge() {
    const A = this.app,
      idle = A.sim.state === 'idle',
      r = this.on && idle && this.ready();
    A.bRun.classList.toggle('nudge', !!r);
    A.bUndo.classList.toggle('nudge', this.on && !!this.list[0] && this.list[0].type === 'undo');
    this.operate();
  }
  // While the sketch runs: marks the button to press or the knob to turn.
  operate() {
    const A = this.app,
      ws = A.ws,
      L = [];
    ws.root.querySelectorAll('.ctl.nudge').forEach(e => e.classList.remove('nudge'));
    ws.L.oper.textContent = '';
    if (!this.on || A.sim.state !== 'running' || !this.step.do) return;
    for (const [, act, id] of this.step.do) {
      if (act === 'release' || L.some(x => x.id === id)) continue;
      const k = this.plan && this.plan.parts.find(p => p.id === id),
        p = A.project.parts.find(q => q.id === id) || (k && A.project.parts.find(q => q.kind === k.kind));
      if (!p || this.used.has(p.id)) continue;
      L.push({ id });
      if (act === 'press' || p.kind === 'pot') {
        const b = AS.parts.get(p.kind).body,
          c = p.kind === 'pot' ? [2, -2.9] : [b.x + b.w / 2, b.y + b.h / 2],
          [x, y] = AS.geom.rotate(c[0], c[1], p.rot),
          g = AS.svg('g', { class: 'oper', transform: `translate(${(p.x + x) * 10} ${(p.y + y) * 10})` }),
          t = act === 'press' ? 'Press' : 'Turn',
          w = t.length * 5.6 + 12,
          r = p.kind === 'pot' ? 25 : 17;
        g.innerHTML = `<circle class="w" r="${r}"/><circle class="r" r="${r}"/><g class="pill" transform="translate(0 ${-r - 11})"><rect x="${-w / 2}" y="-7" width="${w}" height="14" rx="7"/><text y="3.2" text-anchor="middle">${t}</text></g>`;
        ws.L.oper.append(g);
      }
      const c = (ws.ctlEls || []).find(q => q.p === p.id);
      if (c) c.e.classList.add('nudge');
    }
  }
  operated(id) {
    if (!this.used || this.used.has(id)) return;
    this.used.add(id);
    this.operate();
  }

  // ---------- A hand that shows the movement ----------
  firstDemo() {
    const a = this.list[0],
      seen = AS.store.get('demo') || {};
    if (
      !a ||
      !this.on ||
      (a.type !== 'part' && a.type !== 'wire') ||
      seen[a.type] ||
      document.querySelector('dialog[open]') ||
      this.app.sim.state !== 'idle'
    )
      return;
    seen[a.type] = true;
    AS.store.set('demo', seen);
    this.demo();
  }
  demo() {
    this.stopDemo();
    const a = this.list[0],
      ws = this.app.ws,
      r = ws.svg.getBoundingClientRect();
    if (!a || r.width < 40) return;
    let A,
      B,
      chip = null;
    if (a.type === 'part') {
      const b = AS.partBox(a.kind),
        [cx, cy] = AS.geom.isSocket(a.kind)
          ? [b.x + b.w / 2, b.y + b.h / 2]
          : AS.geom.rotate(b.x + b.w / 2, b.y + b.h / 2, a.rot),
        t = ws.screen(a.x + cx, a.y + cy);
      B = [t.x + r.left, t.y + r.top];
      this.app.trayStep(true);
      const c = [...document.querySelectorAll(`[data-card="${a.key}"]`)].filter(e => e.offsetParent).pop();
      if (!c) return;
      const q = c.querySelector('.thumb').getBoundingClientRect();
      A = [q.left + q.width / 2, q.top + q.height / 2];
      chip = ws.chipOf({ kind: a.kind, props: a.props, rot: a.rot }, cx, cy);
    } else if (a.type === 'wire') {
      const s = ws.screen(a.a.x, a.a.y),
        t = ws.screen(a.b.x, a.b.y);
      A = [s.x + r.left, s.y + r.top];
      B = [t.x + r.left, t.y + r.top];
    } else return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const h = this.hand,
      at = (p, s = 1) => `translate(${p[0] - 10}px, ${p[1] - 2}px) scale(${s})`,
      T = { duration: 2300, easing: 'linear' },
      glide = 'cubic-bezier(.45, .05, .25, 1)';
    h.hidden = false;
    const an = [
      h.animate(
        [
          { transform: at([A[0] + 26, A[1] + 34]), opacity: 0, easing: 'ease-out' },
          { transform: at(A), opacity: 1, offset: 0.16 },
          { transform: at(A, 0.86), opacity: 1, offset: 0.26, easing: glide },
          { transform: at(B, 0.86), opacity: 1, offset: 0.72 },
          { transform: at(B), opacity: 1, offset: 0.84 },
          { transform: at(B), opacity: 0 }
        ],
        T
      )
    ];
    if (chip) {
      document.body.append(chip);
      const c = p => `translate(${p[0]}px, ${p[1]}px)`;
      an.push(
        chip.animate(
          [
            { transform: c(A), opacity: 0 },
            { transform: c(A), opacity: 0, offset: 0.24 },
            { transform: c(A), opacity: 0.95, offset: 0.28, easing: glide },
            { transform: c(B), opacity: 0.95, offset: 0.72 },
            { transform: c(B), opacity: 0.95, offset: 0.86 },
            { transform: c(B), opacity: 0 }
          ],
          T
        )
      );
    } else {
      const p = ws.L.guide.querySelector('.pull .v');
      if (p) {
        const n = p.getTotalLength();
        p.style.animation = 'none';
        an.push(
          p.animate(
            [
              { strokeDasharray: `0 ${n}`, opacity: 1 },
              { strokeDasharray: `0 ${n}`, opacity: 1, offset: 0.26, easing: glide },
              { strokeDasharray: `${n} 0`, opacity: 1, offset: 0.72 },
              { strokeDasharray: `${n} 0`, opacity: 1 }
            ],
            T
          )
        );
      }
    }
    this.anim = { an, chip };
    an[0].onfinish = () => this.stopDemo();
  }
  stopDemo() {
    clearTimeout(this.wait);
    const m = this.anim;
    if (!m) return;
    this.anim = null;
    m.an.forEach(x => x.cancel());
    if (m.chip) m.chip.remove();
    this.hand.hidden = true;
    const p = this.app.ws.L.guide.querySelector('.pull .v');
    if (p) p.style.animation = '';
  }
};
