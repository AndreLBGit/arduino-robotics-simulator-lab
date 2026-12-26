// The hover card on the canvas and the list of all ports of the Uno.
import AS from '../as.js';

const body = i => [
  AS.el(
    'header',
    {},
    AS.el('strong', {}, i.title),
    i.tags.map(t => AS.el('span', { class: 'tag' }, t))
  ),
  i.lines.map(l => AS.el('p', {}, l)),
  i.warn ? AS.el('p', { class: 'care' }, AS.icon('warn'), AS.el('span', {}, i.warn)) : ''
];

AS.InfoCard = class {
  constructor(ws) {
    this.ws = ws;
    this.key = '';
    this.el = AS.el('div', { class: 'infocard', hidden: true, role: 'status' });
  }
  get open() {
    return !this.el.hidden;
  }
  /** The pointer is on this target. The card opens after a short rest. */
  point(t, x, y) {
    const key = t ? [t.part, t.pin, t.area].join('|') : '';
    if (key !== this.key) {
      this.hide();
      this.key = key;
    }
    if (!t || this.open) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.show(t, x, y), 450);
  }
  show(t, x, y) {
    clearTimeout(this.timer);
    const i = AS.info.of(this.ws.app.project, t);
    if (!i) return this.hide();
    this.key = [t.part, t.pin, t.area].join('|');
    this.t = t;
    this.now = t.pin === undefined ? null : AS.el('p', { class: 'now', hidden: true });
    this.el.replaceChildren(...body(i).flat(), this.now || '');
    this.el.hidden = false;
    this.ws.tip.hidden = true;
    this.at = [x, y];
    this.live();
    this.place();
  }
  place() {
    const [x, y] = this.at,
      r = this.ws.root,
      w = this.el.offsetWidth,
      h = this.el.offsetHeight,
      left = x + 18 + w > r.clientWidth - 8 ? x - 18 - w : x + 18,
      top = y + 18 + h > r.clientHeight - 8 ? y - 18 - h : y + 18,
      fit = (v, max) => Math.round(Math.max(8, Math.min(v, max - 8)));
    this.el.style.left = fit(left, r.clientWidth - w) + 'px';
    this.el.style.top = fit(top, r.clientHeight - h) + 'px';
  }
  hide() {
    clearTimeout(this.timer);
    this.key = '';
    this.el.hidden = true;
  }
  /** Writes the present voltage while the sketch runs. */
  live() {
    if (!this.open || !this.now) return;
    const v = this.ws.volts(this.t),
      s = v ? 'Now: ' + v : '';
    if (this.now.textContent !== s) this.now.textContent = s;
    if (this.now.hidden === !s) return;
    this.now.hidden = !s;
    this.place(); // The card has a new height.
  }
};

// All ports and areas in one list. It also helps with a keyboard or a screen reader.
AS.portGuide = function () {
  const E = AS.el,
    I = AS.info,
    S = AS.geom.SOCKETS.uno,
    pic = AS.thumb('uno'),
    ring = AS.svg('g', { class: 'ring' });
  pic.append(ring);
  const row = (i, marks) =>
    E('li', { onpointerenter: () => mark(marks), onpointerleave: () => mark([]) }, E('div', {}, body(i)));
  const mark = L => {
    ring.innerHTML = L.map(
      ([x, y, w, h]) => `<rect x="${x * 10}" y="${y * 10}" width="${w * 10}" height="${h * 10}" rx="5"/>`
    ).join('');
  };
  const pins = names =>
    names.map(n =>
      row(
        I.port(n),
        S.filter(s => s.name === n || (n === 'GND1' && s.name.startsWith('GND'))).map(s => [
          s.x - 0.6,
          s.y - 0.6,
          1.2,
          1.2
        ])
      )
    );
  const sect = (t, L) => E('section', {}, E('h2', {}, t), E('ul', { class: 'ports' }, L));
  const d = E(
    'dialog',
    { class: 'real guide', 'aria-label': 'Ports of the Uno' },
    E('header', {}, E('h1', {}, 'Ports of the Uno'), AS.btn({ icon: 'close', label: 'Close', on: () => d.close() })),
    E(
      'div',
      { class: 'guidebody' },
      E('div', { class: 'guidepic' }, pic),
      E(
        'div',
        { class: 'realbody' },
        sect('Power', pins(['5V', '3V3', 'GND1', 'VIN', 'IOREF', 'RESET'])),
        sect('Analog inputs', pins(['A0', 'A1', 'A2', 'A3', 'A4', 'A5', 'AREF'])),
        sect('Digital pins', pins(Array.from({ length: 14 }, (_, n) => String(n)).concat('SDA', 'SCL'))),
        sect(
          'Parts of the board',
          I.areas.map(a => row({ title: a.title, tags: [], lines: a.lines }, [a.box]))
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
