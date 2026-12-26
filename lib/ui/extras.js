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
        (this.bb = AS.btn({
          icon: 'fit',
          label: 'Change the size',
          on: () => {
            this.box.classList.toggle('big');
          }
        }))
      ),
      this.svg
    );
    root.append(this.box);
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
    this.box.hidden = !p;
    if (p && this.map !== p.props.map) this.draw(p.props.map);
    this.idle = null;
    if (p) this.frame();
  }
  draw(map) {
    this.map = map;
    const m = AS.world.MAPS[map],
      l = m.line;
    let h =
      '<rect x="-2" y="-2" width="204" height="154" rx="3" class="wall"/><rect width="200" height="150" class="floor"/><path class="gridl" d="' +
      [25, 50, 75, 100, 125, 150, 175].map(x => `M${x} 0v150`).join('') +
      [25, 50, 75, 100, 125].map(y => `M0 ${y}h200`).join('') +
      '"/>';
    if (l) {
      const a = (l.cx - l.hw) * 100,
        b = (l.cx + l.hw) * 100,
        y0 = (l.cy - l.r) * 100,
        y1 = (l.cy + l.r) * 100,
        r = l.r * 100;
      h += `<path class="track" d="M${a} ${y0}H${b}A${r} ${r} 0 0 1 ${b} ${y1}H${a}A${r} ${r} 0 0 1 ${a} ${y0}z"/>`;
    }
    for (const b of m.boxes)
      h += `<rect class="box" x="${b.x * 100}" y="${b.y * 100}" width="${b.w * 100}" height="${b.h * 100}" rx="1.5"/>`;
    h +=
      '<path class="trail" data-k="t"/><path class="cone" data-k="c"/><g data-k="r"><rect x="-6" y="-8.6" width="9" height="3.6" rx="1" class="wheel"/><rect x="-6" y="5" width="9" height="3.6" rx="1" class="wheel"/><rect x="-8.5" y="-5" width="16.5" height="10" rx="3" class="car"/><rect x="-5" y="-3" width="7" height="6" rx=".6" fill="#0b7a83"/><rect x="5.6" y="-4" width="2.6" height="8" rx=".8" fill="#1f5fa8"/><circle data-k="l0" cx="7.6" cy="-1.6" r=".8"/><circle data-k="l1" cx="7.6" cy="0" r=".8"/><circle data-k="l2" cx="7.6" cy="1.6" r=".8"/></g>';
    this.svg.innerHTML = h;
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
      run = S.state === 'running' && this.on && !document.hidden,
      t = this.c.currentTime,
      live = new Set();
    for (const p of this.app.project.parts)
      if (p.kind === 'buzzer') {
        live.add(p.id);
        let v = this.v.get(p.id);
        if (!v) {
          const o = this.c.createOscillator(),
            g = this.c.createGain();
          o.type = 'square';
          g.gain.value = 0;
          o.connect(g);
          g.connect(this.out);
          o.start();
          this.v.set(p.id, (v = { o, g, f: 0 }));
        }
        const P = S.part(p.id),
          f = run && P ? P.st.f : 0;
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
    down = (name, text, type) => {
      const u = URL.createObjectURL(new Blob([text], { type })),
        a = E('a', { href: u, download: name });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(u), 5000);
    };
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
  AS.download = down;
  document.body.append(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => {
    if (e.target === d) d.close();
  });
  d.showModal();
};
