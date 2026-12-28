// Parts of the usual starter kits: joystick, relay module, keypad, stepper motor, clock, and IR receiver with remote control. lib/ui/views.js draws them.
import AS from '../../as.js';

(function () {
  const def = AS.parts.define,
    clamp = AS.util.clamp;

  // --- Joystick: two potentiometers of 10 kΩ and a switch to GND ---
  const TRACK = 1e4,
    ohm = v => 1 + TRACK * clamp(+v, 0, 1);
  def({
    kind: 'joystick',
    name: 'Joystick',
    category: 'Input',
    prefix: 'JOY',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'VCC', x: 1, y: 0, label: '+5V' },
      { name: 'VRX', x: 2, y: 0, label: 'VRX (left and right)' },
      { name: 'VRY', x: 3, y: 0, label: 'VRY (up and down)' },
      { name: 'SW', x: 4, y: 0, label: 'SW (switch)' }
    ],
    body: { x: -3, y: -11.4, w: 10, h: 11 },
    // The middle of the stick, and the path from the middle to the end. The work area uses them for the mouse.
    stick: { x: 2, y: -6.6, r: 2.6 },
    props: {
      x: { type: 'range', def: 0.5, min: 0, max: 1, label: 'Left and right' },
      y: { type: 'range', def: 0.5, min: 0, max: 1, label: 'Up and down' }
    },
    controls: [{ type: 'button', act: 'push', label: 'Push the stick' }],
    about: 'Gives two voltages: one for left and right, one for up and down. Push the stick to close its switch.',
    init: () => ({ down: false }),
    els: (p, st) => [
      { id: 'xa', t: 'R', a: 'GND', b: 'VRX', r: ohm(p.x) },
      { id: 'xb', t: 'R', a: 'VRX', b: 'VCC', r: ohm(1 - p.x) },
      { id: 'ya', t: 'R', a: 'GND', b: 'VRY', r: ohm(p.y) },
      { id: 'yb', t: 'R', a: 'VRY', b: 'VCC', r: ohm(1 - p.y) },
      { id: 's', t: 'SW', a: 'SW', b: 'GND', closed: st.down }
    ],
    apply(P, api, t) {
      for (const k of ['x', 'y']) {
        api.change(k + 'a', { r: ohm(P.props[k]) }, t);
        api.change(k + 'b', { r: ohm(1 - P.props[k]) }, t);
      }
    },
    act(P, api, name, t) {
      const token = (P.st.tok = {});
      P.st.down = true;
      api.change('s', { closed: true }, t);
      api.at(t + 250000, (x, Q, a) => {
        if (Q.st.tok !== token) return;
        Q.st.down = false;
        a.change('s', { closed: false }, x);
      });
    },
    bom: { text: 'Joystick module, KY-023' },
    real: [
      'The switch of a joystick needs a pull-up. Use pinMode(pin, INPUT_PULLUP).',
      'The middle is not exactly 512 on a real joystick. Do not react to small changes near the middle.',
      'If up and down are exchanged, turn the joystick or change the direction in the sketch.'
    ]
  });

  // --- Relay module: a transistor, a coil and a change-over contact ---
  def({
    kind: 'relay-module',
    name: 'Relay module',
    category: 'Output',
    prefix: 'RELAY',
    free: true,
    pins: [
      { name: 'VCC', x: 0, y: 0, label: '5V' },
      { name: 'GND', x: 1, y: 0 },
      { name: 'IN', x: 2, y: 0, label: 'Signal' },
      { name: 'NC', x: 5, y: 0, label: 'NC (closed when off)' },
      { name: 'COM', x: 6, y: 0, label: 'COM (common)' },
      { name: 'NO', x: 7, y: 0, label: 'NO (closed when on)' }
    ],
    body: { x: -1.6, y: -11.4, w: 10.2, h: 11 },
    about: 'A switch that a pin controls. HIGH connects COM to NO. LOW connects COM to NC. The two sides are separate.',
    init: () => ({ on: false, want: false, n: 0 }),
    els: (p, st) => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: st.want ? 70 : 5000 },
      { id: 'i', t: 'R', a: 'IN', b: 'GND', r: 4700 },
      { id: 'nc', t: 'SW', a: 'COM', b: 'NC', closed: !st.on },
      { id: 'no', t: 'SW', a: 'COM', b: 'NO', closed: st.on }
    ],
    inputs: ['IN'],
    input(P, api, pin, lv, t) {
      P.def.drive(P, api, t);
    },
    // The coil needs 5 ms to open one contact, and 2 ms more to close the other contact.
    drive(P, api, t) {
      const s = P.st,
        want = api.powered('VCC', 'GND', 4) && !!api.in('IN');
      if (want === s.want) return;
      s.want = want;
      const token = (s.tok = {});
      api.change('l', { r: want ? 70 : 5000 }, t);
      api.at(t + 5000, (x, Q, a) => {
        if (Q.st.tok !== token || Q.st.on === want) return;
        a.change(want ? 'nc' : 'no', { closed: false }, x);
        a.at(x + 2000, (y, Q2, b) => {
          Q2.st.on = want;
          Q2.st.n++;
          b.change(want ? 'no' : 'nc', { closed: true }, y);
        });
      });
    },
    observe(P, api, t) {
      P.def.drive(P, api, t);
    },
    bom: { text: 'Relay module, 5 V, 1 channel, on with HIGH' },
    real: [
      'Never connect mains voltage. It can kill you. Use only batteries of 12 V or less.',
      'Some relay modules switch on with LOW. Then exchange HIGH and LOW in the sketch.'
    ]
  });

  // --- Keypad: 16 switches. Each key connects one row to one column ---
  const KEYS = ['123A', '456B', '789C', '*0#D'].flatMap((row, r) =>
    [...row].map((id, c) => ({ id, r, c, x: -2.2 + c * 3, y: -13.4 + r * 3, w: 2.4, h: 2.4 }))
  );
  def({
    kind: 'keypad',
    name: 'Keypad 4x4',
    category: 'Input',
    prefix: 'KEYPAD',
    free: true,
    pins: ['R1', 'R2', 'R3', 'R4', 'C1', 'C2', 'C3', 'C4'].map((name, x) => ({
      name,
      x,
      y: 0,
      label: (name[0] === 'R' ? 'Row ' : 'Column ') + name[1]
    })),
    body: { x: -2.8, y: -14, w: 12.6, h: 12.6 },
    // The keys that you can press with the mouse, a finger or the keyboard.
    keys: KEYS,
    about: 'A keypad with 16 keys and only 8 wires. Each key connects one row to one column. Use the Keypad library.',
    init: () => ({ down: {}, from: {}, tok: {} }),
    els: (p, st) =>
      KEYS.map(k => ({ id: k.id, t: 'SW', a: 'R' + (k.r + 1), b: 'C' + (k.c + 1), closed: !!st.down[k.id] })),
    press(P, api, down, t, key) {
      const s = P.st;
      if (!P.el[key] || (!down && !s.down[key])) return;
      const token = (s.tok[key] = {}),
        open = (x, Q, a) => {
          if (Q.st.tok[key] !== token) return;
          Q.st.down[key] = false;
          a.change(key, { closed: false }, x);
        };
      if (down) {
        s.from[key] = t;
        if (s.down[key]) return;
        s.down[key] = true;
        api.change(key, { closed: true }, t);
        return;
      }
      // A very quick click is as long as a short press of a finger. Without this, the sketch does not see it.
      const end = s.from[key] + 50000;
      if (t < end) api.at(end, open);
      else open(t, P, api);
    },
    bom: { text: 'Keypad, 4 x 4 keys, membrane' },
    real: ['If a key gives the wrong character, two wires are exchanged. Compare the wires with rowPins and colPins.']
  });

  // --- Stepper motor 28BYJ-48 with its driver board ULN2003 ---
  // The coils IN1 to IN4 pull the magnet to 0, 90, 180 and 270 degrees. 512 of these turns move the shaft one time.
  const SLEW = 90 / 1800, // The magnet needs 1.8 ms for one full step.
    wrap = a => ((((a + 180) % 360) + 360) % 360) - 180,
    INS = ['IN1', 'IN2', 'IN3', 'IN4'];
  def({
    kind: 'stepper',
    name: 'Stepper motor',
    category: 'Output',
    prefix: 'STEP',
    free: true,
    pins: [
      ...INS.map((name, x) => ({ name, x, y: 0 })),
      { name: 'GND', x: 5, y: 0, label: '−' },
      { name: 'VCC', x: 6, y: 0, label: '+ (5V)' }
    ],
    body: { x: -2, y: -16, w: 10, h: 15.6 },
    about:
      'A motor that turns in small steps. 2048 steps make one full turn. Its driver board needs four pins and 5V. Use the Stepper library.',
    init: () => ({
      pos: 0,
      to: 0,
      t: 0,
      on: [],
      hold: false,
      bad: 0,
      angle: 0,
      rpm: 0,
      from: 0,
      // For the check of lost steps, see slip() and watch()
      ideal: 0,
      n: 0,
      dir: null,
      peak: null,
      since: 0,
      short: false,
      quick: false,
      lost: 0,
      cuts: 0
    }),
    els: () => [
      ...INS.map(a => ({ id: a, t: 'R', a, b: 'GND', r: 5000 })),
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 5000 }
    ],
    inputs: INS,
    // Moves the magnet in the direction of the coils from the last time until t.
    go(s, t) {
      const d = s.to - s.pos,
        max = SLEW * Math.max(0, t - s.t);
      if (s.hold) s.pos += Math.sign(d) * Math.min(Math.abs(d), max);
      s.t = t;
      s.angle = s.pos / 512;
    },
    // "ideal" is the place of a magnet that follows each step immediately. Gives the size of the last step.
    // The real magnet loses 4 steps when it is more than 3 steps away from this place.
    slip(P, api, dir) {
      const s = P.st;
      if (dir === null) return 0;
      const d = wrap(dir - s.ideal);
      if (Math.abs(d) < 179) s.ideal += d;
      const gap = s.ideal - s.pos;
      if (Math.abs(gap) > 260) {
        s.ideal -= 360 * Math.sign(gap);
        const why = s.quick ? 'lost' : 'cuts';
        if (++s[why] > 1) api.problem('P_STEP_FAST', { off: !s.quick });
      }
      return Math.abs(d);
    },
    // Finds the complete steps. A sketch changes one pin after the other, so there are short states between two steps.
    watch(P, api, n, dir, t) {
      const s = P.st,
        time = t - s.since;
      if (s.n && time >= 100) {
        s.peak = s.dir;
        s.short = time * SLEW < P.def.slip(P, api, s.dir);
      }
      if (!n) P.def.slip(P, api, s.peak);
      else if (!s.n && time >= 1000) {
        s.quick = s.short = false; // The motor starts again after a pause with no current.
        s.peak = dir;
      } else if (n >= s.n || s.n > 2) {
        if (s.short) s.quick = true; // The next step comes before the magnet can complete this one.
        s.peak = dir;
      }
      Object.assign(s, { n, dir, since: t });
    },
    input(P, api, pin, lv, t) {
      P.def.drive(P, api, t);
    },
    drive(P, api, t) {
      const s = P.st,
        power = api.powered('VCC', 'GND', 4),
        on = INS.map(k => power && !!api.in(k)),
        n = on.filter(Boolean).length;
      if (on.join() === s.on.join()) return;
      P.def.go(s, t);
      // Two opposite coils pull with the same force, so the magnet does not move.
      if (n === 2 && on[0] === on[2]) {
        const token = (s.tok = {});
        api.at(t + 1000, (x, Q, a) => {
          if (Q.st.tok === token && ++Q.st.bad > 2) a.problem('P_STEP_ORDER');
        });
      } else s.tok = null;
      s.on = on;
      api.change('l', { r: n ? 60 / n : 5000 }, t);
      const x = on[0] - on[2],
        y = on[1] - on[3];
      s.hold = !!(x || y);
      const dir = s.hold ? (Math.atan2(y, x) * 180) / Math.PI : null;
      P.def.watch(P, api, n, dir, t);
      if (!s.hold) return;
      const d = wrap(dir - s.pos);
      s.to = Math.abs(d) > 179 ? s.pos : s.pos + d;
    },
    observe(P, api, t) {
      P.def.drive(P, api, t);
    },
    tickUs: 20000,
    tick(P, api, t, us) {
      const s = P.st;
      P.def.go(s, t);
      s.rpm += ((s.angle - s.from) / 360 / (us / 6e7) - s.rpm) * 0.2;
      s.from = s.angle;
    },
    bom: { text: 'Stepper motor 28BYJ-48 (5 V) with driver board ULN2003' },
    real: [
      'Write the pins in the order IN1, IN3, IN2, IN4 in the sketch. The Stepper library needs this order.',
      'Do not use more than 15 turns per minute. The motor then loses steps.',
      'Use a separate 5 V supply for the motor when the board resets. Connect the two GND lines.'
    ]
  });

  // --- Real time clock DS3231. It counts the seconds of the simulator ---
  const Y2K = 946684800, // 1 January 2000, in seconds since 1970.
    CENTURY = 36525 * 86400,
    toBcd = n => ((Math.floor(n / 10) % 10) << 4) | (n % 10),
    fromBcd = b => (b >> 4) * 10 + (b & 15);
  AS.clock = {
    // "2026-12-28T07:29:50" gives the seconds since 1970. A wrong text gives null.
    read(text) {
      const m = /^(20\d\d)-(\d\d)-(\d\d)T(\d\d):(\d\d)(?::(\d\d))?$/.exec(text);
      if (!m) return null;
      const s = Date.UTC(+m[1], m[2] - 1, +m[3], +m[4], +m[5], +(m[6] || 0)) / 1000;
      return AS.clock.text(s) === text.slice(0, 16) + ':' + (m[6] || '00') ? s : null;
    },
    text: s => new Date(s * 1000).toISOString().slice(0, 19),
    // For a person: "Monday 28 December 2026, 07:29:50".
    show(s) {
      const d = new Date(s * 1000),
        name = o => d.toLocaleDateString('en-GB', { timeZone: 'UTC', ...o });
      return `${name({ weekday: 'long' })} ${name({ day: 'numeric', month: 'long', year: 'numeric' })}, ${d.toISOString().slice(11, 19)}`;
    }
  };
  def({
    kind: 'ds3231',
    name: 'Clock DS3231',
    category: 'Input',
    prefix: 'RTC',
    free: true,
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'VCC', x: 1, y: 0 },
      { name: 'SDA', x: 2, y: 0, label: 'SDA (to A4)' },
      { name: 'SCL', x: 3, y: 0, label: 'SCL (to A5)' }
    ],
    body: { x: -3, y: -11.4, w: 9, h: 11 },
    props: {
      time: { type: 'time', def: '2026-01-01T12:00:00', label: 'Date and time' },
      battery: { type: 'bool', def: true, label: 'Battery in the clock' }
    },
    about:
      'Keeps the date and the time. Its battery keeps them when the Uno has no power. With no battery it starts at 1 January 2000. Use the RTClib library.',
    // us: the time of the clock in microseconds, minus the time of the simulator. from: the time of the panel that the clock has.
    // The bench draws a part with no run. Then there is no circuit c.
    init(p, c, id) {
      const t = c ? c.env.now() : 0,
        old = c?.env.kept?.get(id),
        s = { us: 0, from: p.time, lost: !p.battery, reg: 0, ctrl: 0x1c };
      if (!p.battery) s.us = Y2K * 1e6 - t;
      else if (old && old.from === p.time) Object.assign(s, { us: old.us - t, lost: old.lost });
      else s.us = (AS.clock.read(p.time) ?? Y2K) * 1e6 - t;
      return s;
    },
    // The simulator reads this before a new run. The battery then gives the time to the new run.
    keep: (P, t) => ({ us: P.st.us + t, from: P.st.from, lost: P.st.lost }),
    // The seconds since 1970. After the year 2099 the chip starts at 2000 again.
    now(P, t) {
      const s = Math.floor((P.st.us + t) / 1e6) - Y2K;
      return Y2K + (((s % CENTURY) + CENTURY) % CENTURY);
    },
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 1500 },
      { id: 'u1', t: 'R', a: 'SDA', b: 'VCC', r: 4700 },
      { id: 'u2', t: 'R', a: 'SCL', b: 'VCC', r: 4700 }
    ],
    // The time that the bench shows. After Stop, this is the time that the battery keeps for the next run.
    shown(part, P, running) {
      if (P && P.st.from === part.props.time && (running || part.props.battery))
        return { s: P.def.now(P, P.api.t), lost: P.st.lost };
      return part.props.battery ? { s: AS.clock.read(part.props.time) ?? Y2K, lost: false } : { s: Y2K, lost: true };
    },
    // The person sets the time again, also when it is the same time as before.
    set(P, prop) {
      if (prop === 'time') P.st.from = null;
    },
    // A new time in the panel sets the clock.
    apply(P, api, t) {
      const s = P.st,
        v = AS.clock.read(P.props.time);
      if (P.props.time === s.from || v === null) return;
      Object.assign(s, { us: v * 1e6 - t, from: P.props.time, lost: false });
    },
    observe(P, api, t) {
      if (P.props.battery || api.powered('VCC', 'GND', 2.3)) return;
      P.st.us = Y2K * 1e6 - t;
      P.st.lost = true;
    },
    // The registers of the chip: 0 to 6 hold the date and the time, 15 holds the mark for a lost time.
    regs(P, t) {
      const d = new Date(P.def.now(P, t) * 1000),
        r = new Array(19).fill(0);
      [
        d.getUTCSeconds(),
        d.getUTCMinutes(),
        d.getUTCHours(),
        d.getUTCDay() || 7,
        d.getUTCDate(),
        d.getUTCMonth() + 1,
        d.getUTCFullYear() % 100
      ].forEach((v, i) => (r[i] = toBcd(v)));
      r[14] = P.st.ctrl;
      r[15] = P.st.lost ? 0x80 : 0;
      r[17] = 25; // degrees Celsius
      return r;
    },
    i2c: {
      addr: () => 0x68,
      min: 2.3,
      write(P, bytes, t) {
        if (!bytes.length) return;
        const s = P.st,
          r = P.def.regs(P, t),
          part = bytes.length > 1 && bytes[0] === 0 ? 0 : (((s.us + t) % 1e6) + 1e6) % 1e6;
        let set = false;
        s.reg = bytes[0] % 19;
        for (const b of bytes.slice(1)) {
          if (s.reg < 7) {
            r[s.reg] = b;
            set = true;
          } else if (s.reg === 14) s.ctrl = b;
          else if (s.reg === 15) s.lost = s.lost && !!(b & 0x80);
          s.reg = (s.reg + 1) % 19;
        }
        if (!set) return;
        // Bit 6 of the hours selects the mode with 12 hours.
        const h = r[2] & 0x40 ? (fromBcd(r[2] & 0x1f) % 12) + (r[2] & 0x20 ? 12 : 0) : fromBcd(r[2] & 0x3f),
          v = Date.UTC(
            2000 + fromBcd(r[6]),
            fromBcd(r[5] & 0x1f) - 1,
            fromBcd(r[4] & 0x3f),
            h,
            fromBcd(r[1] & 0x7f),
            fromBcd(r[0] & 0x7f)
          );
        s.us = v * 1e3 + part - t;
      },
      read(P, n, t) {
        const s = P.st,
          r = P.def.regs(P, t);
        return Array.from({ length: n }, () => {
          const v = r[s.reg];
          s.reg = (s.reg + 1) % 19;
          return v;
        });
      }
    },
    bom: { text: 'Real time clock module DS3231 with battery' },
    real: [
      'A new clock does not have the correct time. Set it one time with rtc.adjust().',
      'Some modules charge the battery. Use an LIR2032 battery there, because a CR2032 battery can break.'
    ]
  });

  // --- IR receiver VS1838B and its remote control ---
  // The output is HIGH in the dark and LOW while the receiver sees the flashing light of a remote control.
  def({
    kind: 'ir-receiver',
    name: 'IR receiver',
    category: 'Input',
    prefix: 'IR',
    pins: [
      { name: 'OUT', x: 0, y: 0, label: 'OUT (signal)' },
      { name: 'GND', x: 1, y: 0 },
      { name: 'VCC', x: 2, y: 0, label: '5V' }
    ],
    body: { x: -0.8, y: -4.6, w: 3.6, h: 4.8 },
    about: 'Sees the invisible light of a remote control. Add the part Remote control too. Use the IRremote library.',
    init: () => ({ until: 0, on: false }),
    els: () => [
      { id: 'o', t: 'V', a: 'OUT', b: 'GND', v: 0, r: Infinity, code: 0, keyed: true },
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 8000 }
    ],
    // Light for a number of microseconds.
    light(P, api, t, us) {
      P.st.until = Math.max(P.st.until, t + us);
      P.def.observe(P, api, t);
      api.at(t + us, (x, Q, a) => Q.def.observe(Q, a, x));
    },
    apply(P, api, t) {
      P.def.observe(P, api, t);
    },
    observe(P, api, t) {
      const power = api.powered('VCC', 'GND', 2.7),
        on = (P.st.on = power && t < P.st.until);
      // A resistor of 30 kΩ inside the part pulls the output to HIGH.
      api.out('o', power ? !on : null, t, api.v('VCC') - api.v('GND') > 4 ? 5 : 3.3, on ? 100 : 30000);
    },
    bom: { text: 'IR receiver, VS1838B' },
    real: [
      'The leg order of IR receivers is not always the same. Read the data sheet of your receiver.',
      'Sunlight and some lamps disturb the IR receiver.'
    ]
  });

  // The usual small remote control with 17 keys. Each key has a command number of the NEC protocol.
  const REMOTE = [
    ['UP', 1, 0, 0x18, '▲', 'ARROWUP'],
    ['LEFT', 0, 1, 0x08, '◀', 'ARROWLEFT'],
    ['OK', 1, 1, 0x1c, 'OK', 'ENTER'],
    ['RIGHT', 2, 1, 0x5a, '▶', 'ARROWRIGHT'],
    ['DOWN', 1, 2, 0x52, '▼', 'ARROWDOWN'],
    ['1', 0, 3, 0x45],
    ['2', 1, 3, 0x46],
    ['3', 2, 3, 0x47],
    ['4', 0, 4, 0x44],
    ['5', 1, 4, 0x40],
    ['6', 2, 4, 0x43],
    ['7', 0, 5, 0x07],
    ['8', 1, 5, 0x15],
    ['9', 2, 5, 0x09],
    ['*', 0, 6, 0x16],
    ['0', 1, 6, 0x19],
    ['#', 2, 6, 0x0d]
  ].map(([id, c, r, cmd, text = id, key = id]) => ({
    id,
    cmd,
    text,
    key,
    x: 0.6 + c * 3.2,
    y: 2.6 + r * 3 + (r > 2 ? 0.6 : 0),
    w: 2.6,
    h: 2.4
  }));
  // The light and dark times of a message in microseconds. A key that stays down sends the short repeat code.
  const NEC = 562.5,
    necTimes = cmd => {
      const out = [9000, 4500];
      for (const byte of [0, 255, cmd, 255 - cmd])
        for (let i = 0; i < 8; i++) out.push(NEC, (byte >> i) & 1 ? 3 * NEC : NEC);
      return [...out, NEC];
    },
    REPEAT = [9000, 2250, NEC];
  def({
    kind: 'remote',
    name: 'Remote control',
    category: 'Input',
    prefix: 'REMOTE',
    free: true,
    pins: [],
    body: { x: 0, y: 0, w: 10.2, h: 24.4 },
    keys: REMOTE,
    about: 'Sends invisible light to the IR receiver. It needs no wires. Run the sketch, then press its keys.',
    // key: the key that is down. next: a new key that waits for its message. busy: a message is on its way.
    init: () => ({ key: null, next: null, busy: false, last: null }),
    press(P, api, down, t, key) {
      const s = P.st;
      if (!down) {
        if (s.key === key) s.key = null;
        return;
      }
      if (s.key || !REMOTE.some(k => k.id === key)) return;
      s.key = s.next = key;
      if (!s.busy) P.def.send(P, api, t);
    },
    // Sends one message each 110 ms until no key is down.
    send(P, api, t) {
      const s = P.st;
      s.busy = !!(s.next || s.key);
      if (!s.busy) return;
      const times = s.next ? necTimes(REMOTE.find(k => k.id === s.next).cmd) : REPEAT;
      if (s.next) s.last = s.next;
      s.next = null;
      const step = (i, x, a) => {
        for (const R of a.circuit.P.values()) if (R.kind === 'ir-receiver') R.def.light(R, R.api, x, times[i]);
        if (i + 2 < times.length) a.at(x + times[i] + times[i + 1], (y, Q, b) => step(i + 2, y, b));
      };
      step(0, t, api);
      api.at(t + 110000, (x, Q, a) => Q.def.send(Q, a, x));
    },
    bom: { text: 'IR remote control, 17 keys, NEC protocol' },
    real: [
      'Your remote control can send different numbers. Print the command of each key, then change the sketch.',
      'Remove the plastic strip from the battery of a new remote control.'
    ]
  });
})();
