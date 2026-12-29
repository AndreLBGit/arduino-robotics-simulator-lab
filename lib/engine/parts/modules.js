// Parts that move, make sound or have their own logic. lib/ui/views.js draws them.
import AS from '../../as.js';

(function () {
  const def = AS.parts.define,
    clamp = AS.util.clamp;

  def({
    kind: 'buzzer',
    name: 'Buzzer',
    category: 'Output',
    prefix: 'BZ',
    pins: [
      { name: 'P', x: 0, y: 0, label: '+' },
      { name: 'N', x: 3, y: 0, label: '−' }
    ],
    body: { x: -0.6, y: -4.2, w: 4.2, h: 4.4 },
    about: 'A passive buzzer. It makes sound when the voltage changes many times each second. Use tone().',
    init: () => ({ hi: false, last: 0, f: 0, seg: [], per: 0 }),
    els: () => [{ id: 'r', t: 'R', a: 'P', b: 'N', r: 1000 }],
    inputs: ['P', 'N'],
    input(P, api, pin, lv, t) {
      const s = P.st,
        volts = Math.abs(P.net.P.v - P.net.N.v),
        hi = volts > 1 && !!api.in('P') !== !!api.in('N');
      if (hi === s.hi) return;
      s.hi = hi;
      if (!hi) return;
      const per = t - s.last;
      s.last = t;
      if (per > 60000 || per < 20) {
        s.per = 0;
        return;
      }
      const f = 1e6 / per;
      if (s.per && Math.abs(per - s.per) / per < 0.2 && Math.abs(f - s.f) / f > 0.01) {
        s.f = f;
        s.seg.push({ t: t - per, f });
        if (s.seg.length > 400) s.seg.splice(0, 200);
      }
      s.per = per;
    },
    observe(P, api, t) {
      const s = P.st;
      if (s.f && t - s.last > Math.max(12000, 2.5e6 / s.f)) {
        s.f = 0;
        s.per = 0;
        s.seg.push({ t: s.last, f: 0 });
      }
    },
    bom: { text: 'Passive buzzer (piezo)' },
    real: ['Buy a passive buzzer. An active buzzer makes only one tone.']
  });

  def({
    kind: 'servo',
    name: 'Servo motor',
    category: 'Output',
    prefix: 'SERVO',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0, label: 'Brown wire (GND)' },
      { name: 'VCC', x: 1, y: 0, label: 'Red wire (5V)' },
      { name: 'SIG', x: 2, y: 0, label: 'Orange wire (signal)' }
    ],
    body: { x: -2.5, y: -14.5, w: 7, h: 14 },
    about: 'Turns its arm to an angle from 0 to 180 degrees. Use the Servo library.',
    init: () => ({ angle: 90, target: null, up: 0, last: -1e9, us: 0 }),
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 500 },
      { id: 's', t: 'R', a: 'SIG', b: 'GND', r: 1e6 }
    ],
    inputs: ['SIG'],
    input(P, api, pin, lv, t) {
      const s = P.st;
      if (lv) {
        s.up = t;
        return;
      }
      const w = t - s.up;
      if (w > 400 && w < 2700) {
        s.us = w;
        s.last = t;
        s.target = clamp(((w - 544) * 180) / 1856, 0, 180);
      }
    },
    tickUs: 5000,
    tick(P, api, t, us) {
      const s = P.st;
      let moving = false;
      s.on = api.powered('VCC', 'GND', 4.2);
      if (s.on && s.target !== null && t - s.last < 100000) {
        const d = s.target - s.angle,
          m = (600 * us) / 1e6;
        if (Math.abs(d) > 0.05) {
          s.angle += clamp(d, -m, m);
          moving = Math.abs(d) > 2;
        }
      }
      if (!s.on && t - s.last < 100000) api.problem('P_SERVO_POWER');
      if (moving !== s.moving) {
        s.moving = moving;
        api.change('l', { r: moving ? 25 : 500 }, t);
      }
    },
    bom: { text: 'Servo motor, SG90' },
    real: ['Two or more servos need their own 5 V supply. Connect the GND of the supply to the GND of the Uno.']
  });

  const MOTOR = { R: 8, k: 0.0047, b: 3.5e-7, J: 5e-7, fan: 1.2e-9 };
  def({
    kind: 'motor',
    name: 'DC motor',
    category: 'Output',
    prefix: 'M',
    free: true,
    pins: [
      { name: 'A', x: 0, y: 0, label: 'Wire A' },
      { name: 'B', x: 1, y: 0, label: 'Wire B' }
    ],
    body: { x: -2.5, y: -9, w: 6, h: 8.5 },
    about:
      'A motor with a small fan. It turns when current flows. A pin of the Uno cannot supply this current. Use a transistor or a motor driver.',
    init: () => ({ w: 0, ang: 0, rpm: 0 }),
    els: (p, st) => [{ id: 'm', t: 'V', a: 'A', b: 'B', v: +(MOTOR.k * st.w).toFixed(2), r: MOTOR.R }],
    tickUs: 2000,
    tick(P, api, t, us) {
      const s = P.st,
        i = -api.avg('m', 'tick'),
        dt = us / 1e6;
      s.i = i;
      let tq = MOTOR.k * i - MOTOR.b * s.w - MOTOR.fan * s.w * Math.abs(s.w);
      const fr = 2.2e-5;
      if (Math.abs(s.w) < 1 && Math.abs(tq) < fr) {
        s.w = 0;
        tq = 0;
      } else tq -= fr * Math.sign(s.w || tq);
      s.w += (dt * tq) / MOTOR.J;
      s.ang += s.w * dt;
      s.rpm = (s.w * 60) / (2 * Math.PI);
      const v = Math.round(MOTOR.k * s.w * 50) / 50;
      if (v !== P.el.m.v) api.change('m', { v }, t);
    },
    bom: { text: 'DC motor, 3 V to 6 V' },
    real: ['Do not take the motor current from the 5V pin. Use a battery.']
  });

  def({
    kind: 'battery',
    name: 'Battery',
    category: 'Basic',
    prefix: 'BAT',
    free: true,
    pins: [
      { name: 'P', x: 0, y: 0, label: 'Red wire (+)' },
      { name: 'N', x: 1, y: 0, label: 'Black wire (−)' }
    ],
    body: { x: -3, y: -10, w: 7, h: 9.5 },
    props: { volts: { type: 'enum', values: ['6', '9', '4.5', '3'], def: '6', label: 'Voltage', unit: 'V' } },
    about: 'Power for motors. Always connect its − side to GND of the Uno.',
    els: p => [{ id: 'v', t: 'V', a: 'P', b: 'N', v: +p.volts, r: +p.volts === 9 ? 2 : 0.6 }],
    observe(P, api) {
      P.st.i = api.avg('v');
      if (P.st.i > 2) api.problem('P_BAT_SHORT');
    },
    bom: p => ({
      text:
        p.volts === '9' ? 'Battery, 9 V, with clip' : `Battery holder, ${Math.round(p.volts / 1.5)} x AA (${p.volts} V)`
    })
  });

  // --- 74HC595 shift register ---
  const dip = (topNames, bottomNames) => [
    ...topNames.map((n, i) => ({ name: n, x: i, y: 0 })),
    ...bottomNames.map((n, i) => ({ name: n, x: i, y: 3 }))
  ];
  const Q = ['Q0', 'Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7'];
  def({
    kind: '74hc595',
    name: 'Shift register',
    category: 'Chip',
    prefix: 'IC',
    chip: '74HC595',
    pins: dip(
      ['VCC', 'Q0', 'SER', 'OE', 'RCLK', 'SRCLK', 'MR', 'Q7S'],
      ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'GND']
    ),
    body: { x: -0.5, y: 0.3, w: 8, h: 2.4 },
    about:
      '74HC595. It gives you 8 outputs from 3 Uno pins. SER is data, SRCLK is clock, RCLK is latch. Connect OE to GND and MR to 5V.',
    init: () => ({ sr: 0, out: 0 }),
    els: () => [
      ...[...Q, 'Q7S'].map(q => ({ id: q, t: 'V', a: q, b: 'GND', v: 0, r: Infinity, code: 0, keyed: true })),
      ...['SER', 'OE', 'RCLK', 'SRCLK', 'MR'].map(n => ({ id: 'l' + n, t: 'R', a: n, b: 'GND', r: 1e7 }))
    ],
    inputs: ['SER', 'OE', 'RCLK', 'SRCLK', 'MR'],
    input(P, api, pin, lv, t) {
      const s = P.st,
        on = api.powered('VCC', 'GND', 2.5);
      if (on && api.in('MR') === 0) s.sr = 0;
      else if (on && pin === 'SRCLK' && lv) s.sr = ((s.sr << 1) | api.in('SER')) & 255;
      if (on && pin === 'RCLK' && lv) s.out = s.sr;
      P.def.drive(P, api, t);
    },
    drive(P, api, t) {
      const s = P.st,
        on = api.powered('VCC', 'GND', 2.5),
        en = on && !api.in('OE') && !api.floating('OE');
      for (let i = 0; i < 8; i++) api.out(Q[i], en ? (s.out >> i) & 1 : null, t, 5, 40);
      api.out('Q7S', on ? s.sr >> 7 : null, t, 5, 40);
    },
    apply(P, api, t) {
      P.def.drive(P, api, t);
    },
    observe(P, api, t) {
      P.def.drive(P, api, t);
      if (api.powered('VCC', 'GND', 2.5)) {
        if (api.floating('OE')) api.problem('P_IC_PIN', { pinName: 'OE', to: 'GND' });
        if (api.floating('MR')) api.problem('P_IC_PIN', { pinName: 'MR', to: '5V' });
      }
    },
    bom: { text: 'Shift register, 74HC595 (DIP-16)' },
    real: ['The small notch on the chip shows the end with pin 1 and pin 16.']
  });

  def({
    kind: 'l293d',
    name: 'Motor driver',
    category: 'Chip',
    prefix: 'IC',
    chip: 'L293D',
    pins: dip(
      ['VCC', 'IN4', 'OUT4', 'GND3', 'GND4', 'OUT3', 'IN3', 'EN34'],
      ['EN12', 'IN1', 'OUT1', 'GND', 'GND2', 'OUT2', 'IN2', 'VS']
    ),
    body: { x: -0.5, y: 0.3, w: 8, h: 2.4 },
    internal: () => [
      ['GND', 'GND2'],
      ['GND', 'GND3'],
      ['GND', 'GND4']
    ],
    about:
      'L293D. It drives two motors in both directions. VS is the motor battery. VCC is 5V. EN turns a motor on. IN1 and IN2 set the direction.',
    els: () => [
      ...[1, 2, 3, 4].map(i => ({
        id: 'O' + i,
        t: 'V',
        a: 'OUT' + i,
        b: 'GND',
        v: 0,
        r: Infinity,
        code: 0,
        keyed: true
      })),
      ...['EN12', 'IN1', 'IN2', 'EN34', 'IN3', 'IN4'].map(n => ({ id: 'l' + n, t: 'R', a: n, b: 'GND', r: 1e5 })),
      { id: 'lv', t: 'R', a: 'VS', b: 'GND', r: 1e4 }
    ],
    inputs: ['EN12', 'IN1', 'IN2', 'EN34', 'IN3', 'IN4'],
    input(P, api, pin, lv, t) {
      P.def.drive(P, api, t);
    },
    drive(P, api, t) {
      const on = api.powered('VCC', 'GND', 4) && !api.floating('VS') && P.net.VS.v - P.net.GND.v > 2.5,
        vh = Math.round((P.net.VS.v - 1.4) * 10) / 10;
      for (let i = 1; i <= 4; i++)
        api.out('O' + i, on && api.in(i < 3 ? 'EN12' : 'EN34') ? api.in('IN' + i) : null, t, vh, 3);
    },
    apply(P, api, t) {
      P.def.drive(P, api, t);
    },
    observe(P, api, t) {
      P.def.drive(P, api, t);
    },
    bom: { text: 'Motor driver, L293D (DIP-16)' },
    real: ['The small notch on the chip shows the end with pin 1 and pin 16.']
  });

  // --- LCD 16x2 with I2C ---
  def({
    kind: 'lcd',
    name: 'LCD 16x2 (I2C)',
    category: 'Output',
    prefix: 'LCD',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'VCC', x: 0, y: 1 },
      { name: 'SDA', x: 0, y: 2, label: 'SDA (to A4)' },
      { name: 'SCL', x: 0, y: 3, label: 'SCL (to A5)' }
    ],
    body: { x: 1, y: -2, w: 31, h: 14 },
    props: { addr: { type: 'enum', values: ['0x27', '0x3F'], def: '0x27', label: 'I2C address' } },
    about: 'Shows two lines of 16 characters. It needs only two signal wires: SDA and SCL.',
    init: () => ({
      ram: new Uint8Array(80).fill(32),
      c: 0,
      r: 0,
      light: false,
      ready: false,
      on: true,
      line: false,
      blink: false,
      shift: 0,
      glyphs: {},
      ver: 0
    }),
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 2500 },
      { id: 'u1', t: 'R', a: 'SDA', b: 'VCC', r: 4700 },
      { id: 'u2', t: 'R', a: 'SCL', b: 'VCC', r: 4700 }
    ],
    i2c: {
      addr: p => parseInt(p.addr, 16),
      lcd(P, name, a, b) {
        const s = P.st;
        s.ver++;
        if (name === 'init') {
          s.ram.fill(32);
          s.c = s.r = s.shift = 0;
          s.ready = true;
          s.on = true;
        } else if (name === 'light') {
          s.light = !!a;
          P.api.change('l', { r: a ? 220 : 2500 });
        } else if (name === 'clear') {
          s.ram.fill(32);
          s.c = s.r = s.shift = 0;
        } else if (name === 'home') {
          s.c = s.r = s.shift = 0;
        } else if (name === 'cursor') {
          s.c = clamp(a, 0, 39);
          s.r = clamp(b, 0, 1);
        } else if (name === 'char') {
          if (s.ready) s.ram[s.r * 40 + s.c] = a;
          if (++s.c >= 40) {
            s.c = 0;
            s.r ^= 1;
          }
        } else if (name === 'line') s.line = !!a;
        else if (name === 'blink') s.blink = !!a;
        else if (name === 'on') s.on = !!a;
        else if (name === 'scroll') s.shift = (s.shift + a + 40) % 40;
        else if (name === 'glyph') s.glyphs[a] = b;
      }
    },
    row(P, r) {
      let o = '';
      for (let i = 0; i < 16; i++) {
        const c = P.st.ram[r * 40 + ((i + P.st.shift) % 40)];
        o += c === 223 ? '°' : c < 8 ? '\u25a0' : c < 32 || c > 126 ? ' ' : String.fromCharCode(c);
      }
      return o;
    },
    observe(P, api, t) {
      P.st.pow = api.powered();
      if (P.st.pow && P.st.ready && !P.st.light) {
        P.st.dark = (P.st.dark || 0) + 1;
        if (P.st.dark > 60) api.problem('P_LCD_DARK');
      } else P.st.dark = 0;
    },
    bom: { text: 'LCD 16x2 with I2C module' },
    real: [
      'Turn the small blue screw on the back of the LCD if you see no text. It sets the contrast.',
      'The I2C address of the LCD is 0x27 or 0x3F.'
    ]
  });

  def({
    kind: 'neopixel',
    name: 'NeoPixel strip',
    category: 'Output',
    prefix: 'NEO',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'DIN', x: 1, y: 0, label: 'Data in' },
      { name: 'VCC', x: 2, y: 0, label: '5V' }
    ],
    body: { x: 3, y: -1.6, w: 25, h: 3.2 },
    props: { count: { type: 'enum', values: ['8', '12', '16'], def: '8', label: 'Pixels' } },
    about: 'A row of color LEDs with one data wire. Use the Adafruit_NeoPixel library.',
    init: () => ({ px: [], ver: 0 }),
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 1000 },
      { id: 'd', t: 'R', a: 'DIN', b: 'GND', r: 1e6 }
    ],
    show(P, colors) {
      const n = +P.props.count;
      P.st.px = colors.slice(0, n);
      P.st.ver++;
      let ma = n;
      for (const c of P.st.px) ma += ((c[0] + c[1] + c[2]) * 20) / 255;
      P.api.change('l', { r: Math.round(5000 / ma) });
    },
    observe(P, api) {
      if (!api.powered()) P.st.px = [];
    },
    bom: p => ({ text: `NeoPixel strip (WS2812B), ${p.count} pixels` }),
    real: [
      'Put a 330 Ω resistor in the data wire of a real strip.',
      'Each pixel can use 60 mA. Use a separate 5 V supply for long strips.'
    ]
  });
})();
