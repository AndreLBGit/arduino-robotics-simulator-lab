// The panels below the code: Serial, Plotter, Scope, Problems and Variables.
import AS from '../as.js';

// A canvas that follows its size on the page. draw(c, w, h) uses CSS pixels.
AS.Chart = class {
  constructor(host, draw) {
    this.cv = AS.el('canvas', { class: 'chart' });
    host.append(this.cv);
    this.draw = draw;
    this.mx = null;
    this.cv.addEventListener('pointermove', e => {
      this.mx = e.offsetX;
      this.paint();
    });
    this.cv.addEventListener('pointerleave', () => {
      this.mx = null;
      this.paint();
    });
    new ResizeObserver(() => this.paint()).observe(this.cv);
  }
  paint() {
    const w = this.cv.clientWidth,
      h = this.cv.clientHeight,
      r = window.devicePixelRatio || 1;
    if (!w || !h) return;
    if (this.cv.width !== Math.round(w * r) || this.cv.height !== Math.round(h * r)) {
      this.cv.width = Math.round(w * r);
      this.cv.height = Math.round(h * r);
    }
    const c = this.cv.getContext('2d');
    c.setTransform(r, 0, 0, r, 0, 0);
    c.clearRect(0, 0, w, h);
    this.draw(c, w, h);
  }
};
AS.css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
AS.niceStep = function (span, n) {
  const s = span / n,
    p = Math.pow(10, Math.floor(Math.log10(s))),
    m = s / p;
  return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p;
};

AS.Dock = class {
  constructor(app, root) {
    this.app = app;
    const E = AS.el;
    this.tabs = {};
    this.panes = {};
    this.bar = E('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Tools' });
    this.body = E('div', { class: 'panes' });
    root.append(this.bar, this.body);
    // The number is the lesson that shows the tab for the first time.
    for (const [k, t, from] of [
      ['look', 'Look it up', 1],
      ['serial', 'Serial', 4],
      ['prob', 'Problems', 5],
      ['plot', 'Plotter', 6],
      ['scope', 'Scope', 7],
      ['vars', 'Variables', 17]
    ]) {
      const b = E(
          'button',
          {
            type: 'button',
            role: 'tab',
            id: 'tab-' + k,
            'aria-controls': 'pane-' + k,
            'data-from': from,
            onclick: () => this.click(k)
          },
          t
        ),
        p = E('div', {
          class: 'pane pane-' + k,
          role: 'tabpanel',
          id: 'pane-' + k,
          'aria-labelledby': 'tab-' + k,
          hidden: true
        });
      this.tabs[k] = b;
      this.panes[k] = p;
      this.bar.append(b);
      this.body.append(p);
    }
    this.bar.addEventListener('keydown', e => {
      const K = Object.keys(this.tabs).filter(k => !this.tabs[k].classList.contains('late')),
        i = K.indexOf(this.cur),
        d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (d) {
        const n = K[(i + d + K.length) % K.length];
        this.show(n);
        this.tabs[n].focus();
      }
    });
    this.count = E('span', { class: 'count', hidden: true });
    this.tabs.prob.append(this.count);
    this.serial();
    this.plotter();
    this.scope();
    this.variables();
    this.show('serial');
  }
  // A click on the open tab closes the panel. The code gets the space.
  click(k) {
    if (this.closed || this.cur !== k) this.show(k, true);
    else this.close(true);
    this.set = true;
  }
  close(on) {
    this.closed = on;
    this.app.$('code').classList.toggle('dockclosed', on);
    this.tabs[this.cur].setAttribute('aria-expanded', String(!on));
  }
  // The first lessons have only the tab "Look it up", and the panel is closed.
  staged(n) {
    const small = AS.small();
    if (this.stageN !== n + '' + small + this.app.cur.id) {
      this.stageN = n + '' + small + this.app.cur.id;
      this.show(n < 4 ? 'look' : this.cur === 'look' ? 'serial' : this.cur);
      this.close(n < 4 || small);
    }
    this.sendRow();
  }
  // The field for text to the board shows only if the sketch reads text.
  sendRow() {
    const on = this.app.level === 99 || /Serial\s*\.\s*(available|read|parse|find|peek)/.test(this.app.editor.code);
    this.form.classList.toggle('reads', on);
  }
  show(k, open) {
    this.cur = k;
    this.app.need?.(this.tabs[k]);
    if (open || k === 'prob' || k === 'vars') this.close(false);
    for (const n in this.tabs) {
      const on = n === k;
      this.tabs[n].setAttribute('aria-selected', on);
      this.tabs[n].tabIndex = on ? 0 : -1;
      this.panes[n].hidden = !on;
    }
    if (k === 'plot') this.pc.paint();
    if (k === 'scope') this.sc.paint();
    if (k === 'vars') this.vars(true);
  }

  // ---------- Serial ----------
  serial() {
    const E = AS.el,
      p = this.panes.serial;
    this.out = E('pre', { class: 'out', tabindex: '0', 'aria-label': 'Text from the board' });
    this.buf = '';
    this.rtext = '';
    this.stick = true;
    this.out.addEventListener('scroll', () => {
      this.stick = this.out.scrollTop + this.out.clientHeight > this.out.scrollHeight - 24;
    });
    this.inp = E('input', {
      type: 'text',
      placeholder: 'Text to send to the board',
      'aria-label': 'Text to send to the board',
      autocomplete: 'off'
    });
    this.nl = E(
      'select',
      { 'aria-label': 'Line end' },
      [
        ['\n', 'New line'],
        ['', 'No line end'],
        ['\r', 'Carriage return'],
        ['\r\n', 'Both']
      ].map(([v, t]) => E('option', { value: v }, t))
    );
    this.baud = E(
      'select',
      {
        'aria-label': 'Speed',
        onchange: () => {
          this.app.sim.monitorBaud = +this.baud.value;
          this.app.sim.checkBaud();
        }
      },
      [9600, 19200, 38400, 57600, 115200].map(b => E('option', { value: String(b) }, b + ' baud'))
    );
    const set = AS.btn({
      icon: 'more',
      label: 'Settings: line end and speed',
      class: 'quiet',
      on: () => set.setAttribute('aria-pressed', String(this.form.classList.toggle('set')))
    });
    // The text of a real Uno. The row with the source shows only while a board is connected.
    this.src = 'sim';
    this.real = E('pre', { class: 'out', tabindex: '0', 'aria-label': 'Text from the real Uno', hidden: true });
    this.same = E('p', { class: 'same', role: 'status' });
    this.srcs = [
      ['sim', 'Simulator'],
      ['uno', 'My Uno'],
      ['both', 'Both']
    ].map(([k, t]) => E('button', { type: 'button', 'data-k': k, onclick: () => this.source(k) }, t));
    this.srcbar = E(
      'div',
      { class: 'srcbar', hidden: true },
      E('div', { class: 'seg', role: 'group', 'aria-label': 'Source of the text' }, this.srcs),
      this.same
    );
    p.append(
      this.srcbar,
      E('div', { class: 'outs' }, this.out, this.real),
      (this.form = E(
        'form',
        {
          class: 'send',
          onsubmit: e => {
            e.preventDefault();
            const text = this.inp.value + this.nl.value;
            if (this.src !== 'sim') this.app.uno.write(text);
            if (this.src !== 'uno') {
              if (this.app.sim.state === 'idle') {
                AS.toast('Click Run first.');
                return;
              }
              this.app.sim.serialSend(text);
            }
            this.inp.value = '';
          }
        },
        this.inp,
        E('button', { class: 'btn', type: 'submit' }, 'Send'),
        this.nl,
        this.baud,
        set,
        AS.btn({
          icon: 'trash',
          label: 'Clear the text',
          class: 'quiet',
          on: () => {
            this.out.textContent = '';
            this.buf = '';
            this.lines = 0;
            this.rtext = '';
            this.real.textContent = '';
          }
        })
      ))
    );
    this.empty();
  }
  empty() {
    this.out.textContent = '';
    this.out.classList.add('none');
    this.hint();
  }
  hint() {
    if (this.out.classList.contains('none'))
      this.out.textContent =
        this.app.sim.state === 'idle' ? 'Text from your board shows here. Click Run.' : 'The sketch sent no text yet.';
  }
  noPlot() {
    this.psets = [];
    this.names = [];
    this.pline = '';
    this.pn = 0;
  }
  onSerial(chunk, reset) {
    if (reset) {
      this.empty();
      this.buf = '';
      if (this.src !== 'uno') this.noPlot();
      return;
    }
    this.buf += chunk;
    if (this.src !== 'uno') this.plotIn(chunk);
  }
  // A real Uno is connected (on) or not. Its text starts from the beginning.
  board(on, name) {
    this.srcbar.hidden = !on;
    this.form.classList.toggle('linked', on);
    if (!on) return this.source('sim');
    this.srcs[1].textContent = name;
    this.rtext = '';
    this.real.textContent = '';
    this.app.need(this.tabs.serial);
    this.source(this.src === 'both' ? 'both' : 'uno');
    this.show('serial', true);
  }
  source(k) {
    if (k !== this.src) this.noPlot();
    this.src = k;
    this.out.hidden = k === 'uno';
    this.real.hidden = k === 'sim';
    this.panes.serial.classList.toggle('both', k === 'both');
    this.srcs.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === k)));
    this.compare();
    if (k !== 'sim') this.show('serial', true);
  }
  onBoard(text) {
    this.rtext = (this.rtext + text).slice(-60000);
    this.real.append(text.replace(/\r/g, ''));
    if (this.real.childNodes.length > 600) this.real.textContent = this.rtext.replace(/\r/g, '').slice(-30000);
    this.real.scrollTop = this.real.scrollHeight;
    if (this.src === 'uno') {
      this.plotIn(text);
      this.pdirty = true;
    }
    this.compare();
  }
  // One sentence about the first line that is different in the simulator and on the board.
  compare() {
    const L = t => t.split(/\r?\n/).slice(0, -1),
      wild = (this.rtext.match(/\ufffd/g) || []).length > 8;
    let t = '';
    if (wild) t = 'The text is not readable. Use the same speed as in Serial.begin().';
    else if (this.src === 'both') {
      const a = L(this.app.sim.serial),
        b = L(this.rtext),
        n = Math.min(a.length, b.length),
        i = a.slice(0, n).findIndex((s, k) => s !== b[k]);
      t = !a.length
        ? 'Click Run to see the text of the simulator.'
        : !n
          ? ''
          : i < 0
            ? `The first ${n} lines are the same.`
            : `Line ${i + 1} is different: "${a[i].slice(0, 24)}" and "${b[i].slice(0, 24)}".`;
    }
    if (this.same.textContent !== t) this.same.textContent = t;
  }
  flush() {
    if (!this.buf) return;
    this.app.need(this.tabs.serial);
    const garble =
      this.app.sim.R && this.app.sim.R.serial.baud && this.app.sim.R.serial.baud !== this.app.sim.monitorBaud;
    let s = this.buf.replace(/\r/g, '');
    this.buf = '';
    s = garble
      ? Array.from(s, c =>
          c === '\n' ? '' : String.fromCharCode(0x2591 + ((c.charCodeAt(0) * 7) % 3)) + (c.charCodeAt(0) % 5 ? '' : '?')
        ).join('')
      : AS.util.fromBytes(s);
    if (this.out.classList.contains('none')) {
      this.out.classList.remove('none');
      this.out.textContent = '';
    }
    this.out.append(s);
    if (this.out.childNodes.length > 400 || this.out.textContent.length > 60000) {
      const t = this.out.textContent.slice(-40000);
      this.out.textContent = t.slice(t.indexOf('\n') + 1);
    }
    if (this.stick) this.out.scrollTop = this.out.scrollHeight;
    if (this.src === 'both') this.compare();
  }

  // ---------- Plotter: each printed number is one point ----------
  plotter() {
    const E = AS.el,
      p = this.panes.plot;
    this.psets = [];
    this.names = [];
    this.pline = '';
    this.pn = 0;
    this.leg = E('div', { class: 'legend' });
    this.pe = E(
      'p',
      { class: 'emptymsg' },
      'Print a number with Serial.println(). The plotter draws it as a line. For more lines, print names: light:512,limit:700'
    );
    p.append(this.leg, this.pe);
    this.pc = new AS.Chart(p, (c, w, h) => this.drawPlot(c, w, h));
  }
  plotIn(s) {
    this.pline += s;
    let i;
    while ((i = this.pline.indexOf('\n')) >= 0) {
      const l = this.pline.slice(0, i).trim();
      this.pline = this.pline.slice(i + 1);
      const v = [],
        names = [];
      for (const q of l.split(/[,\t; ]+/)) {
        const m = /^(?:([A-Za-z_]\w*)[:=])?(-?\d+(?:\.\d+)?)$/.exec(q);
        if (m) {
          names.push(m[1] || '');
          v.push(+m[2]);
        }
      }
      if (!v.length) {
        const m = /-?\d+(\.\d+)?/.exec(l);
        if (m) {
          v.push(+m[0]);
          names.push('');
        }
      }
      if (!v.length) continue;
      v.length = Math.min(v.length, 5);
      names.forEach((n, k) => {
        if (k < 5) this.names[k] = n || this.names[k] || '';
      });
      this.psets.push(v);
      this.pn++;
      if (this.psets.length > 500) this.psets.shift();
      this.pdirty = true;
    }
  }
  drawPlot(c, w, h) {
    const D = this.psets,
      n = D.length;
    this.pe.hidden = n > 1;
    this.pc.cv.style.visibility = n > 1 ? '' : 'hidden';
    const ns = n ? Math.max(...D.slice(-50).map(v => v.length)) : 0;
    const at =
        this.pc.mx !== null && n > 1
          ? AS.util.clamp(Math.round(((this.pc.mx - 46) / (w - 58)) * (n - 1)), 0, n - 1)
          : n - 1,
      key = Array.from(
        { length: ns },
        (_, k) =>
          (this.names[k] || (ns > 1 ? 'value ' + (k + 1) : 'value')) +
          ':' +
          (D[at] && D[at][k] !== undefined ? D[at][k] : '-')
      ).join('|');
    if (key !== this._lk) {
      this._lk = key;
      this.leg.textContent = '';
      key
        .split('|')
        .filter(Boolean)
        .forEach((t, k) => {
          const q = t.lastIndexOf(':');
          this.leg.append(
            AS.el(
              'span',
              {},
              AS.el('i', { style: `background:var(--s${k + 1})` }),
              t.slice(0, q) + ' ',
              AS.el('b', {}, t.slice(q + 1))
            )
          );
        });
    }
    if (n < 2) return;
    let lo = Infinity,
      hi = -Infinity;
    for (const v of D)
      for (const x of v) {
        if (x < lo) lo = x;
        if (x > hi) hi = x;
      }
    if (hi - lo < 1e-9) {
      lo -= 1;
      hi += 1;
    }
    const st = AS.niceStep(hi - lo, 4);
    lo = Math.floor(lo / st) * st;
    hi = Math.ceil(hi / st) * st;
    const X = i => 46 + (i / (n - 1)) * (w - 58),
      Y = v => 8 + ((hi - v) / (hi - lo)) * (h - 26);
    c.font = '11px ' + AS.css('--ui');
    c.textBaseline = 'middle';
    c.lineWidth = 1;
    c.strokeStyle = AS.css('--grid');
    c.fillStyle = AS.css('--ink2');
    c.textAlign = 'right';
    for (let v = lo; v <= hi + st / 2; v += st) {
      c.beginPath();
      c.moveTo(46, Math.round(Y(v)) + 0.5);
      c.lineTo(w - 12, Math.round(Y(v)) + 0.5);
      c.stroke();
      c.fillText(String(+v.toPrecision(6)), 40, Y(v));
    }
    c.textAlign = 'left';
    c.fillText('line ' + (this.pn - n + 1), 46, h - 7);
    c.textAlign = 'right';
    c.fillText(String(this.pn), w - 12, h - 7);
    for (let k = 0; k < ns; k++) {
      c.strokeStyle = AS.css('--s' + (k + 1));
      c.lineWidth = 2;
      c.lineJoin = 'round';
      c.beginPath();
      let on = false;
      for (let i = 0; i < n; i++) {
        const v = D[i][k];
        if (v === undefined) {
          on = false;
          continue;
        }
        if (on) c.lineTo(X(i), Y(v));
        else c.moveTo(X(i), Y(v));
        on = true;
      }
      c.stroke();
    }
    if (this.pc.mx !== null) {
      c.strokeStyle = AS.css('--ink2');
      c.lineWidth = 1;
      c.beginPath();
      c.moveTo(X(at), 8);
      c.lineTo(X(at), h - 18);
      c.stroke();
      D[at].forEach((v, k) => {
        c.fillStyle = AS.css('--panel');
        c.beginPath();
        c.arc(X(at), Y(v), 6, 0, 7);
        c.fill();
        c.fillStyle = AS.css('--s' + (k + 1));
        c.beginPath();
        c.arc(X(at), Y(v), 4, 0, 7);
        c.fill();
      });
    }
  }

  // ---------- Scope: voltage of up to three pins ----------
  scope() {
    const E = AS.el,
      p = this.panes.scope,
      names = Array.from({ length: 20 }, (_, i) => AS.pinName(i));
    this.sel = [0, 1, 2].map(k =>
      E(
        'select',
        {
          'aria-label': 'Pin of line ' + (k + 1),
          onchange: () => {
            this.auto = false;
            this.sc.paint();
          }
        },
        E('option', { value: '' }, 'Off'),
        names.map((n, i) => E('option', { value: String(i) }, 'Pin ' + n))
      )
    );
    this.auto = true;
    this.span = E(
      'select',
      {
        'aria-label': 'Time span',
        onchange: () => {
          this.userSpan = true;
          this.sc.paint();
        }
      },
      [
        [2, '2 ms'],
        [10, '10 ms'],
        [50, '50 ms'],
        [200, '200 ms'],
        [1000, '1 s'],
        [5000, '5 s']
      ].map(([v, t]) => E('option', { value: String(v), selected: v === 200 }, t))
    );
    this.span.value = '200';
    p.append(E('div', { class: 'scopebar' }, this.sel, E('label', {}, 'Time ', this.span)));
    this.se = E(
      'p',
      { class: 'emptymsg' },
      'The scope shows the voltage of a pin over time. Select a pin and click Run.'
    );
    p.append(this.se);
    this.sc = new AS.Chart(p, (c, w, h) => this.drawScope(c, w, h));
  }
  autoScope() {
    // selects pins that the sketch uses
    if (!this.auto || !this.app.sim.circuit) return;
    const u = this.app.sim.circuit.pins
      .filter(q => q.used)
      .map(q => q.i)
      .slice(0, 2);
    if (u.length && u.join() !== this._au) {
      this._au = u.join();
      this.sel.forEach((s, k) => {
        s.value = u[k] === undefined ? '' : String(u[k]);
      });
    }
    if (!this.userSpan) {
      const w = this.sel
          .filter(s => s.value)
          .map(s => this.app.sim.circuit.pins[+s.value].wave)
          .find(Boolean),
        v = w ? (w.kind === 'servo' ? '50' : '10') : '1000';
      if (this.span.value !== v) this.span.value = v;
    }
  }
  drawScope(c, w, h) {
    const S = this.app.sim,
      ch = this.sel
        .map(s => s.value)
        .filter(v => v !== '')
        .map(Number),
      on = !!S.circuit && ch.length && S.us > 0;
    this.se.hidden = !!on;
    this.sc.cv.style.visibility = on ? '' : 'hidden';
    if (!on) return;
    const span = +this.span.value * 1000;
    let end = S.us,
      x0 = 74,
      x1 = w - 12;
    const H = (h - 20) / ch.length;
    c.font = '11px ' + AS.css('--ui');
    c.textBaseline = 'middle';
    const T0 = S.circuit.pins[ch[0]].trace;
    if (T0 && span <= 50000) {
      let up = null,
        pv = null;
      T0.each(end - span * 2, (t, v) => {
        if (pv !== null && pv < 2.5 && v >= 2.5 && t <= end - span * 0.9 && t > 0) up = t;
        pv = v;
      });
      if (up !== null) end = up + span * 0.9;
    }
    const beg = end - span,
      X = t => x0 + ((t - beg) / span) * (x1 - x0);
    const mt =
      this.sc.mx !== null && this.sc.mx >= x0 && this.sc.mx <= x1 ? beg + ((this.sc.mx - x0) / (x1 - x0)) * span : null;
    c.strokeStyle = AS.css('--grid');
    c.lineWidth = 1;
    for (let i = 0; i <= 5; i++) {
      const x = Math.round(x0 + (i / 5) * (x1 - x0)) + 0.5;
      c.beginPath();
      c.moveTo(x, 4);
      c.lineTo(x, h - 18);
      c.stroke();
    }
    c.fillStyle = AS.css('--ink2');
    c.textAlign = 'left';
    c.fillText('0', x0, h - 7);
    c.textAlign = 'right';
    c.fillText(this.span.selectedOptions[0].textContent, x1, h - 7);
    ch.forEach((i, k) => {
      const top = 6 + k * H,
        Y = v => top + 8 + ((5 - AS.util.clamp(v, -0.3, 5.3)) / 5) * (H - 20),
        T = S.circuit.pins[i].trace;
      c.strokeStyle = AS.css('--grid');
      for (const v of [0, 5]) {
        c.beginPath();
        c.moveTo(x0, Math.round(Y(v)) + 0.5);
        c.lineTo(x1, Math.round(Y(v)) + 0.5);
        c.stroke();
        c.fillStyle = AS.css('--ink2');
        c.textAlign = 'right';
        c.fillText(v + ' V', x0 - 6, Y(v));
      }
      let lv = null,
        mv = null,
        ups = [],
        hi = 0,
        lt = beg;
      c.strokeStyle = AS.css('--s' + (k + 1));
      c.lineWidth = 2;
      c.lineJoin = 'round';
      c.beginPath();
      T.each(beg, (t, v) => {
        if (t > end) {
          if (mt !== null && t <= mt) mv = v;
          return;
        }
        const x = X(Math.max(t, beg));
        if (lv === null) {
          c.moveTo(x, Y(v));
        } else {
          c.lineTo(x, Y(lv));
          c.lineTo(x, Y(v));
          if (lv < 2.5 && v >= 2.5) ups.push(t);
          if (lv >= 2.5) hi += t - lt;
        }
        lt = Math.max(t, beg);
        lv = v;
        if (mt !== null && t <= mt) mv = v;
      });
      if (lv !== null) {
        c.lineTo(X(end), Y(lv));
        if (lv >= 2.5) hi += end - lt;
      }
      c.stroke();
      c.textAlign = 'left';
      c.fillStyle = AS.css('--ink');
      c.font = '600 12px ' + AS.css('--ui');
      c.fillText('Pin ' + AS.pinName(i), 8, top + H / 2 - 8);
      c.font = '11px ' + AS.css('--ui');
      c.fillStyle = AS.css('--ink2');
      let info = '';
      if (mt !== null) info = mv === null ? '' : mv.toFixed(2) + ' V';
      else if (ups.length > 2) {
        const f = (1e6 * (ups.length - 1)) / (ups[ups.length - 1] - ups[0]);
        info = f >= 1000 ? (f / 1000).toFixed(1) + ' kHz' : f.toFixed(f < 10 ? 1 : 0) + ' Hz';
      }
      c.fillText(info, 8, top + H / 2 + 7);
      if (mt === null && ups.length > 2)
        c.fillText(
          Math.round((hi / span) * 100) + ' % high',
          8,
          top + H / 2 + 20 > top + H ? top + H - 4 : top + H / 2 + 20
        );
    });
    if (mt !== null) {
      const x = this.sc.mx;
      c.strokeStyle = AS.css('--ink2');
      c.beginPath();
      c.moveTo(x, 4);
      c.lineTo(x, h - 18);
      c.stroke();
      c.fillStyle = AS.css('--ink');
      c.textAlign = x > w / 2 ? 'right' : 'left';
      const d = (mt - beg) / 1000;
      c.fillText(d.toFixed(d < 10 ? 2 : 0) + ' ms', x + (x > w / 2 ? -5 : 5), h - 26);
    }
  }

  // ---------- Problems ----------
  problems(list) {
    const key = JSON.stringify(list.map(p => [p.code, p.message, p.refs]));
    if (key === this._pk) return;
    this._pk = key;
    const p = this.panes.prob,
      E = AS.el,
      n = list.filter(q => q.severity !== 'info').length;
    this.count.hidden = !n;
    this.count.textContent = String(n);
    this.count.className = 'count ' + (list.some(q => q.severity === 'error') ? 'error' : 'warn');
    this.count.setAttribute('aria-label', n + ' problems');
    p.textContent = '';
    if (n) this.app.need(this.tabs.prob);
    if (!list.length) {
      p.append(
        E('p', { class: 'emptymsg fine' }, AS.icon('check'), 'No problems. Your circuit and your sketch are OK.')
      );
      return;
    }
    const rows = L =>
      E(
        'ul',
        { class: 'plist' },
        L.slice(0, 60).map(q =>
          E(
            'li',
            {},
            E(
              'button',
              { type: 'button', class: q.severity, onclick: () => this.app.showProblem(q) },
              AS.icon(q.severity),
              E(
                'span',
                {},
                E(
                  'strong',
                  {},
                  (q.refs[0] && q.refs[0].line && q.source !== 'circuit' ? `Line ${q.refs[0].line}: ` : '') + q.message
                ),
                q.fix ? E('span', {}, q.fix) : null
              )
            )
          )
        )
      );
    const rank = { error: 0, warn: 1 },
      big = list.filter(q => q.severity !== 'info').sort((a, b) => rank[a.severity] - rank[b.severity]),
      notes = list.filter(q => q.severity === 'info');
    if (big.length) p.append(rows(big));
    if (notes.length)
      p.append(
        E(
          'details',
          { class: 'notes', open: !big.length },
          E('summary', {}, notes.length === 1 ? '1 note' : `${notes.length} notes`),
          rows(notes)
        )
      );
  }

  // ---------- Variables ----------
  variables() {
    this.vb = AS.el('div', { class: 'vars' });
    this.panes.vars.append(this.vb);
    this.old = {};
  }
  vars(force) {
    if (this.cur !== 'vars' && !force) return;
    const d = this.app.sim.debugInfo(),
      E = AS.el;
    if (!d) {
      this.vb.textContent = '';
      this._vk = null;
      this.vb.append(
        E(
          'p',
          { class: 'emptymsg' },
          'Variables show here during a run. To stop on a line, click its line number. Then click Run.'
        )
      );
      return;
    }
    const key = JSON.stringify([d.stack, d.globals]);
    if (key === this._vk) return;
    this._vk = key;
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed && this.vb.contains(sel.anchorNode)) return;
    const now = {};
    this.vb.textContent = '';
    const table = (title, line, L, id) => {
      this.vb.append(
        E(
          'h3',
          {},
          title,
          line
            ? E('button', { type: 'button', class: 'link', onclick: () => this.app.editor.goto(line) }, 'line ' + line)
            : null
        )
      );
      if (!L.length) {
        this.vb.append(E('p', { class: 'dim' }, 'No variables.'));
        return;
      }
      this.vb.append(
        E(
          'table',
          {},
          E(
            'tbody',
            {},
            L.map(v => {
              const k = id + v.name;
              now[k] = v.text;
              return E(
                'tr',
                { class: this.old[k] !== undefined && this.old[k] !== v.text ? 'chg' : '' },
                E('th', { scope: 'row' }, v.name),
                E('td', { class: 'ty' }, v.type),
                E('td', { class: 'val' }, v.text)
              );
            })
          )
        )
      );
    };
    d.stack.forEach((f, i) => table(f.fn + '()', f.line, f.vars, i + f.fn));
    table('Global variables', 0, d.globals, 'g');
    this.old = now;
  }
  frame(n) {
    this.flush();
    if (n % 2 === 0) {
      if (this.cur === 'plot' && this.pdirty) {
        this.pdirty = false;
        this.pc.paint();
      }
      if (this.cur === 'scope') {
        this.autoScope();
        this.sc.paint();
      }
    }
    if (n % 10 === 0) this.vars();
  }
};
