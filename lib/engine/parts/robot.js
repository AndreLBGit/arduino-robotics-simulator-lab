// The robot car and the area where it drives.
import AS from '../../as.js';

AS.world = (function () {
  const W = 2.0,
    H = 1.5;
  const MAPS = {
    empty: { name: 'Empty room', boxes: [], line: null, start: { x: 0.35, y: 0.75, deg: 0 } },
    obstacles: {
      name: 'Room with boxes',
      boxes: [
        { x: 0.85, y: 0.25, w: 0.28, h: 0.22 },
        { x: 1.4, y: 0.95, w: 0.25, h: 0.25 },
        { x: 0.6, y: 1.02, w: 0.3, h: 0.18 }
      ],
      line: null,
      start: { x: 0.3, y: 0.7, deg: 0 }
    },
    line: {
      name: 'Line track',
      boxes: [],
      line: { cx: 1.0, cy: 0.75, hw: 0.3, r: 0.42, w: 0.02 },
      start: { x: 0.92, y: 0.33, deg: 0 }
    },
    lineBox: {
      name: 'Line track with a box',
      boxes: [{ x: 0.92, y: 1.1, w: 0.14, h: 0.14 }],
      line: { cx: 1.0, cy: 0.75, hw: 0.3, r: 0.42, w: 0.02 },
      start: { x: 0.92, y: 0.33, deg: 0 }
    },
    // Straight lines with three side paths. A shelf is at the end of each side path.
    warehouse: {
      name: 'Warehouse',
      boxes: [
        { x: 0.55, y: 0, w: 0.2, h: 0.1 },
        { x: 0.95, y: 0, w: 0.2, h: 0.1 },
        { x: 1.35, y: 0, w: 0.2, h: 0.1 }
      ],
      line: {
        w: 0.02,
        segs: [
          [0.15, 1.0, 1.75, 1.0],
          [0.65, 1.05, 0.65, 0.3],
          [1.05, 1.05, 1.05, 0.3],
          [1.45, 1.05, 1.45, 0.3]
        ]
      },
      start: { x: 0.2, y: 1.0, deg: 0 }
    },
    // The areas of the challenges. goal: the place where the robot must stop or arrive. dirt: the robot cleans the floor.
    park: {
      name: 'Parking place',
      boxes: [
        { x: 1.6, y: 0.18, w: 0.3, h: 0.3 },
        { x: 1.6, y: 1.02, w: 0.3, h: 0.3 }
      ],
      line: null,
      goal: { x: 1.58, y: 0.53, w: 0.34, h: 0.44 },
      start: { x: 0.25, y: 0.75, deg: 0 }
    },
    track: {
      name: 'Race track',
      boxes: [],
      line: { cx: 1.0, cy: 0.75, w: 0.02, pts: loop(1.0, 0.75) },
      start: { x: 0.867, y: 0.299, deg: 14 }
    },
    maze: {
      name: 'Maze',
      boxes: [
        { x: 0.64, y: 0, w: 0.04, h: 0.95 },
        { x: 1.32, y: 0.55, w: 0.04, h: 0.95 }
      ],
      line: null,
      goal: { x: 1.36, y: 1.1, w: 0.64, h: 0.4 },
      start: { x: 0.32, y: 0.25, deg: 90 }
    },
    maze2: {
      name: 'Second maze',
      boxes: [
        { x: 0.64, y: 0.55, w: 0.04, h: 0.95 },
        { x: 1.32, y: 0, w: 0.04, h: 0.95 }
      ],
      line: null,
      goal: { x: 1.36, y: 0, w: 0.64, h: 0.4 },
      start: { x: 0.32, y: 1.2, deg: -90 }
    },
    dirt: {
      name: 'Room with a dirty floor',
      boxes: [
        { x: 0.75, y: 0.3, w: 0.3, h: 0.22 },
        { x: 1.35, y: 0.95, w: 0.25, h: 0.25 }
      ],
      line: null,
      dirt: true,
      start: { x: 0.3, y: 1.1, deg: 0 }
    }
  };
  // A closed track with curves to the left and to the right.
  function loop(cx, cy) {
    return Array.from({ length: 120 }, (_, i) => {
      const a = (i / 120) * 2 * Math.PI,
        r = 1 + 0.15 * Math.cos(3 * a + 0.5);
      return [cx + 0.66 * r * Math.cos(a), cy + 0.45 * r * Math.sin(a)];
    });
  }
  // The floor has squares of 10 cm. The robot must clean each square that is not under a box.
  const CELL = 0.1;
  function cells(map) {
    const out = [];
    for (let y = CELL / 2; y < H; y += CELL)
      for (let x = CELL / 2; x < W; x += CELL)
        if (!map.boxes.some(b => x > b.x && x < b.x + b.w && y > b.y && y < b.y + b.h)) out.push([x, y]);
    return out;
  }
  // Distance from a point to the center of the track: a list of points, a list of straight lines, or two straight lines and two half circles.
  function lineDist(l, x, y) {
    if (l.pts || l.segs) {
      let d = Infinity;
      for (let i = 0, n = (l.pts || l.segs).length; i < n; i++) {
        const [ax, ay, bx, by] = l.segs ? l.segs[i] : [...l.pts[i], ...l.pts[(i + 1) % n]],
          ux = bx - ax,
          uy = by - ay,
          k = AS.util.clamp(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy), 0, 1);
        d = Math.min(d, Math.hypot(x - ax - k * ux, y - ay - k * uy));
      }
      return d;
    }
    const dx = x - l.cx,
      dy = y - l.cy,
      ex = Math.max(0, Math.abs(dx) - l.hw);
    return Math.abs(Math.hypot(ex, dy) - l.r);
  }
  // Distance from a point to the nearest wall or box, in one direction.
  function ray(map, x, y, a) {
    const c = Math.cos(a),
      s = Math.sin(a);
    let d = Infinity;
    if (c > 0) d = Math.min(d, (W - x) / c);
    else if (c < 0) d = Math.min(d, -x / c);
    if (s > 0) d = Math.min(d, (H - y) / s);
    else if (s < 0) d = Math.min(d, -y / s);
    for (const b of map.boxes) {
      let t0 = 0,
        t1 = Infinity;
      for (const [p, v, lo, hi] of [
        [x, c, b.x, b.x + b.w],
        [y, s, b.y, b.y + b.h]
      ]) {
        if (Math.abs(v) < 1e-9) {
          if (p < lo || p > hi) {
            t0 = 1;
            t1 = 0;
          }
        } else {
          let a0 = (lo - p) / v,
            a1 = (hi - p) / v;
          if (a0 > a1) [a0, a1] = [a1, a0];
          t0 = Math.max(t0, a0);
          t1 = Math.min(t1, a1);
        }
      }
      if (t0 <= t1 && t1 > 0) d = Math.min(d, t0);
    }
    return d;
  }
  // The picture of an area, in centimeters.
  function svg(map) {
    const m = MAPS[map],
      l = m.line,
      r = (b, c, more = '') =>
        `<rect class="${c}" x="${b.x * 100}" y="${b.y * 100}" width="${b.w * 100}" height="${b.h * 100}"${more}/>`;
    let h =
      '<rect x="-2" y="-2" width="204" height="154" rx="3" class="wall"/><rect width="200" height="150" class="floor"/>';
    if (m.dirt)
      h += `<path class="dirt" d="${cells(m)
        .map(([x, y], i) => `M${x * 100 - 2 + (i % 3)} ${y * 100 - 1 + (i % 4)}h.01m3 2h.01m-4 1h.01`)
        .join('')}"/>`;
    h += `<path class="gridl" d="${[25, 50, 75, 100, 125, 150, 175].map(x => `M${x} 0v150`).join('')}${[25, 50, 75, 100, 125].map(y => `M0 ${y}h200`).join('')}"/><path class="clean" data-k="clean"/>`;
    if (m.goal) h += r(m.goal, 'goal');
    if (l && l.pts)
      h += `<path class="track" d="M${l.pts.map(([x, y]) => (x * 100).toFixed(1) + ' ' + (y * 100).toFixed(1)).join('L')}z"/>`;
    else if (l && l.segs)
      h += `<path class="track" d="${l.segs.map(([a, b, c, d]) => `M${a * 100} ${b * 100}L${c * 100} ${d * 100}`).join('')}"/>`;
    else if (l) {
      const a = (l.cx - l.hw) * 100,
        b = (l.cx + l.hw) * 100,
        y0 = (l.cy - l.r) * 100,
        y1 = (l.cy + l.r) * 100,
        q = l.r * 100;
      h += `<path class="track" d="M${a} ${y0}H${b}A${q} ${q} 0 0 1 ${b} ${y1}H${a}A${q} ${q} 0 0 1 ${a} ${y0}z"/>`;
    }
    for (const b of m.boxes) h += r(b, 'box', ' rx="1.5"');
    return h;
  }
  // The robot from above. 1 unit = 1 cm. It looks to the right.
  const car =
    '<rect x="-6" y="-8.6" width="9" height="3.6" rx="1" class="wheel"/><rect x="-6" y="5" width="9" height="3.6" rx="1" class="wheel"/><rect x="-8.5" y="-5" width="16.5" height="10" rx="3" class="car"/><rect x="-5" y="-3" width="7" height="6" rx=".6" fill="#0b7a83"/><rect x="5.6" y="-4" width="2.6" height="8" rx=".8" fill="#1f5fa8"/><circle data-k="l0" cx="7.6" cy="-1.6" r=".8"/><circle data-k="l1" cx="7.6" cy="0" r=".8"/><circle data-k="l2" cx="7.6" cy="1.6" r=".8"/>';
  return { car, W, H, CELL, MAPS, lineDist, ray, cells, svg };
})();

(function () {
  const BODY = 0.09,
    TRACK = 0.13,
    SENSOR = 0.08,
    STEP = 0.005; // The wheel encoder changes its level after each 5 mm.
  AS.robotSize = { BODY, TRACK, SENSOR, STEP };
  const LS = [-0.016, 0, 0.016];
  const names = [
    '5V',
    'GND',
    'ENA',
    'IN1',
    'IN2',
    'IN3',
    'IN4',
    'ENB',
    'TRIG',
    'ECHO',
    'LEFT',
    'MID',
    'RIGHT',
    'ENCL',
    'ENCR'
  ];
  const label = {
    '5V': 'Sensor power',
    ENA: 'Left motor speed (PWM)',
    IN1: 'Left motor forward',
    IN2: 'Left motor back',
    IN3: 'Right motor forward',
    IN4: 'Right motor back',
    ENB: 'Right motor speed (PWM)',
    TRIG: 'Distance sensor trigger',
    ECHO: 'Distance sensor echo',
    LEFT: 'Left line sensor',
    MID: 'Middle line sensor',
    RIGHT: 'Right line sensor',
    ENCL: 'Left wheel encoder',
    ENCR: 'Right wheel encoder'
  };
  function place(st, map) {
    const s = AS.world.MAPS[map].start;
    Object.assign(st, {
      map,
      x: s.x,
      y: s.y,
      a: (s.deg * Math.PI) / 180,
      vl: 0,
      vr: 0,
      wl: 0,
      wr: 0,
      path: 0,
      bumps: 0,
      hit: false,
      trail: [],
      turned: 0,
      off: 0,
      lap: 0,
      prog: 0,
      ang0: null,
      dirt: AS.world.MAPS[map].dirt ? AS.world.cells(AS.world.MAPS[map]) : null,
      clean: []
    });
    return st;
  }
  AS.parts.define({
    kind: 'robot',
    name: 'Robot car',
    category: 'Robot',
    prefix: 'BOT',
    free: true,
    single: true,
    pins: names.map((n, i) => ({ name: n, x: i, y: 0, label: label[n] })),
    body: { x: -1, y: 0.8, w: 16, h: 17 },
    props: {
      map: {
        type: 'enum',
        values: Object.keys(AS.world.MAPS),
        def: 'empty',
        label: 'Area',
        names: Object.fromEntries(Object.entries(AS.world.MAPS).map(([k, v]) => [k, v.name]))
      },
      uneven: { type: 'bool', def: true, label: 'Small difference between the motors' }
    },
    about:
      'A car with two motors, a motor driver, a distance sensor, three line sensors and two wheel encoders. It has its own motor battery. A line sensor gives HIGH on black.',
    init: p => place({ hl: 0, hr: 0, busy: false, up: 0, pings: 0, tl: 0 }, p.map || 'empty'),
    els: () => [
      ...['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB', 'TRIG'].map(n => ({ id: 'l' + n, t: 'R', a: n, b: 'GND', r: 1e5 })),
      ...['ECHO', 'LEFT', 'MID', 'RIGHT', 'ENCL', 'ENCR'].map(n => ({
        id: n,
        t: 'V',
        a: n,
        b: 'GND',
        v: 0,
        r: Infinity,
        code: 0,
        keyed: true
      })),
      { id: 'p', t: 'R', a: '5V', b: 'GND', r: 80 }
    ],
    inputs: ['ENA', 'IN1', 'IN2', 'IN3', 'IN4', 'ENB', 'TRIG'],
    // Adds up the time that each motor gets power. PWM then gives an average.
    sum(P, t) {
      const s = P.st,
        l = P.lv,
        dt = t - (s.tl || 0);
      if (dt > 0) {
        s.hl += dt * s.dl0;
        s.hr += dt * s.dr0;
        s.tl = t;
      }
      s.dl0 = l.ENA ? l.IN1 - l.IN2 : 0;
      s.dr0 = l.ENB ? l.IN3 - l.IN4 : 0;
    },
    setup(P) {
      const s = P.st;
      if (s.dl0 === undefined) s.dl0 = s.dr0 = 0;
    },
    input(P, api, pin, lv, t) {
      P.def.sum(P, t);
      if (pin === 'TRIG') AS.sonarInput(P, api, lv, t, 'ECHO', () => P.def.dist(P));
    },
    dist(P) {
      const s = P.st,
        m = AS.world.MAPS[s.map],
        x = s.x + Math.cos(s.a) * BODY,
        y = s.y + Math.sin(s.a) * BODY;
      let d = Infinity;
      for (const k of [-0.26, -0.13, 0, 0.13, 0.26]) d = Math.min(d, AS.world.ray(m, x, y, s.a + k));
      return d * 100;
    },
    apply(P, api, t) {
      if (P.st.map !== P.props.map) place(P.st, P.props.map);
      if (api.powered('5V'))
        for (const n of ['ECHO', 'LEFT', 'MID', 'RIGHT', 'ENCL', 'ENCR']) if (P.el[n].code === 0) api.out(n, 0, t);
    },
    reset(P) {
      place(P.st, P.props.map);
    },
    // Adds the travel d of one wheel. The encoder changes its level at the exact time of each step.
    // Each change comes one tick late, because the model knows the travel only at the end of a tick.
    wheel(P, api, pin, k, d, t, us, on) {
      const s = P.st,
        a = s[k],
        n = Math.floor(a / STEP),
        b = (s[k] = a + d),
        q = Math.floor(b / STEP);
      if (!on) return api.out(pin, null, t);
      if (q === n) {
        if (P.el[pin].code === 0) api.out(pin, n % 2 === 1, t, 5, 100);
        return;
      }
      api.at(t + ((q * STEP - a) / d) * us, x => api.out(pin, q % 2 === 1, x, 5, 100));
    },
    tickUs: 5000,
    tick(P, api, t, us) {
      const s = P.st,
        dt = us / 1e6,
        m = AS.world.MAPS[s.map];
      P.def.sum(P, t);
      const dl = s.hl / us,
        dr = s.hr / us;
      s.hl = s.hr = 0;
      const goal = d => {
        const v = Math.abs(d) * 5.6;
        return v < 1.6 ? 0 : Math.sign(d) * 0.13 * (v - 1.6);
      };
      const lag = (v, g, en) => v + (g - v) * Math.min(1, dt / (g === 0 ? (en ? 0.05 : 0.2) : 0.12));
      s.vl = lag(s.vl, goal(dl), P.lv.ENA);
      s.vr = lag(s.vr, goal(dr) * (P.props.uneven === false ? 1 : 0.97), P.lv.ENB);
      const on = api.powered('5V');
      P.def.wheel(P, api, 'ENCL', 'wl', Math.abs(s.vl) * dt, t, us, on);
      P.def.wheel(P, api, 'ENCR', 'wr', Math.abs(s.vr) * dt, t, us, on);
      const v = (s.vl + s.vr) / 2,
        w = (s.vl - s.vr) / TRACK; // y goes down on the screen, so a faster left wheel turns clockwise
      let nx = s.x + Math.cos(s.a) * v * dt,
        ny = s.y + Math.sin(s.a) * v * dt;
      s.a += w * dt;
      s.turned += w * dt;
      let hit = false;
      const cx = AS.util.clamp(nx, BODY, AS.world.W - BODY),
        cy = AS.util.clamp(ny, BODY, AS.world.H - BODY);
      if (cx !== nx || cy !== ny) hit = true;
      nx = cx;
      ny = cy;
      for (const b of m.boxes) {
        const px = AS.util.clamp(nx, b.x, b.x + b.w),
          py = AS.util.clamp(ny, b.y, b.y + b.h),
          dx = nx - px,
          dy = ny - py,
          d = Math.hypot(dx, dy);
        if (d < BODY) {
          hit = true;
          if (d > 1e-6) {
            nx = px + (dx / d) * BODY;
            ny = py + (dy / d) * BODY;
          }
        }
      }
      if (hit && !s.hit && Math.abs(v) > 0.02) s.bumps++;
      s.hit = hit;
      s.path += Math.hypot(nx - s.x, ny - s.y);
      s.x = nx;
      s.y = ny;
      s.v = v;
      if (s.dirt)
        s.dirt = s.dirt.filter(c => {
          const far =
            Math.abs(c[0] - nx) > BODY || Math.abs(c[1] - ny) > BODY || Math.hypot(c[0] - nx, c[1] - ny) > BODY;
          if (!far) s.clean.push(c);
          return far;
        });
      const T = s.trail,
        q = T.length;
      if (!q || Math.hypot(T[q - 2] - nx, T[q - 1] - ny) > 0.012) {
        T.push(nx, ny);
        if (T.length > 1600) T.splice(0, 400);
      }
      // Sensors
      ['LEFT', 'MID', 'RIGHT'].forEach((n, i) => {
        const c = Math.cos(s.a),
          si = Math.sin(s.a),
          x = s.x + c * SENSOR - si * LS[i],
          y = s.y + si * SENSOR + c * LS[i];
        const black = m.line ? AS.world.lineDist(m.line, x, y) < m.line.w / 2 : false;
        s[n] = black;
        api.out(n, on ? black : null, t, 5, 100);
      });
      if (!on) api.out('ECHO', null, t);
      else if (P.el.ECHO.code === 0) api.out('ECHO', 0, t);
      if (m.line) {
        const d = AS.world.lineDist(m.line, s.x + Math.cos(s.a) * SENSOR, s.y + Math.sin(s.a) * SENSOR);
        if (d > 0.03) s.off += dt * 1000;
        const an = m.line.cx === undefined ? null : Math.atan2(s.y - m.line.cy, s.x - m.line.cx);
        if (an !== null && s.ang0 !== null) {
          let da = an - s.ang0;
          if (da > Math.PI) da -= 2 * Math.PI;
          if (da < -Math.PI) da += 2 * Math.PI;
          s.prog += da;
        }
        s.ang0 = an;
        s.lap = Math.floor(Math.abs(s.prog) / (2 * Math.PI) + 0.01);
      }
    },
    bom: {
      text: 'Robot car kit with 2 motors, L298N motor driver, HC-SR04, 3 line sensors and 2 wheel encoders',
      extra: ['Battery holder, 6 x AA or 2 x 18650']
    },
    real: [
      'Set the motor battery on the driver board. Connect the GND of the battery, the driver and the Uno together.',
      'If a wheel turns the wrong way, exchange its two motor wires.',
      'Some line sensors give LOW on black. Test them with Serial first.',
      'A wheel encoder is a disc with 20 slots and a light sensor. Its signal changes 40 times for one turn of the wheel.'
    ]
  });
})();
