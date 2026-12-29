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

  /** Forgets the step. The next sync enters the present step again. */
  reset() {
    this.id = null;
    this.step = null;
    this.plan = null;
    this.list = [];
    this.done = [];
    this.off.clear();
    this.show.clear();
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
    return !!this.step && !this.off.has(this.id) && (!AS.quiet(this.step) || this.show.has(this.id));
  }
  get active() {
    return this.on && this.list.length > 0;
  }
  sync() {
    // the app calls this after each change of the project, the step or the run state
    const A = this.app,
      L = A.learn,
      l = L.lesson,
      s = l ? L.step : null,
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
      // A number and its unit stay on one line.
      for (const k of ['label', 'text', 'sub']) a[k] = a[k].replace(/(\d) (?=k?Ω)/g, '$1\u00a0');
      if (a.type !== 'undo') P = AS.Guide.apply(P, a);
    }
    const now = new Set(list.map(a => a.key));
    this.done = this.done.filter(a => !now.has(a.key));
    if (list.length < before.length)
      for (const a of before) if ((a.type === 'part' || a.type === 'wire') && !now.has(a.key)) this.done.push(a);
    this.list = list;
    // A wrong wire: say where it must go.
    const w = list.find(a => a.type === 'wire'),
      nl = this.app.ws.nl,
      net = e => nl.netOf(e.part, e.pin);
    for (const a of list)
      if (w && a.type === 'remove' && a.ends && a.why !== 'full' && a.why !== 'empty' && s && s.id !== 'burn')
        if ([w.a, w.b].some(x => a.ends.some(y => net(x) === net(y)))) a.sub = `The correct wire is: ${w.label}`;
    this.draw();
    this.focus();
    this.spotKey = '';
    this.nudge();
    const sig = id + this.app.learn.mode + this.on + list.map(a => a.key + a.label).join() + '/' + this.done.length;
    if (sig !== this.sig) {
      this.sig = sig;
      this.lists();
    }
  }
  // On a phone the bench moves and zooms to the two ends of the next wire. "Show all" goes back.
  focus() {
    const a = this.on && this.list[0],
      ws = this.app.ws,
      key = a && a.type === 'wire' ? a.key : '';
    if (!AS.small() || !AS.coarse() || key === this.focused) return;
    const was = this.focused;
    this.focused = key;
    if (key) {
      const x = Math.min(a.a.x, a.b.x),
        y = Math.min(a.a.y, a.b.y);
      ws.fitBox({ x, y, w: Math.abs(a.a.x - a.b.x), h: Math.abs(a.a.y - a.b.y) }, 48);
    } else if (was) ws.fitAll(true);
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
    if (s && !AS.quiet(s)) this.wait = setTimeout(() => this.firstDemo(), 1100);
  }
  words(P, a) {
    const G = AS.Guide,
      cap = t => t[0].toUpperCase() + t.slice(1);
    a.sub = '';
    if (a.type === 'undo') {
      a.label = 'Click Undo';
      a.text = AS.touch('Click Undo until the resistor is back.');
      return;
    }
    if (a.type === 'part') {
      a.label = cap(G.name(a.kind, a.props));
      const n = G.name(a.kind, a.props);
      a.text = AS.coarse()
        ? `Tap the ${n}. Then tap the yellow mark.`
        : `Drag the ${n} to the yellow mark on the ${AS.geom.isSocket(a.kind) || AS.parts.get(a.kind).free ? 'bench' : 'breadboard'}.`;
      return;
    }
    if (a.type === 'wire') {
      const x = G.where(P, a.a),
        y = G.where(P, a.b),
        short = (t, e) =>
          (G.leg(P, e) ? t.replace('hole ', '') : t.replace('hole ', '').replace(/ of the .*/, '')).replace(
            /^the /,
            ''
          ),
        name = (e, t) => {
          const leg = G.leg(P, e);
          return leg ? AS.legName(leg) : t;
        };
      a.la = short(x, a.a);
      a.lb = short(y, a.b);
      const from = name(a.a, x),
        to = name(a.b, y);
      a.label = `${cap(from)} to ${to}`;
      a.text = `Connect ${from} to ${to}.`;
      a.sub = `${x} → ${y}`;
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
    if (AS.coarse()) r = Math.max(r, 2.2 / this.app.ws.view.k); // 22 px for a finger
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
    const L = this.app.learn,
      M = L.mode,
      done = M === 'works' || M === 'end',
      say = !a && this.sayStep();
    b.hidden = !a && !done && !say;
    b.classList.toggle('yes', done);
    this.app.ws.root.classList.toggle('coached', !b.hidden);
    if (b.hidden) {
      this.barKey = '';
      return;
    }
    const key = done ? M + L.passed.length + L.lesson.id : a ? a.key + a.text + n + this.list.length : say;
    if (key === this.barKey) return;
    this.barKey = key;
    if (done || say) {
      const nx = L.after(L.lesson),
        big = !!L.lesson.hours;
      b.replaceChildren(
        this.count(),
        done ? AS.icon('check') : '',
        E(
          'div',
          { class: 'ct' },
          E('strong', {}, M === 'end' ? (big ? 'Project complete.' : 'Lesson complete.') : done ? 'It works.' : say)
        ),
        M === 'works' && L.worked.because ? E('p', { class: 'because' }, L.worked.because) : '',
        M === 'end'
          ? AS.btn({
              text: !nx ? 'Challenges' : big ? 'Next project' : 'Next lesson',
              class: 'primary',
              on: () => L.openNext()
            })
          : done
            ? AS.btn({ text: this.nextName(), class: 'primary', on: () => L.next() })
            : this.openStep(),
        // On a phone, the tab Code shows the lines to type. The card of the step is in a different tab.
        say ? E('pre', { class: 'lines' }, this.step.text.filter(AS.isCode).join('\n')) : ''
      );
      if (was && this.app.ws.auto) this.app.ws.fitAll();
      return;
    }
    const fix =
        a.type === 'remove'
          ? AS.btn({ text: 'Remove it', on: () => this.doRemove(a) })
          : a.type === 'part' || a.type === 'wire'
            ? AS.btn({ text: 'Show me', title: 'Shows the movement', on: () => this.demo() })
            : null,
      all = n + this.list.length;
    b.replaceChildren(
      this.count(),
      E('div', { class: 'ct' }, E('strong', {}, a.text), a.sub ? E('span', {}, a.sub) : null),
      all > 8
        ? E('span', { class: 'cn' }, `${n + 1} of ${all}`)
        : all > 1
          ? E(
              'span',
              { class: 'dots', role: 'img', 'aria-label': `Action ${n + 1} of ${all}` },
              Array.from({ length: all }, (_, i) => E('i', { class: i < n ? 'ok' : i === n ? 'on' : '' }))
            )
          : '',
      fix || '',
      this.openStep(),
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
  // The number of the step, for example 3/6. Only the small screen shows it.
  count() {
    const L = this.app.learn,
      S = L.lesson.steps,
      s = L.worked || L.step,
      n = s ? S.findIndex(q => q.id === s.id) + 1 : 0;
    return AS.el('span', { class: 'cs' }, n ? `${n}/${S.length}` : '');
  }
  // Opens the full step. It shows on a small screen and in the layouts with no step panel.
  openStep() {
    return AS.btn({
      text: 'Step',
      title: 'Read the full step',
      class: 'tostep',
      on: () => {
        this.app.toggleLessons(true);
        this.app.setTab('learn');
      }
    });
  }
  // The text of the bar if the guide has no mark on the bench. The step panel shows the same text on a large screen.
  // The name of the button after a step that works.
  nextName() {
    const L = this.app.learn;
    if (L.finished && L.passed.length < 2) return 'Finish';
    return L.lesson?.hours ? 'Next stage' : 'Next step';
  }
  sayStep() {
    const s = this.step;
    if (!s || (!AS.small() && this.app.layout.k === 'learn')) return '';
    return AS.touch(s.text[0]);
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
      ...this.list.map((a, i) => E('li', { class: i ? 'later' : 'now' }, this.card(a, 'tcard')))
    );
  }
  // The content of the tab "This step" in the parts list.
  tray(list) {
    const E = AS.el,
      s = this.step,
      say = (icon, t, ...x) => list.append(E('div', { class: 'say' }, AS.icon(icon), E('p', {}, t), ...x)),
      P = this.list.filter(a => a.type === 'part'),
      W = this.list.filter(a => a.type === 'wire');
    if (s && !this.on) {
      say(
        'bulb',
        s.quiet
          ? 'Build this stage yourself. The marks can show you the places.'
          : s.id === 'challenge'
            ? 'This is a challenge. Select the parts yourself.'
            : 'The help marks are off.',
        AS.btn({ text: 'Show me where', on: () => this.help() })
      );
      return;
    }
    for (const a of P) list.append(E('div', { role: 'listitem' }, this.card(a, 'item want1')));
    for (const a of W) list.append(E('div', { role: 'listitem' }, this.card(a, 'item wire1')));
    if (P.length || W.length) return;
    const a = this.list[0];
    say(
      a ? 'info' : 'check',
      !s
        ? {
            start: 'The parts show here after you click Start.',
            works: AS.touch(
              `This ${this.app.learn.lesson?.hours ? 'stage' : 'step'} is complete. Click ${this.nextName()}.`
            ),
            end: 'Everything is complete.'
          }[this.app.learn.mode] || 'No parts for this step.'
        : a && a.type === 'remove'
          ? AS.touch('Remove the marked item. Click it, then press Delete.')
          : a
            ? a.text
            : this.app.stale
              ? AS.touch('The sketch is different now. Click Run again.')
              : this.app.sim.state !== 'idle'
                ? s.do
                  ? 'Use the marked part on the bench.'
                  : 'The sketch runs now. Look at the bench.'
                : !s.run
                  ? 'No parts for this step.'
                  : this.ready()
                    ? AS.touch('The circuit is ready. Click Run.')
                    : 'The circuit is ready. Now change the sketch.'
    );
  }
  help() {
    this.app.ws.select(null);
    this.off.delete(this.id);
    if (AS.quiet(this.step)) this.show.add(this.id);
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
  // Only one thing has the yellow ring at each moment.
  nudge() {
    const A = this.app,
      idle = A.sim.state === 'idle',
      t = this.target(),
      ring = this.on && A.stale ? A.bRun : t && t.el;
    document.querySelectorAll('.nudge').forEach(e => e !== ring && e.classList.remove('nudge'));
    if (ring) ring.classList.add('nudge');
    const code = t && t.code ? t.code : [];
    A.editor.setSpots(code);
    // Shows the place in the code one time, when it is new.
    const key = this.id + code.map(c => c.text).join();
    if (code.length && key !== this.seenSpot) A.editor.reveal(code[0].line);
    this.seenSpot = key;
    A.$('code').classList.toggle('here', !!(t && t.edit) && idle);
    this.operate(t);
  }
  // The place of the next action: a button, a tab, a text in the code, or a place on the bench.
  target() {
    const A = this.app,
      L = A.learn,
      state = A.sim.state === 'idle' ? 'idle' : 'running',
      s = this.step || L.worked;
    if (!s || (this.step && !this.on)) return null;
    const works = !this.step;
    if (this.list[0] && !works) return this.list[0].type === 'undo' ? { el: A.bUndo } : null;
    const at = s.at ? [].concat(s.at) : [];
    for (const t of at) {
      if (t.when && t.when !== state) continue;
      if (t.ui === 'run') {
        if (!works && state === 'idle' && A.codeOk) return { el: A.bRun };
      } else if (t.ui === 'undo') continue;
      else if (t.ui && t.ui.startsWith('tab:')) {
        const k = t.ui.slice(4);
        if (A.dock.cur !== k && state === 'running') return { el: A.dock.tabs[k] };
      } else if (t.ui) {
        const el = { save: A.bSave, open: A.bOpen, lookup: A.bLook }[t.ui];
        if (el && !works) return { el };
      } else if (t.code) {
        if (works || (t.until && new RegExp(t.until).test(A.editor.code))) continue;
        const code = A.editor.find(t.code, t.mark, t.all);
        if (code.length) return { code };
      } else if (state === 'running' && (at.at(-1) === t || A.sim.ms < 2500)) return { place: t };
    }
    if (works || state !== 'idle') return null;
    if (this.ready()) return { el: A.bRun };
    return s.run && !at.length && A.codeOk ? { edit: true } : null;
  }
  // While the sketch runs: marks the button to press or the knob to turn.
  operate(t) {
    const A = this.app,
      ws = A.ws,
      L = [];
    ws.root.querySelectorAll('.ctl.nudge').forEach(e => e.classList.remove('nudge'));
    ws.L.oper.textContent = '';
    if (t && t.place) this.look(t.place);
    if (!this.on || A.sim.state !== 'running' || !this.step.do || !this.ran) return;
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
  // A ring with the text "Look here" on a part, a pin or an area of the Uno.
  look(t) {
    const A = this.app,
      P = A.project,
      u = P.parts.find(p => p.kind === 'uno');
    let x,
      y,
      r = 17;
    if (t.part) {
      // The part of the learner can have a different id than the part of the answer.
      const k = (this.plan || A.project).parts.find(q => q.id === t.part),
        p = P.parts.find(q => q.id === t.part) || (k && P.parts.find(q => q.kind === k.kind));
      if (!p) return;
      const f = A.ws.bounds([p]);
      x = f.x + f.w / 2;
      y = f.y + f.h / 2;
      r = Math.min(34, Math.max(f.w, f.h) * 5 + 6);
    } else if (t.pin) ({ x, y } = AS.geom.pinPos(u, t.pin));
    else if (t.area === 'L') {
      x = u.x + 8.6; // the small light with the letter L
      y = u.y + 4.75;
    } else return;
    const g = AS.svg('g', { class: 'oper', transform: `translate(${x * 10} ${y * 10})` });
    g.innerHTML = `<circle class="w" r="${r}"/><circle class="r" r="${r}"/><g class="pill" transform="translate(0 ${-r - 11})"><rect x="-32" y="-7" width="64" height="14" rx="7"/><text y="3.2" text-anchor="middle">Look here</text></g>`;
    A.ws.L.oper.append(g);
  }
  // The app calls this some times each second. A mark can end after some time.
  beat() {
    const t = this.target(),
      k = t ? (t.el && t.el.id) + JSON.stringify(t.place || '') + (t.code ? t.code.length : '') : '';
    if (k !== this.spotKey) {
      this.spotKey = k;
      this.nudge();
    }
  }
  operated(id) {
    if (!this.used || this.used.has(id)) return;
    this.used.add(id);
    this.nudge();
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
// The name of a leg for the list: "leg of the 220 Ω resistor" is "the 220 Ω resistor".
AS.legName = leg => {
  const m = /^(.*), ([^,]+)$/.exec(leg);
  if (m) return (/^[A-Z][a-z]/.test(m[1]) ? 'the ' + m[1][0].toLowerCase() + m[1].slice(1) : m[1]) + ' of the ' + m[2];
  return leg.replace(/^leg of /i, '').replace(/^(?!the )/i, 'the ');
};
