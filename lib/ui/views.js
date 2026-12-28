// Drawings of all parts. 1 hole = 10 units. The first pin of a part is at (0, 0).
// d(part) gives the SVG text. u(q, st, part, P, sim) shows the state. q('name') finds the element with data-k="name".
import AS from '../as.js';

AS.views = (function () {
  const V = {},
    HEX = {
      black: '#1d1d1d',
      brown: '#7a4320',
      red: '#cf2e24',
      orange: '#ee7b1a',
      yellow: '#f0c419',
      green: '#2e9b4a',
      blue: '#2a62c9',
      violet: '#8346b8',
      grey: '#8b9196',
      white: '#f4f4f0',
      gold: '#c79a34',
      silver: '#b9bfc3'
    };
  const LEDC = {
    red: ['#e23b30', '#ff4a3a'],
    yellow: ['#e9b812', '#ffcf24'],
    green: ['#2aa84c', '#35e06a'],
    blue: ['#2f6fe0', '#4a90ff'],
    white: ['#e8ecef', '#ffffff']
  };
  const leg = (x, y, len = 8) =>
    `<path d="M${x} ${y}v${-len}" stroke="#9ba4a8" stroke-width="1.8"/><circle cx="${x}" cy="${y}" r="1.7" fill="#7d878b"/>`;
  const txt = (x, y, s, size, fill = '#fff', more = '') =>
    `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="middle" ${more}>${s}</text>`;
  const plug = (pins, y0 = 0) =>
    pins
      .map(
        ([x, y, c]) =>
          `<rect x="${x - 4}" y="${y - 4}" width="8" height="8" rx="1.5" fill="#24292c"/><rect x="${x - 1.7}" y="${y - 1.7}" width="3.4" height="3.4" rx=".6" fill="${c || '#c9b06a'}"/>`
      )
      .join('');
  const holes = (pins, r = 1.7) =>
    `<path d="${pins.map(p => `M${p.x * 10 - r} ${p.y * 10 - r}h${2 * r}v${2 * r}h${-2 * r}z`).join('')}" fill="#33393c"/>`;

  // --- Boards ---
  V.uno = {
    d() {
      const S = AS.geom.SOCKETS.uno,
        L = (x, y, s, r) =>
          r
            ? `<text transform="translate(${x + 1.9} ${y}) rotate(-90)" font-size="5.6" fill="#fff" text-anchor="${r > 0 ? 'end' : 'start'}">${s}</text>`
            : txt(x, y, s, 5.5);
      let o = `<path d="M7 0H261l6 6v36l5 5v118l-5 5v33a7 7 0 0 1-7 7H7a7 7 0 0 1-7-7V7a7 7 0 0 1 7-7z" fill="#0b7a83" stroke="#075b62" stroke-width="1.2"/>`;
      for (const [x, y] of [
        [55, 8],
        [262, 62],
        [262, 156],
        [52, 202]
      ])
        o += `<circle cx="${x}" cy="${y}" r="5.4" fill="#dfe3e2" stroke="#c9a94c" stroke-width="1.6"/>`;
      o +=
        '<rect x="-24" y="32" width="66" height="46" rx="2.5" fill="#bfc6c9" stroke="#8d979b"/><path d="M-24 41h66M-24 69h66" stroke="#a3acb0"/><rect x="-9" y="138" width="50" height="40" rx="3" fill="#23282b"/><rect x="-9" y="138" width="13" height="40" rx="3" fill="#33393d"/>';
      o +=
        '<rect x="77" y="4" width="105" height="12" rx="1.5" fill="#23282b"/><rect x="185" y="4" width="80" height="12" rx="1.5" fill="#23282b"/><rect x="115" y="194" width="70" height="12" rx="1.5" fill="#23282b"/><rect x="195" y="194" width="60" height="12" rx="1.5" fill="#23282b"/>';
      o += holes(S, 2.1);
      // Chip, crystal, capacitors and the reset button
      o +=
        '<g fill="#aab2b5">' +
        Array.from({ length: 14 }, (_, i) => `<rect x="${112 + i * 10}" y="119" width="4" height="46"/>`).join('') +
        '</g><rect x="108" y="124" width="138" height="36" rx="2" fill="#23282b"/><path d="M108 137a5 5 0 0 1 0 10z" fill="#0b7a83"/>' +
        txt(178, 145, 'ATMEGA328P', 9, '#b9c2c5', 'letter-spacing="1"');
      o +=
        '<rect x="60" y="112" width="26" height="11" rx="5.5" fill="#c5ccce" stroke="#8d979b"/><circle cx="62" cy="150" r="9" fill="#c5ccce" stroke="#8d979b"/><path d="M55 145a9 9 0 0 1 14 0z" fill="#3a4246"/><circle cx="84" cy="150" r="9" fill="#c5ccce" stroke="#8d979b"/><path d="M77 145a9 9 0 0 1 14 0z" fill="#3a4246"/>';
      o +=
        '<rect x="8" y="10" width="26" height="16" rx="2" fill="#c5ccce"/><circle cx="21" cy="18" r="5" fill="#a5352b"/>' +
        txt(47, 25, 'RESET', 5) +
        '<rect x="244" y="86" width="16" height="25" rx="1" fill="#23282b"/><g fill="#c9b06a">' +
        [0, 1]
          .map(i => [0, 1, 2].map(j => `<rect x="${247 + i * 7}" y="${89 + j * 7.5}" width="3" height="3"/>`).join(''))
          .join('') +
        '</g>';
      for (const p of S) {
        const x = p.x * 10,
          n = p.name;
        if (p.y === 1)
          o += /^\d/.test(n)
            ? L(x, 25, ([3, 5, 6, 9, 10, 11].includes(+n) ? '~' : '') + n)
            : L(x, 19, n.replace(/GND\d/, 'GND'), 1);
        else
          o +=
            n[0] === 'A'
              ? L(x, 190, n)
              : L(x, 191, n.replace(/GND\d/, 'GND').replace('3V3', '3.3V').replace('VIN', 'Vin'), -1);
      }
      o +=
        txt(186, 36, 'DIGITAL (PWM ~)', 6.5) +
        txt(225, 180, 'ANALOG IN', 6) +
        txt(150, 170, 'POWER', 6) +
        txt(160, 90, 'UNO', 34, '#fff', 'font-weight="700" letter-spacing="2"') +
        txt(226, 88, 'R3', 9);
      for (const [k, y, t, c] of [
        ['L', 48, 'L', '#ffb02e'],
        ['TX', 66, 'TX', '#ffd24a'],
        ['RX', 77, 'RX', '#ffd24a']
      ])
        o +=
          `<rect x="82" y="${y - 3}" width="8" height="5" rx="1" fill="#e9e4cf"/><rect data-k="${k}" x="82" y="${y - 3}" width="8" height="5" rx="1" fill="${c}" opacity="0"/><circle data-k="g${k}" cx="86" cy="${y - 0.5}" r="12" fill="url(#g-amber)" opacity="0"/>` +
          txt(75, y + 2, t, 6.5);
      o +=
        '<rect x="230" y="64" width="8" height="5" rx="1" fill="#e9e4cf"/><rect data-k="ON" x="230" y="64" width="8" height="5" rx="1" fill="#35e06a" opacity="0"/>' +
        txt(221, 69, 'ON', 6.5);
      return o;
    },
    u(q, st, p, P, sim) {
      const on = sim.state !== 'idle' && !!sim.circuit,
        set = (k, v, g) => {
          q(k).setAttribute('opacity', v);
          if (g) q('g' + k).setAttribute('opacity', v * 0.9);
        };
      let l = 0;
      if (on) {
        const pin = sim.circuit.pins[13];
        if (pin.mode === 1 || pin.net.v > 2.5) l = AS.average(sim, 13, 16) / 5;
      }
      set('L', l > 0.02 ? 0.25 + 0.75 * l : 0, 1);
      set('ON', on ? 1 : 0);
      set('TX', on && sim.us - (sim.txT ?? -1e9) < 40000 ? 1 : 0, 1);
      set('RX', on && sim.us - (sim.rxT ?? -1e9) < 40000 ? 1 : 0, 1);
    }
  };
  // Average voltage of a Uno pin in the last milliseconds.
  AS.average = function (sim, i, ms) {
    const pin = sim.circuit.pins[i],
      from = Math.max(0, sim.us - ms * 1000),
      T = pin.trace;
    if (!T) return pin.net.v;
    let s = 0,
      lt = from,
      lv = pin.net.v,
      any = false;
    T.each(from, (t, v) => {
      if (any && t > lt) {
        s += lv * (t - lt);
        lt = t;
      }
      lv = v;
      any = true;
    });
    return sim.us > lt ? (s + lv * (sim.us - lt)) / (sim.us - from) : lv;
  };

  const board = (kind, cols) => ({
    d() {
      const w = (cols + 1) * 10,
        S = AS.geom.SOCKETS[kind],
        rx = S.filter(p => p.name.startsWith('tp')).map(p => p.x * 10),
        x0 = rx[0] - 6,
        x1 = rx[rx.length - 1] + 6;
      let o = `<rect x="0" y="-10" width="${w}" height="190" rx="4" fill="#f3f1ea" stroke="#cbc8bd"/><path d="M0 20h${w}M0 150h${w}" stroke="#dedbd0"/><rect x="0" y="82" width="${w}" height="6" fill="#dcd9cd"/>`;
      for (const [y, c, s, ty] of [
        [-5, '#d5342b', '+', 0],
        [16, '#2f62c0', '−', 10],
        [154.5, '#d5342b', '+', 160],
        [176, '#2f62c0', '−', 170]
      ])
        o +=
          `<path d="M${x0} ${y}H${x1}" stroke="${c}" stroke-width="1"/>` +
          txt(x0 - 6, ty + 3, s, 9, c) +
          (x1 + 9 < w ? txt(x1 + 6, ty + 3, s, 9, c) : '');
      for (let c = 1; c <= cols; c++)
        if (c === 1 || c % 5 === 0) o += txt(c * 10, 26.4, c, 4.6, '#757d80') + txt(c * 10, 147.6, c, 4.6, '#757d80');
      for (const r in AS.geom.ROWS)
        o +=
          txt(3.6, AS.geom.ROWS[r] * 10 + 1.6, r, 4.6, '#757d80') +
          txt(w - 3.6, AS.geom.ROWS[r] * 10 + 1.6, r, 4.6, '#757d80');
      return o + holes(S);
    }
  });
  V['breadboard-half'] = board('breadboard-half', 30);
  V['breadboard-full'] = board('breadboard-full', 63);

  // --- Basic parts ---
  V.resistor = {
    d: p => {
      const b = AS.bands(+p.props.ohms || 220).map(c => HEX[c]);
      return (
        `<path d="M0 0H40" stroke="#9ba4a8" stroke-width="1.8"/><circle r="1.7" fill="#7d878b"/><circle cx="40" r="1.7" fill="#7d878b"/><path d="M8 -4.5q0-1.5 1.5-1.5h3.5q1.5 0 2.5 1h9q1-1 2.5-1h3.5q1.5 0 1.5 1.5v9q0 1.5-1.5 1.5h-3.5q-1.5 0-2.5-1h-9q-1 1-2.5 1h-3.5q-1.5 0-1.5-1.5z" fill="#dcc295" stroke="#b1935f" stroke-width=".7"/>` +
        [
          [11, 12],
          [16, 10],
          [20.5, 10],
          [27.5, 12]
        ]
          .map(([x, h], i) => `<rect x="${x}" y="${-h / 2}" width="2.6" height="${h}" fill="${b[i]}"/>`)
          .join('')
      );
    }
  };
  V.capacitor = {
    d: p => {
      const big = p.props.uf >= 1;
      return (
        leg(0, 0) +
        leg(10, 0) +
        (big
          ? `<rect x="-7" y="-33" width="24" height="27" rx="2.5" fill="#26437a"/><rect x="11" y="-33" width="6" height="27" rx="1.5" fill="#c9d1dc"/><path d="M14 -27v4M14 -20v4M14 -13v3" stroke="#26437a" stroke-width="1.6"/><path d="M-7 -29.5h24" stroke="#1a3160"/>` +
            txt(2, -17, p.props.uf, 6.5) +
            txt(2, -10.5, 'µF', 5)
          : `<circle cx="5" cy="-15" r="9" fill="#d58a36" stroke="#a9691f"/>` +
            txt(5, -13, p.props.uf + 'µ', 5.5, '#3a2208'))
      );
    }
  };
  V.diode = {
    d: () =>
      '<path d="M0 0H40" stroke="#9ba4a8" stroke-width="1.8"/><circle r="1.7" fill="#7d878b"/><circle cx="40" r="1.7" fill="#7d878b"/><rect x="9" y="-5.5" width="22" height="11" rx="1.5" fill="#2a2f32"/><rect x="25" y="-5.5" width="3.4" height="11" fill="#d5dadc"/>'
  };
  const to92 = (a, b, c, t) =>
    leg(0, 0, 7) +
    leg(10, 0, 7) +
    leg(20, 0, 7) +
    `<path d="M-3 -6v-9a13 13 0 0 1 26 0v9z" fill="#2a2f32"/><path d="M-3 -6h26" stroke="#50585c"/>` +
    txt(10, -16, t, 5.6, '#cdd4d6') +
    [a, b, c].map((s, i) => txt(i * 10, -8, s, 4.6, '#cdd4d6')).join('');
  V.npn = { d: () => to92('E', 'B', 'C', '2222') };
  V.tmp36 = { d: () => to92('5V', 'S', 'G', 'TMP') };
  V.lm35 = { d: () => to92('5V', 'S', 'G', 'LM35') };
  V.soil = {
    d: () =>
      leg(0, 0, 5) +
      leg(10, 0, 5) +
      leg(20, 0, 5) +
      '<path d="M-7 -4v-26h34v26z" fill="#20262a"/><path d="M-3 -30h26v-44l-13 -11-13 11z" fill="#20262a"/><path d="M2 -34v-37l8 -7 8 7v37" fill="none" stroke="#4e5a60" stroke-width="2.4"/><rect x="3" y="-25" width="14" height="8" rx="1" fill="#5a666c"/>' +
      ['G', '5V', 'S'].map((s, k) => txt(k * 10, -7, s, 4.8, '#dfe4e5')).join('') +
      '<path data-k="wet" d="M-3 -30h26v-44l-13 -11-13 11z" fill="#3f8fd2" opacity=".4"/>',
    u(q, st, p) {
      q('wet').setAttribute('opacity', (0.05 + 0.006 * p.props.wet).toFixed(2));
    }
  };

  // --- LEDs ---
  const burn =
    '<g data-k="burn" style="display:none"><path d="M0 -26l4 5-3 4 5 6" stroke="#15181a" stroke-width="1.4" fill="none"/><g class="smoke" fill="#6d757a"><circle cx="2" cy="-36" r="4" opacity=".55"/><circle cx="8" cy="-43" r="5" opacity=".4"/><circle cx="3" cy="-51" r="6" opacity=".25"/></g></g>';
  V.led = {
    d: p => {
      const [c] = LEDC[p.props.color] || LEDC.red;
      return (
        `<circle data-k="glow" cx="5" cy="-21" r="34" fill="url(#g-${p.props.color})" opacity="0"/><path d="M0 0v-9l1.5-2M10 0v-11" stroke="#9ba4a8" stroke-width="1.8" fill="none"/><circle r="1.7" fill="#7d878b"/><circle cx="10" r="1.7" fill="#7d878b"/><path data-k="dome" d="M-4 -12v-10a9 9 0 0 1 18 0v10z" fill="${c}" fill-opacity=".82" stroke="${c}" stroke-width=".8"/><path d="M-6 -13.5h20v3.5h-20z" fill="${c}" stroke="#0003" stroke-width=".6"/><ellipse data-k="core" cx="5" cy="-20" rx="5.5" ry="7" fill="#fff" opacity="0"/><path d="M-.8 -16v-6.5a6 6 0 0 1 4-5" stroke="#fff" stroke-width="1.7" fill="none" opacity=".55"/>${txt(-7.5, 1.5, '+', 7, '#b3261e', 'font-weight="700"')}` +
        burn
      );
    },
    u(q, st) {
      const b = st.b || 0;
      q('glow').setAttribute('opacity', b);
      q('core').setAttribute('opacity', b * 0.85);
      q('dome').setAttribute('fill', st.burned ? '#3b3f41' : q('dome').getAttribute('stroke'));
      q('burn').style.display = st.burned ? '' : 'none';
    }
  };
  V.rgb = {
    d: () =>
      `<circle data-k="glow" cx="15" cy="-24" r="38" fill="#fff" opacity="0" filter="url(#blur)"/><path d="M0 0v-10l6-4M10 0v-13M20 0v-13M30 0v-10l-6-4" stroke="#9ba4a8" stroke-width="1.8" fill="none"/>${[0, 10, 20, 30].map(x => `<circle cx="${x}" r="1.7" fill="#7d878b"/>`).join('')}<path data-k="dome" d="M4 -14v-11a11 11 0 0 1 22 0v11z" fill="#eef1f2" stroke="#b9c1c4"/><rect x="2.5" y="-15" width="25" height="4" fill="#e2e6e8" stroke="#b9c1c4" stroke-width=".7"/><path d="M8 -18v-7a7 7 0 0 1 4-6" stroke="#fff" stroke-width="1.8" fill="none" opacity=".8"/>` +
      ['R', '−', 'G', 'B'].map((s, i) => txt(i * 10 + (i < 2 ? -3.6 : 3.6), -4, s, 4.4, '#4a5358')).join('') +
      `<g transform="translate(9 -2)">${burn}</g>`,
    u(q, st) {
      const c = ['R', 'G', 'B'].map(k => (st[k] ? st[k].b : 0)),
        m = Math.max(...c),
        f = x => Math.round(255 * Math.min(1, x / (m || 1)));
      const col = m > 0.02 ? `rgb(${f(c[0])},${f(c[1])},${f(c[2])})` : '#eef1f2';
      q('glow').setAttribute('fill', col);
      q('glow').setAttribute('opacity', m * 0.75);
      q('dome').setAttribute('fill', col);
      q('burn').style.display = ['R', 'G', 'B'].some(k => st[k] && st[k].burned) ? '' : 'none';
    }
  };
  const SEG = {
    a: 'M11 13l2.5-2.5h13L29 13l-2.5 2.5h-13z',
    g: 'M11 30l2.5-2.5h13L29 30l-2.5 2.5h-13z',
    d: 'M11 47l2.5-2.5h13L29 47l-2.5 2.5h-13z',
    f: 'M10 14l2.5 2.5v10L10 29l-2.5-2.5v-10z',
    b: 'M30 14l2.5 2.5v10L30 29l-2.5-2.5v-10z',
    e: 'M10 31l2.5 2.5v10L10 46l-2.5-2.5v-10z',
    c: 'M30 31l2.5 2.5v10L30 46l-2.5-2.5v-10z'
  };
  V.seg7 = {
    d: () =>
      '<rect x="-6" y="-6" width="52" height="72" rx="2" fill="#24292c"/>' +
      [0, 1]
        .map(r => [0, 1, 2, 3, 4].map(i => `<circle cx="${i * 10}" cy="${r * 60}" r="1.7" fill="#7d878b"/>`).join(''))
        .join('') +
      '<g transform="skewX(-5) translate(3 0)">' +
      Object.entries(SEG)
        .map(([k, d]) => `<path data-k="${k}" d="${d}" fill="#474e52"/>`)
        .join('') +
      '<circle data-k="dp" cx="37" cy="47" r="2.6" fill="#474e52"/></g>',
    u(q, st) {
      for (const s of ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp']) {
        const b = st[s] ? st[s].b : 0;
        q(s).setAttribute(
          'fill',
          st[s] && st[s].burned
            ? '#121415'
            : b > 0.02
              ? `color-mix(in srgb, #ff4433 ${Math.round(30 + 70 * Math.min(1, b * 1.3))}%, #474e52)`
              : '#474e52'
        );
      }
    }
  };

  // --- Input parts ---
  V.button = {
    d: () =>
      [
        [0, 0, 1],
        [20, 0, 1],
        [0, 30, -1],
        [20, 30, -1]
      ]
        .map(
          ([x, y, s]) =>
            `<path d="M${x} ${y}v${5 * s}" stroke="#9ba4a8" stroke-width="2.4"/><circle cx="${x}" cy="${y}" r="1.7" fill="#7d878b"/>`
        )
        .join('') +
      '<rect x="-3.5" y="3" width="27" height="24" rx="2.5" fill="#c3cacd" stroke="#8d979b"/><g fill="#7f898d"><circle cx=".5" cy="7" r="1.3"/><circle cx="19.5" cy="7" r="1.3"/><circle cx=".5" cy="23" r="1.3"/><circle cx="19.5" cy="23" r="1.3"/></g><circle cx="10" cy="15" r="9" fill="#33393d"/><circle data-k="cap" cx="10" cy="15" r="7.6" fill="#c4392f"/>',
    u(q, st) {
      q('cap').setAttribute('r', st.down ? 6.4 : 7.6);
      q('cap').setAttribute('fill', st.down ? '#8f2620' : '#c4392f');
    }
  };
  V.switch = {
    d: p =>
      leg(0, 0, 4) +
      leg(10, 0, 4) +
      leg(20, 0, 4) +
      `<rect x="-5" y="-14" width="30" height="11" rx="1.5" fill="#bfc6c9" stroke="#8d979b"/><rect x="2" y="-11.5" width="16" height="6" rx="1" fill="#33393d"/><rect data-k="k" x="${p.props.on ? 11 : 3}" y="-13" width="6" height="9" rx="1" fill="#f0f0ec" stroke="#6d777b" stroke-width=".7"/>`,
    u(q, st, p) {
      q('k').setAttribute('x', p.props.on ? 11 : 3);
    }
  };
  V.pot = {
    d: () =>
      leg(0, 0, 9) +
      leg(20, 0, 9) +
      leg(40, 0, 9) +
      '<rect x="-5" y="-50" width="50" height="43" rx="4" fill="#2a66ad" stroke="#1d4c86"/><circle cx="20" cy="-29" r="18.5" fill="#d7dcde" stroke="#98a2a6"/><g data-k="k"><circle cx="20" cy="-29" r="14.5" fill="#33393d"/><path d="M20 -31v-10" stroke="#f2b705" stroke-width="2.8" stroke-linecap="round"/></g>',
    u(q, st, p) {
      q('k').setAttribute('transform', `rotate(${-135 + 270 * p.props.pos} 20 -29)`);
    }
  };
  V.keypad = {
    d: () =>
      '<path d="M-3 -4L-3 -15M73 -4L73 -15" stroke="none"/><path d="M-4 -16h78v13h-78z" fill="#d9d5c8"/>' +
      [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path d="M${i * 10} -15v12" stroke="#a9a493" stroke-width="2.4"/>`).join('') +
      plug([0, 1, 2, 3, 4, 5, 6, 7].map(i => [i * 10, 0])) +
      '<rect x="-28" y="-140" width="126" height="126" rx="6" fill="#23292d" stroke="#0f1213"/>' +
      AS.parts
        .get('keypad')
        .keys.map(k => {
          const x = k.x * 10,
            y = k.y * 10;
          return `<g data-k="k${k.id}"><rect x="${x}" y="${y}" width="24" height="24" rx="4" fill="${/[A-D*#]/.test(k.id) ? '#c4392f' : '#2f6fb3'}" stroke="#fff" stroke-width="1"/><text x="${x + 12}" y="${y + (k.id === '*' ? 20 : 17)}" font-size="14" font-weight="700" fill="#fff" text-anchor="middle">${k.id}</text></g>`;
        })
        .join(''),
    u(q, st) {
      for (const k of AS.parts.get('keypad').keys)
        q('k' + k.id).setAttribute('opacity', st.down && st.down[k.id] ? 0.45 : 1);
    }
  };
  V.stepper = {
    d: () =>
      plug([0, 1, 2, 3, 5, 6].map(i => [i * 10, 0])) +
      '<rect x="-15" y="-66" width="90" height="62" rx="3" fill="#1f7a4d" stroke="#155a38"/><rect x="-6" y="-30" width="50" height="13" rx="1.5" fill="#20262a"/>' +
      txt(19, -21, 'ULN2003', 6) +
      [1, 2, 3, 4]
        .map(
          (n, i) =>
            `<circle data-k="g${n}" cx="${i * 13}" cy="-43" r="9" fill="url(#g-red)" opacity="0"/><rect data-k="l${n}" x="${i * 13 - 3}" y="-46" width="6" height="6" rx="1" fill="#e9e4cf"/>${txt(i * 13, -34, String(n), 5)}`
        )
        .join('') +
      ['IN1', 'IN2', 'IN3', 'IN4', '', '−', '+'].map((s, i) => (s ? txt(i * 10, -8, s, 4.6) : '')).join('') +
      '<rect x="50" y="-62" width="20" height="32" rx="2" fill="#f3f4f1" stroke="#b9c1c4"/>' +
      ['#2f6fb3', '#d977a8', '#e8c21b', '#e8781b', '#d5342b']
        .map((c, i) => `<path d="M${53 + i * 3.5} -60V-78" stroke="${c}" stroke-width="2.4"/>`)
        .join('') +
      '<rect x="-16" y="-122" width="92" height="14" rx="7" fill="#aeb7ba" stroke="#7f898d"/><circle cx="-9" cy="-115" r="3" fill="#6d777b"/><circle cx="69" cy="-115" r="3" fill="#6d777b"/><circle cx="30" cy="-115" r="37" fill="#c5ccce" stroke="#8d979b"/><circle cx="30" cy="-115" r="31" fill="#d7dcdd"/><g data-k="h"><path d="M27 -115L30 -143L33 -115z" fill="#f2b705" stroke="#b67e00" stroke-width=".8"/><circle cx="30" cy="-115" r="7" fill="#b98f2d" stroke="#7d5f18"/><path d="M26 -117h8M26 -113h8" stroke="#7d5f18"/></g>' +
      '<text data-k="t" x="30" y="-90" font-size="9" fill="#23292d" text-anchor="middle">0°</text>',
    u(q, st) {
      const a = st.angle || 0;
      q('h').setAttribute('transform', `rotate(${a.toFixed(1)} 30 -115)`);
      q('t').textContent = Math.round(a) + '°';
      for (let i = 0; i < 4; i++) {
        const on = st.on && st.on[i];
        q('l' + (i + 1)).setAttribute('fill', on ? '#ff4a3a' : '#e9e4cf');
        q('g' + (i + 1)).setAttribute('opacity', on ? 0.8 : 0);
      }
    }
  };
  V['ir-receiver'] = {
    d: () =>
      leg(0, 0, 12) +
      leg(10, 0, 12) +
      leg(20, 0, 12) +
      '<circle data-k="g" cx="10" cy="-27" r="24" fill="url(#g-red)" opacity="0"/><rect x="-6" y="-44" width="32" height="34" rx="3" fill="#23282b" stroke="#0f1213"/><path d="M-2 -20v-10a12 12 0 0 1 24 0v10z" fill="#3a4246" stroke="#50585c"/><path d="M3 -31a8 8 0 0 1 7 -6" stroke="#8d979b" stroke-width="1.6" fill="none" stroke-linecap="round"/>' +
      ['OUT', 'G', '5V'].map((s, i) => txt(i * 10, -12.4, s, 4.8, '#dfe4e5')).join(''),
    u(q, st) {
      q('g').setAttribute('opacity', st.on ? 0.8 : 0);
    }
  };
  V.remote = {
    d: () =>
      '<ellipse data-k="g" cx="51" cy="-4" rx="30" ry="16" fill="url(#g-red)" opacity="0"/><rect x="44" y="-5" width="14" height="8" rx="4" fill="#5b2a3a"/><rect width="102" height="244" rx="10" fill="#23292d" stroke="#0f1213"/><rect x="4" y="4" width="94" height="236" rx="7" fill="#f0f0ec"/>' +
      txt(51, 18, 'IR REMOTE', 7, '#50585c', 'font-weight="700"') +
      AS.parts
        .get('remote')
        .keys.map(k => {
          const x = k.x * 10,
            y = k.y * 10,
            fill = k.id === 'OK' ? '#c4392f' : k.id.length > 1 ? '#2f6fb3' : '#33393d';
          return `<g data-k="k${k.id}"><rect x="${x}" y="${y}" width="26" height="24" rx="6" fill="${fill}"/>${txt(x + 13, y + (k.id === '*' ? 20 : 17), k.text, k.id === 'OK' ? 11 : 13, '#fff', 'font-weight="700"')}</g>`;
        })
        .join(''),
    u(q, st) {
      for (const k of AS.parts.get('remote').keys) q('k' + k.id).setAttribute('opacity', st.key === k.id ? 0.45 : 1);
      q('g').setAttribute('opacity', st.busy ? 0.8 : 0);
    }
  };
  V.joystick = {
    d: () =>
      plug([0, 1, 2, 3, 4].map(i => [i * 10, 0])) +
      '<rect x="-29" y="-113" width="98" height="109" rx="4" fill="#20262a" stroke="#0f1213"/>' +
      [
        [-22, -106],
        [62, -106],
        [-22, -11],
        [62, -11]
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#dfe3e2" stroke="#c9a94c"/>`)
        .join('') +
      '<rect x="-14" y="-100" width="68" height="68" rx="6" fill="#3a4246" stroke="#50585c"/><circle cx="20" cy="-66" r="31" fill="#15191b"/><path d="M20 -94l4 5h-8zM20 -38l4 -5h-8zM-8 -66l5 -4v8zM48 -66l-5 -4v8z" fill="#8d979b"/>' +
      '<g data-k="k"><circle cx="20" cy="-66" r="19" fill="#2f363a" stroke="#0c0e0f" stroke-width="1.4"/><circle data-k="cap" cx="20" cy="-66" r="13" fill="#454e53"/><path d="M12 -73a11 11 0 0 1 14 -2" stroke="#8d979b" stroke-width="1.6" fill="none" stroke-linecap="round"/></g>' +
      ['GND', '+5V', 'VRX', 'VRY', 'SW']
        .map(
          (s, i) => `<text transform="translate(${i * 10 + 1.7} -7) rotate(-90)" font-size="5" fill="#fff">${s}</text>`
        )
        .join(''),
    u(q, st, p) {
      q('k').setAttribute(
        'transform',
        `translate(${((p.props.x - 0.5) * 32).toFixed(1)} ${((p.props.y - 0.5) * 32).toFixed(1)})`
      );
      q('cap').setAttribute('r', st.down ? 10.5 : 13);
      q('cap').setAttribute('fill', st.down ? '#f2b705' : '#454e53');
    }
  };
  V['relay-module'] = {
    d: () =>
      plug([0, 1, 2, 5, 6, 7].map(i => [i * 10, 0])) +
      '<rect x="-15" y="-113" width="100" height="109" rx="3" fill="#1f5fa8" stroke="#164679"/><rect x="-6" y="-105" width="82" height="56" rx="3" fill="#2f86c9" stroke="#1b5688"/>' +
      txt(35, -94, 'RELAY 5 V', 7) +
      // The switch inside the relay
      '<path d="M50 -49v-9M60 -49v-24M70 -49v-9" stroke="#fff" stroke-width="1.8" fill="none"/><circle cx="50" cy="-60" r="2.4" fill="#fff"/><circle cx="70" cy="-60" r="2.4" fill="#fff"/><path data-k="arm" d="M60 -73L50 -60" stroke="#f2b705" stroke-width="3" stroke-linecap="round"/><path d="M2 -78h20v14h-20zM7 -64v-14M12 -64v-14M17 -64v-14" stroke="#fff" stroke-width="1.4" fill="none"/>' +
      '<rect x="43" y="-46" width="34" height="24" rx="2" fill="#2e9b4a"/>' +
      [50, 60, 70].map(x => `<circle cx="${x}" cy="-34" r="4" fill="#c5ccce" stroke="#6d777b"/>`).join('') +
      '<circle data-k="g" cx="10" cy="-34" r="13" fill="url(#g-red)" opacity="0"/><rect data-k="led" x="6" y="-37" width="8" height="6" rx="1" fill="#e9e4cf"/>' +
      txt(24, -32, 'ON', 5.5) +
      ['5V', 'GND', 'IN', '', '', 'NC', 'COM', 'NO'].map((s, i) => (s ? txt(i * 10, -8, s, 4.4) : '')).join(''),
    u(q, st) {
      q('arm').setAttribute('d', st.on ? 'M60 -73L70 -60' : 'M60 -73L50 -60');
      q('led').setAttribute('fill', st.want ? '#ff4a3a' : '#e9e4cf');
      q('g').setAttribute('opacity', st.want ? 0.8 : 0);
    }
  };
  V.ds3231 = {
    d: () =>
      plug([0, 1, 2, 3].map(i => [i * 10, 0])) +
      '<rect x="-29" y="-113" width="88" height="109" rx="4" fill="#1f5fa8" stroke="#164679"/>' +
      [
        [-22, -106],
        [52, -106],
        [-22, -11],
        [52, -11]
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="#dfe3e2" stroke="#c9a94c"/>`)
        .join('') +
      '<circle cx="15" cy="-76" r="29" fill="#15191b"/><g data-k="b"><circle cx="15" cy="-76" r="26" fill="#d7dcdd" stroke="#8d979b"/><path d="M9 -92h12M15 -98v12" stroke="#8d979b" stroke-width="2"/><text x="15" y="-66" font-size="6" fill="#4b5559" text-anchor="middle">3 V</text></g><rect x="-13" y="-103" width="56" height="5" rx="2" fill="#c5ccce" stroke="#8d979b" stroke-width=".6"/>' +
      '<rect x="-20" y="-42" width="70" height="22" rx="2" fill="#20262a"/>' +
      txt(15, -34, 'DS3231', 5.5, '#aeb7ba') +
      '<text data-k="t" x="15" y="-24" font-size="9" fill="#fff" text-anchor="middle" class="mono"></text>' +
      ['GND', 'VCC', 'SDA', 'SCL'].map((s, i) => txt(i * 10, -8, s, 3.9)).join(''),
    u(q, st, p, P, sim) {
      q('b').setAttribute('opacity', p.props.battery ? 1 : 0);
      const t = AS.clock.text(AS.parts.get('ds3231').shown(p, P, !!sim && sim.state !== 'idle').s).slice(11);
      if (q('t').textContent !== t) q('t').textContent = t;
    }
  };
  V.ldr = {
    d: () =>
      leg(0, 0, 9) +
      leg(20, 0, 9) +
      '<circle cx="10" cy="-14" r="11.5" fill="#e9d9b4" stroke="#b79f6a"/><path d="M3 -19h14v3.3H3v3.4h14v3.3H3" stroke="#a8512a" stroke-width="1.7" fill="none"/><circle data-k="s" cx="10" cy="-14" r="11.5" fill="#101518" opacity="0"/>',
    u(q, st, p) {
      q('s').setAttribute('opacity', AS.util.clamp(0.55 - Math.log10(p.props.lux) * 0.2, 0, 0.55));
    }
  };
  V.pir = {
    d: () =>
      plug([
        [0, 0],
        [10, 0],
        [20, 0]
      ]) +
      '<rect x="-15" y="-53" width="50" height="50" rx="2" fill="#2d7d46" stroke="#1f5a32"/><circle cx="10" cy="-30" r="19.5" fill="#f5f6f4" stroke="#c5ccce"/><path d="M-9 -30h38M10 -49v38M-4 -43 24 -17M24 -43-4 -17" stroke="#d5dadb"/><circle data-k="on" cx="10" cy="-30" r="19.5" fill="#f2553f" opacity="0"/>' +
      ['5V', 'OUT', 'GND'].map((s, i) => txt(i * 10, -5.4, s, 4.4)).join(''),
    u(q, st) {
      q('on').setAttribute('opacity', st.on ? 0.55 : 0);
    }
  };
  V.dht11 = {
    d: () =>
      plug([
        [0, 0],
        [10, 0],
        [20, 0]
      ]) +
      '<rect x="-8" y="-55" width="36" height="52" rx="2" fill="#2f86c9" stroke="#1f6197"/>' +
      Array.from(
        { length: 20 },
        (_, i) =>
          `<rect x="${-3.5 + (i % 4) * 7}" y="${-50 + Math.floor(i / 4) * 7}" width="5" height="5" rx="1" fill="#1b5688"/>`
      ).join('') +
      ['OUT', '5V', 'GND'].map((s, i) => txt(i * 10, -5.4, s, 4.4)).join('')
  };
  V.sonar = {
    d: () =>
      plug([
        [0, 0],
        [10, 0],
        [20, 0],
        [30, 0]
      ]) +
      '<rect x="-69" y="-85" width="168" height="81" rx="3" fill="#1f5fa8" stroke="#164679"/>' +
      [-31, 61]
        .map(
          x =>
            `<circle cx="${x}" cy="-46" r="32" fill="#c3cacd" stroke="#8d979b" stroke-width="1.5"/><circle cx="${x}" cy="-46" r="25" fill="#50595e"/><circle cx="${x}" cy="-46" r="25" fill="url(#mesh)"/><circle cx="${x}" cy="-46" r="7" fill="#7c868b"/>`
        )
        .join('') +
      txt(15, -72, 'HC-SR04', 7) +
      '<circle data-k="p" cx="-31" cy="-46" r="28.5" fill="none" stroke="#f2b705" stroke-width="3" opacity="0"/>' +
      ['VCC', 'TRIG', 'ECHO', 'GND']
        .map(
          (s, i) => `<text transform="translate(${i * 10 + 1.7} -7) rotate(-90)" font-size="5" fill="#fff">${s}</text>`
        )
        .join(''),
    u(q, st) {
      const n = st.pings || 0,
        a = st.busy || n !== st._n ? 0.9 : 0;
      st._n = n;
      q('p').setAttribute('opacity', a);
    }
  };

  // --- Output parts ---
  V.buzzer = {
    d: () =>
      leg(0, 0, 5) +
      leg(30, 0, 5) +
      '<circle cx="15" cy="-21" r="20" fill="#24292c" stroke="#0f1213"/><circle cx="15" cy="-21" r="14" fill="none" stroke="#3b4347"/><circle cx="15" cy="-21" r="3.4" fill="#0c0e0f"/>' +
      txt(2, -27, '+', 9, '#e9eded') +
      '<g data-k="w" fill="none" stroke="#c98900" stroke-width="2" stroke-linecap="round" style="display:none"><path d="M39 -32a16 16 0 0 1 0 22M45 -38a25 25 0 0 1 0 34M-9 -32a16 16 0 0 0 0 22M-15 -38a25 25 0 0 0 0 34"/></g>',
    u(q, st) {
      q('w').style.display = st.f ? '' : 'none';
    }
  };
  V.servo = {
    d: () =>
      '<path d="M0 0V-18M10 0V-18M20 0V-18" stroke-width="4" stroke="#6b4a2f"/><path d="M10 0V-18" stroke-width="4" stroke="#d5342b"/><path d="M20 0V-18" stroke-width="4" stroke="#e8781b"/>' +
      plug([
        [0, 0],
        [10, 0],
        [20, 0]
      ]) +
      '<rect x="-24" y="-72" width="68" height="12" rx="2" fill="#2b64a8"/><circle cx="-18" cy="-66" r="3" fill="#dfe3e2"/><circle cx="38" cy="-66" r="3" fill="#dfe3e2"/><rect x="-12" y="-104" width="44" height="88" rx="4" fill="#3577c4" stroke="#24568f"/><circle cx="10" cy="-84" r="15" fill="#2b64a8"/><g data-k="h"><rect x="4" y="-90" width="54" height="12" rx="6" fill="#f3f4f1" stroke="#b9c1c4"/><circle cx="50" cy="-84" r="1.8" fill="#8d979b"/><circle cx="40" cy="-84" r="1.8" fill="#8d979b"/><circle cx="30" cy="-84" r="1.8" fill="#8d979b"/><circle cx="10" cy="-84" r="4" fill="#8d979b"/></g>' +
      `<text data-k="t" x="10" y="-26" font-size="10" fill="#fff" text-anchor="middle">90°</text>`,
    u(q, st) {
      q('h').setAttribute('transform', `rotate(${-(st.angle ?? 90)} 10 -84)`);
      q('t').textContent = Math.round(st.angle ?? 90) + '°';
    }
  };
  V.motor = {
    d: () =>
      '<path d="M0 0V-14" stroke="#d5342b" stroke-width="3"/><path d="M10 0V-14" stroke="#2b2f33" stroke-width="3"/>' +
      plug([
        [0, 0],
        [10, 0]
      ]) +
      '<rect x="-13" y="-34" width="36" height="22" rx="3" fill="#a9b2b6" stroke="#7f898d"/><circle cx="5" cy="-54" r="31" fill="#e8ebea" stroke="#b9c1c4"/><circle data-k="b" cx="5" cy="-54" r="27" fill="#e8a200" opacity="0"/><g data-k="f" fill="#e8a200" stroke="#b67e00" stroke-width=".8">' +
      [0, 120, 240]
        .map(a => `<path transform="rotate(${a} 5 -54)" d="M5 -54c-10-8-9-22 1-26 9 6 8 18-1 26z"/>`)
        .join('') +
      '</g><circle cx="5" cy="-54" r="4.5" fill="#33393d"/>',
    u(q, st) {
      const r = st.rpm || 0;
      st._a = ((st._a || 0) + Math.sign(r) * Math.min(47, Math.abs(r) / 60)) % 360;
      q('f').setAttribute('transform', `rotate(${st._a} 5 -54)`);
      q('f').setAttribute('opacity', Math.max(0.25, 1 - Math.abs(r) / 7000));
      q('b').setAttribute('opacity', Math.min(0.5, Math.abs(r) / 12000));
    }
  };
  V.battery = {
    d: p => {
      const n = +p.props.volts === 9 ? 1 : Math.round(p.props.volts / 1.5),
        w = 66 / n;
      return (
        '<path d="M0 0V-12" stroke="#d5342b" stroke-width="3"/><path d="M10 0V-12" stroke="#2b2f33" stroke-width="3"/>' +
        plug([
          [0, 0],
          [10, 0]
        ]) +
        '<rect x="-30" y="-99" width="70" height="88" rx="4" fill="#24292c"/>' +
        (+p.props.volts === 9
          ? '<rect x="-14" y="-92" width="38" height="70" rx="3" fill="#c98a1b"/><rect x="-14" y="-92" width="38" height="18" rx="3" fill="#33393d"/>'
          : Array.from(
              { length: n },
              (_, i) =>
                `<rect x="${-27 + i * w}" y="-92" width="${w - 2}" height="70" rx="3" fill="#3f8f55"/><rect x="${-27 + i * w}" y="${i % 2 ? -40 : -92}" width="${w - 2}" height="18" rx="3" fill="#c98a1b"/>`
            ).join('')) +
        txt(5, -14, p.props.volts + ' V', 8) +
        txt(-8, -3, '+', 9, '#b3261e', 'font-weight="700"') +
        txt(18, -3, '−', 9, '#4a5358', 'font-weight="700"')
      );
    }
  };
  const chip = kind => ({
    d: () => {
      const d = AS.parts.get(kind);
      return (
        d.pins
          .map(p => `<rect x="${p.x * 10 - 1.8}" y="${p.y ? 25 : -2}" width="3.6" height="7" rx=".8" fill="#aab2b5"/>`)
          .join('') +
        '<rect x="-5" y="3.5" width="80" height="23" rx="1.5" fill="#24292c"/><path d="M-5 11.5a3.5 3.5 0 0 1 0 7z" fill="#5a6468"/>' +
        txt(35, 17.2, d.chip, 6, '#dfe4e5', 'letter-spacing=".6"') +
        d.pins.map(p => txt(p.x * 10, p.y ? 24.6 : 8, p.name.replace(/^GND\d/, 'GND'), 3.1, '#aeb7ba')).join('')
      );
    }
  });
  V['74hc595'] = chip('74hc595');
  V.l293d = chip('l293d');

  V.lcd = {
    d: () =>
      plug([
        [0, 0],
        [0, 10],
        [0, 20],
        [0, 30]
      ]) +
      '<rect x="8" y="-20" width="314" height="138" rx="3" fill="#1d6a4f" stroke="#134a37"/>' +
      ['GND', 'VCC', 'SDA', 'SCL']
        .map((s, i) => `<text x="11" y="${i * 10 + 2}" font-size="5.5" fill="#fff">${s}</text>`)
        .join('') +
      [
        [18, -12],
        [312, -12],
        [18, 110],
        [312, 110]
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#dfe3e2" stroke="#c9a94c"/>`)
        .join('') +
      '<rect x="28" y="-1" width="276" height="98" rx="3" fill="#24292c"/><rect data-k="s" x="38" y="12" width="256" height="72" rx="2" fill="#33434f"/>' +
      Array.from(
        { length: 32 },
        (_, i) =>
          `<rect x="${45 + (i % 16) * 15.2}" y="${19 + (i > 15 ? 31 : 0)}" width="13.6" height="27" fill="#000" opacity=".1"/>`
      ).join('') +
      '<g data-k="t" fill="#f3f8ff" font-size="21" text-anchor="middle" class="mono">' +
      Array.from(
        { length: 32 },
        (_, i) => `<text x="${51.8 + (i % 16) * 15.2}" y="${39.5 + (i > 15 ? 31 : 0)}"></text>`
      ).join('') +
      '</g><path data-k="g" fill="#f3f8ff"/>',
    u(q, st, p, P) {
      const lit = !!(st.pow && st.light),
        key = (st.ver || 0) + '|' + lit + '|' + !!st.pow;
      if (q.k === key && q.s === st) return;
      q.k = key;
      q.s = st;
      q('s').setAttribute('fill', lit ? '#1f55d6' : '#33434f');
      q('t').setAttribute('opacity', lit ? 1 : 0.28);
      q('g').setAttribute('opacity', lit ? 1 : 0.28);
      let g = '';
      const T = q('t').children;
      for (let i = 0; i < 32; i++) {
        const c = st.ram && st.pow && st.on ? st.ram[(i > 15 ? 40 : 0) + (((i % 16) + st.shift) % 40)] : 32;
        let s = c === 223 ? '°' : c === 255 ? '█' : c > 32 && c < 127 ? String.fromCharCode(c) : '';
        if (c < 16 && st.glyphs[c & 7])
          st.glyphs[c & 7].forEach((row, y) => {
            for (let x = 0; x < 5; x++)
              if ((row >> (4 - x)) & 1)
                g += `M${45.6 + (i % 16) * 15.2 + x * 2.5} ${19.6 + (i > 15 ? 31 : 0) + y * 3.2}h2.2v2.9h-2.2z`;
          });
        if (T[i].textContent !== s) T[i].textContent = s;
      }
      q('g').setAttribute('d', g);
    }
  };
  V.oled = {
    d: () =>
      '<rect x="-55" y="-10" width="140" height="106" rx="4" fill="#1b4f8f" stroke="#143c6d"/>' +
      [
        [-47, -2],
        [77, -2],
        [-47, 88],
        [77, 88]
      ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.5" fill="#dfe3e2" stroke="#c9a94c"/>`)
        .join('') +
      plug([0, 1, 2, 3].map(i => [i * 10, 0])) +
      ['GND', 'VCC', 'SCL', 'SDA'].map((s, i) => txt(i * 10, 9.6, s, 4.2)).join('') +
      '<rect x="-52" y="13" width="134" height="69" rx="2" fill="#0b0e10" stroke="#2c3438"/>' +
      // One path for each group of 8 rows. A change of one group does not draw the others again.
      `<g data-k="px" transform="translate(-49 15.5)" fill="#bfe6ff" shape-rendering="crispEdges">${'<path/>'.repeat(8)}</g>`,
    u(q, st, p) {
      if (q.k === st.ver && q.s === st) return;
      q.k = st.ver;
      q.s = st;
      const D = AS.parts.get('oled');
      q('px').setAttribute('opacity', (0.55 + (0.45 * st.contrast) / 255).toFixed(2));
      [...q('px').children].forEach((path, g) => {
        let d = '';
        for (let y = g * 8; y < g * 8 + 8; y++)
          for (let x = 0; x < 128; x++) {
            const from = x;
            while (D.pixel(st, x, y)) x++;
            if (x > from) d += `M${from} ${y}h${x - from}v1h${from - x}z`;
          }
        if (path.d$ !== d) path.setAttribute('d', (path.d$ = d));
      });
    }
  };
  V.neopixel = {
    d: p => {
      const n = +p.props.count,
        w = 250 / n;
      return (
        plug([
          [0, 0],
          [10, 0],
          [20, 0]
        ]) +
        `<rect x="28" y="-13" width="256" height="26" rx="3" fill="#f0efe9" stroke="#c5c2b7"/>` +
        Array.from(
          { length: n },
          (_, i) =>
            `<circle data-k="g${i}" cx="${31 + w * (i + 0.5)}" r="${Math.min(22, w)}" fill="#fff" opacity="0" filter="url(#blur)"/><rect x="${31 + w * (i + 0.5) - 6}" y="-6" width="12" height="12" rx="1.5" fill="#fafafa" stroke="#aab2b5" stroke-width=".8"/><circle data-k="p${i}" cx="${31 + w * (i + 0.5)}" r="4.4" fill="#d9dcdc"/>`
        ).join('')
      );
    },
    u(q, st, p) {
      if (q.k === st.ver && q.s === st && st.px === q.x) return;
      q.k = st.ver;
      q.s = st;
      q.x = st.px;
      for (let i = 0; i < +p.props.count; i++) {
        const c = (st.px || [])[i] || [0, 0, 0],
          m = Math.max(...c),
          col = m ? `rgb(${c.map(x => Math.round((x * 255) / m)).join()})` : '#d9dcdc',
          a = Math.sqrt(m / 255);
        q('p' + i).setAttribute('fill', m ? `color-mix(in srgb, ${col} ${Math.round(25 + 75 * a)}%, #d9dcdc)` : col);
        q('g' + i).setAttribute('fill', col);
        q('g' + i).setAttribute('opacity', a * 0.7);
      }
    }
  };
  V.note = {
    d: p => {
      const [bg, edge] = {
          yellow: ['#fff3bf', '#e3c65b'],
          blue: ['#dcebfb', '#92b9e2'],
          green: ['#ddf3dd', '#93c79a'],
          red: ['#fde2dd', '#e3a298']
        }[p.props.color],
        esc = s => s.replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`),
        L = AS.wrapText(p.props.text || '', 25, 6);
      return (
        `<path d="M3 0h144a3 3 0 0 1 3 3v62l-15 15H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z" fill="${bg}" stroke="${edge}"/>` +
        `<path d="M150 65h-12a3 3 0 0 0-3 3v12z" fill="${edge}" fill-opacity=".55"/>` +
        (L.length
          ? L.map((s, i) => `<text x="8" y="${14 + i * 11.2}" font-size="9.4" fill="#2b2a22">${esc(s)}</text>`).join('')
          : '<text x="8" y="14" font-size="9.4" fill="#2b2a22" opacity=".55">Write your note</text>')
      );
    }
  };
  V.robot = {
    d: () => {
      const P = AS.parts.get('robot').pins;
      return (
        plug(P.map(p => [p.x * 10, 0])) +
        '<rect x="-8" y="6" width="156" height="168" rx="4" fill="#2f3a3f"/>' +
        P.map(
          p => `<text transform="translate(${p.x * 10 + 1.9} 11) rotate(90)" font-size="6" fill="#fff">${p.name}</text>`
        ).join('') +
        '<g transform="translate(70 104)"><rect x="-30" y="-54" width="12" height="34" rx="3" fill="#14181a"/><rect x="18" y="-54" width="12" height="34" rx="3" fill="#14181a" transform="translate(0 0)"/><rect x="-21" y="-58" width="42" height="96" rx="10" fill="#f2b705"/><rect x="-14" y="-28" width="28" height="36" rx="2" fill="#0b7a83"/><rect x="-17" y="26" width="34" height="13" rx="2" fill="#1f5fa8"/><circle cx="-8.5" cy="33" r="5.5" fill="#c3cacd"/><circle cx="8.5" cy="33" r="5.5" fill="#c3cacd"/><circle cx="0" cy="-46" r="4" fill="#8d979b"/><g fill="#f0f0ec"><circle cx="-7" cy="17" r="2"/><circle cx="0" cy="17" r="2"/><circle cx="7" cy="17" r="2"/></g></g>' +
        txt(70, 168, 'Robot car. The area shows how it drives.', 5.6, '#dfe4e5')
      );
    }
  };
  return V;
})();

// The shape of a wire: round corners, or a light curve for a wire with no corners.
AS.wirePath = function (pts) {
  // round corners, or a light curve for a wire with no corners
  if (pts.length === 2) {
    const [a, b] = pts,
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy);
    const flat = Math.abs(dy) < 1 && l > 15;
    if (!flat && (l < 45 || Math.abs(dx) < 1)) return { d: `M${a}L${b}`, pts };
    const o = flat ? -Math.sign(dx) * Math.min(12 + l * 0.2, 34) : Math.min(l * 0.09, 16),
      c = [(a[0] + b[0]) / 2 - (dy / l) * o, (a[1] + b[1]) / 2 + (dx / l) * o],
      q = [];
    for (let i = 0; i <= 12; i++) {
      const t = i / 12,
        u = 1 - t;
      q.push([u * u * a[0] + 2 * u * t * c[0] + t * t * b[0], u * u * a[1] + 2 * u * t * c[1] + t * t * b[1]]);
    }
    return { d: `M${a}Q${c} ${b}`, pts: q };
  }
  let d = 'M' + pts[0];
  for (let i = 1; i < pts.length - 1; i++) {
    const p = pts[i],
      a = pts[i - 1],
      b = pts[i + 1],
      la = Math.hypot(a[0] - p[0], a[1] - p[1]) || 1,
      lb = Math.hypot(b[0] - p[0], b[1] - p[1]) || 1,
      r = Math.min(9, la / 2, lb / 2);
    d += `L${p[0] + ((a[0] - p[0]) / la) * r} ${p[1] + ((a[1] - p[1]) / la) * r}Q${p} ${p[0] + ((b[0] - p[0]) / lb) * r} ${p[1] + ((b[1] - p[1]) / lb) * r}`;
  }
  return { d: d + 'L' + pts[pts.length - 1], pts };
};
// The shared gradients. Put this in one SVG on the page.
AS.viewDefs = () => {
  const G = {
    red: '#ff4a3a',
    yellow: '#ffcf24',
    green: '#35e06a',
    blue: '#4a90ff',
    white: '#ffffff',
    amber: '#ffb02e'
  };
  return (
    Object.entries(G)
      .map(
        ([k, c]) =>
          `<radialGradient id="g-${k}"><stop offset="0" stop-color="${c}" stop-opacity=".95"/><stop offset=".35" stop-color="${c}" stop-opacity=".45"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`
      )
      .join('') +
    '<filter id="blur" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="7"/></filter><pattern id="mesh" width="5" height="5" patternUnits="userSpaceOnUse"><path d="M0 0h5v5" fill="none" stroke="#3a4347" stroke-width=".9"/></pattern>'
  );
};
// Makes the drawing of one part. update(P, sim) shows its state.
AS.makeView = function (part) {
  const v = AS.views[part.kind],
    g = AS.svg('g', { class: 'part k-' + part.kind });
  g.innerHTML = v.d(part);
  const c = {},
    q = k => c[k] || (c[k] = g.querySelector(`[data-k="${k}"]`)),
    d = AS.parts.get(part.kind);
  let idle = null;
  return {
    g,
    part,
    update(P, sim) {
      const part = this.part;
      if (!v.u) return;
      const live = P && sim.state !== 'idle';
      if (!live && !idle) idle = d.init ? d.init(part.props) : {};
      v.u(q, live ? P.st : idle, part, P, sim);
    }
  };
};
AS.thumb = function (kind, props) {
  const p = { kind, props: props || AS.parts.defaults(kind) },
    b = AS.partBox(kind),
    m = 0.6,
    s = AS.svg('svg', {
      viewBox: [b.x - m, b.y - m, b.w + 2 * m, b.h + 2 * m].map(n => n * 10).join(' '),
      class: 'thumb',
      'aria-hidden': 'true'
    });
  const v = AS.makeView(p);
  s.append(v.g);
  v.update(null, { state: 'idle' });
  return s;
};
