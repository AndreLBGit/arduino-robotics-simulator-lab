// The robot area, the sound of the buzzer and the page "Build it for real".
import AS from '../as.js';

// ---------- Robot area ----------
AS.Arena = class {
  constructor(app, root) {
    this.app = app;
    const E = AS.el;
    this.svg = AS.svg('svg', { viewBox: '-2 -2 204 154', role: 'img', 'aria-label': 'Area of the robot from above' });
    this.info = E('span', {});
    this.box = E(
      'section',
      { class: 'arena', hidden: true, 'aria-label': 'Robot area' },
      E(
        'header',
        {},
        E('strong', {}, 'Robot area'),
        this.info,
        AS.btn({ icon: 'reset', label: 'Put the robot at the start', on: () => this.reset() }),
        (this.bb = AS.btn({ icon: 'fit', label: 'Change the size', on: () => this.track(!this.big) }))
      ),
      this.svg
    );
    // A robot project has two views: the track fills the bench, or the circuit shows and the track is small.
    this.tabs = E(
      'div',
      { class: 'seg viewtabs', role: 'group', 'aria-label': 'View', hidden: true },
      ['Track', 'Circuit'].map((t, i) => E('button', { type: 'button', onclick: () => this.track(!i) }, t))
    );
    root.append(this.box, this.tabs);
  }
  track(on) {
    this.big = on;
    this.box.classList.toggle('big', on);
    this.app.$('work').classList.toggle('track', on && !!this.robot());
    [...this.tabs.children].forEach((b, i) => b.setAttribute('aria-pressed', String(on === !i)));
    if (!on && this.app.ws.auto) this.app.ws.fitAll();
  }
  robot() {
    return this.app.project.parts.find(p => p.kind === 'robot');
  }
  reset() {
    const p = this.robot(),
      P = p && this.app.sim.part(p.id);
    if (P) {
      P.def.reset(P);
    }
    this.idle = null;
    this.frame();
  }
  sync() {
    const p = this.robot();
    this.box.hidden = this.tabs.hidden = !p;
    this.app.$('work').classList.toggle('track', !!p && !!this.big);
    if (p && this.map !== p.props.map) this.draw(p.props.map);
    this.idle = null;
    if (p) this.frame();
  }
  draw(map) {
    this.map = map;
    this.svg.innerHTML =
      AS.world.svg(map) +
      '<path class="trail" data-k="t"/><path class="cone" data-k="c"/><g data-k="r">' +
      AS.world.car +
      '</g>';
    this._c = -1;
    this.q = k => this.svg.querySelector(`[data-k="${k}"]`);
  }
  frame() {
    const p = this.robot();
    if (!p) return;
    if (this.map !== p.props.map) this.draw(p.props.map);
    const P = this.app.sim.part(p.id),
      live = P && this.app.sim.state !== 'idle',
      s =
        P && (live || this.idle === undefined)
          ? P.st
          : this.idle ||
            (this.idle = P && P.st.map === p.props.map && P.st.path ? P.st : AS.parts.get('robot').init(p.props));
    this.q('r').setAttribute('transform', `translate(${s.x * 100} ${s.y * 100}) rotate(${(s.a * 180) / Math.PI})`);
    this.q('r').classList.toggle('hit', !!s.hit);
    let d = '';
    for (let i = 0; i < s.trail.length; i += 2)
      d += (i ? 'L' : 'M') + (s.trail[i] * 100).toFixed(1) + ' ' + (s.trail[i + 1] * 100).toFixed(1);
    this.q('t').setAttribute('d', d);
    if (this._c !== s.clean.length) {
      const c = AS.world.CELL * 100;
      this._c = s.clean.length;
      this.q('clean').setAttribute(
        'd',
        s.clean.map(([x, y]) => `M${x * 100 - c / 2} ${y * 100 - c / 2}h${c}v${c}h-${c}z`).join('')
      );
    }
    ['LEFT', 'MID', 'RIGHT'].forEach((n, i) => this.q('l' + i).setAttribute('class', s[n] ? 'son' : 'soff'));
    const D = P && live ? Math.min(400, P.def.dist(P)) : 0;
    let c = '';
    if (live && s.pings) {
      const x = s.x * 100 + Math.cos(s.a) * 9,
        y = s.y * 100 + Math.sin(s.a) * 9;
      c = `M${x} ${y}L${x + Math.cos(s.a - 0.26) * D} ${y + Math.sin(s.a - 0.26) * D}A${D} ${D} 0 0 1 ${x + Math.cos(s.a + 0.26) * D} ${y + Math.sin(s.a + 0.26) * D}z`;
    }
    this.q('c').setAttribute('d', c);
    const m = AS.world.MAPS[p.props.map];
    const t = `${s.path.toFixed(1)} m${s.pings && live ? `, ${Math.round(D)} cm free` : ''}${m.line && s.lap ? `, lap ${s.lap}` : ''}${s.bumps ? `, contact ${s.bumps}` : ''}`;
    if (this._t !== t) this.info.textContent = this._t = t;
  }
};

// ---------- Sound ----------
const BEEP = { id: '#meter', hz: 2300 }; // the multimeter
AS.Audio = class {
  constructor(app) {
    this.app = app;
    this.on = AS.store.get('sound') !== false;
    this.v = new Map();
  }
  close() {
    if (this.c) this.c.close();
    this.c = null;
    this.v.clear();
  }
  wake() {
    const A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    if (!this.c) {
      try {
        this.c = new A();
        this.out = this.c.createGain();
        this.out.gain.value = 0.05;
        const f = this.c.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.value = 5200;
        this.out.connect(f);
        f.connect(this.c.destination);
      } catch (e) {
        this.c = null;
        return;
      }
    }
    if (this.c.state === 'suspended') this.c.resume();
  }
  toggle() {
    this.on = !this.on;
    AS.store.set('sound', this.on);
    if (this.on) this.wake();
    this.frame();
    return this.on;
  }
  frame() {
    if (!this.c) return;
    const S = this.app.sim,
      hear = this.on && !document.hidden,
      run = S.state === 'running' && hear,
      t = this.c.currentTime,
      meter = this.app.ws.meter,
      live = new Map();
    for (const p of this.app.project.parts)
      if (p.kind === 'buzzer') {
        const P = S.part(p.id);
        live.set(p.id, run && P ? P.st.f : 0);
      }
    if (meter.open) live.set(BEEP.id, hear && meter.beeps ? BEEP.hz : 0);
    for (const [id, f] of live) {
      let v = this.v.get(id);
      if (!v) {
        const o = this.c.createOscillator(),
          g = this.c.createGain();
        o.type = 'square';
        g.gain.value = 0;
        o.connect(g);
        g.connect(this.out);
        o.start();
        this.v.set(id, (v = { o, g, f: 0 }));
      }
      if (Math.abs(f - v.f) > 0.5) {
        v.f = f;
        if (f) v.o.frequency.setValueAtTime(AS.util.clamp(f, 30, 16000), t);
        v.g.gain.setTargetAtTime(f ? 1 : 0, t, 0.004);
      }
    }
    for (const [id, v] of this.v)
      if (!live.has(id)) {
        v.o.stop();
        this.v.delete(id);
      }
  }
};

// ---------- Build it for real ----------
AS.showReal = function (app) {
  const E = AS.el,
    P = app.project,
    g = AS.buildGuide(P, app.sim),
    key = 'real.' + (app.lessonId || 'free'),
    ticks = new Set(AS.store.get(key) || []),
    sect = (t, ...k) => E('section', {}, E('h2', {}, t), ...k),
    bad = g.checks.filter(c => !c.ok);
  const tick = (id, ...k) =>
    E(
      'li',
      {},
      E(
        'label',
        {},
        E('input', {
          type: 'checkbox',
          checked: ticks.has(id),
          onchange: e => {
            ticks[e.target.checked ? 'add' : 'delete'](id);
            AS.store.set(key, [...ticks]);
          }
        }),
        E('span', {}, ...k)
      )
    );
  const file = (P.name || 'sketch').replace(/[^\w]+/g, '_').replace(/^_+|_+$/g, '') || 'sketch',
    down = AS.download;
  const d = E(
    'dialog',
    { class: 'real', 'aria-labelledby': 'real-t' },
    E(
      'header',
      {},
      E('h1', { id: 'real-t' }, 'Build it for real'),
      AS.btn({ icon: 'print', text: 'Print', on: () => window.print() }),
      AS.btn({ icon: 'close', label: 'Close', on: () => d.close() })
    ),
    E(
      'div',
      { class: 'realbody' },
      sect(
        '1. Check the project',
        E(
          'ul',
          { class: 'checks' },
          g.checks.map(c =>
            E(
              'li',
              { class: c.ok ? 'ok' : 'no' },
              AS.icon(c.ok ? 'check' : 'warn'),
              E('span', {}, E('strong', {}, c.text), c.fix ? E('span', {}, c.fix) : null)
            )
          )
        ),
        E(
          'p',
          { class: bad.length ? 'why' : 'dim' },
          bad.length
            ? 'Correct these points before you build the circuit.'
            : g.ran
              ? 'The project is ready.'
              : 'Run the project in the simulator first. The simulator then also checks the currents.'
        ),
        app.cpp.status === 'ok'
          ? E('p', { class: 'dim' }, `A real C++ compiler accepts this sketch (${app.cpp.compiler}).`)
          : app.cpp.status === 'errors'
            ? E('p', { class: 'why' }, 'A real C++ compiler does not accept this sketch. Open the Problems tab.')
            : null
      ),
      sect(
        '2. Get the parts',
        E(
          'ul',
          { class: 'ticks' },
          g.parts.map(p => tick('p' + p.text, E('b', {}, p.n + ' x '), p.text))
        )
      ),
      sect(
        '3. Build the circuit',
        E('p', {}, 'Disconnect the USB cable first. Then do each line and set a mark.'),
        E(
          'ul',
          { class: 'ticks' },
          g.rows.map(r =>
            tick(
              r.kind + r.part,
              r.color ? E('i', { class: 'sw', style: 'background:' + r.color }) : null,
              E('b', {}, r.what + ': '),
              r.how
            )
          )
        ),
        g.rows.length ? null : E('p', { class: 'dim' }, 'This project needs only the Uno.')
      ),
      sect(
        '4. Check before you connect USB',
        E('ul', { class: 'ticks' }, [
          tick('c1', 'No wire connects 5V directly to GND.'),
          tick('c2', 'Each LED has its long leg on the correct side.'),
          tick('c3', 'No bare legs touch each other.'),
          tick('c4', 'All GND points connect to each other.')
        ])
      ),
      sect(
        '5. Upload the sketch',
        E(
          'ol',
          {},
          E('li', {}, 'Install the Arduino IDE from arduino.cc.'),
          g.libs.filter(l => !l.builtin).map(l => E('li', {}, `Open Tools, Manage Libraries. Install: ${l.name}.`)),
          E('li', {}, 'Save the sketch file, then open it in the Arduino IDE. The IDE makes a folder for it.'),
          E('li', {}, 'Connect the Uno with the USB cable.'),
          E('li', {}, 'Open Tools, Board. Select Arduino Uno.'),
          E('li', {}, 'Open Tools, Port. Select the port with the name Arduino Uno.'),
          E('li', {}, 'Click the arrow button to upload.'),
          g.baud ? E('li', {}, `Open the Serial Monitor. Set the speed to ${g.baud} baud.`) : null
        ),
        AS.btn({
          icon: 'save',
          text: `Save ${file}.ino`,
          class: 'primary',
          on: () => down(file + '.ino', P.code, 'text/plain')
        })
      ),
      sect(
        '6. Good to know',
        E(
          'ul',
          { class: 'plain' },
          g.notes.map(n => E('li', {}, n)),
          E('li', {}, 'Something is hot or smells? Remove the USB cable immediately.'),
          E('li', {}, 'It does not work? Compare each wire with this list. Then print values with Serial.')
        )
      )
    )
  );
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => {
    if (e.target === d) d.close();
  });
  d.showModal();
};
