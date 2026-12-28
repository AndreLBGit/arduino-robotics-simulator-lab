// Parts of the usual starter kits: joystick, relay module, keypad and stepper motor. lib/ui/views.js draws them.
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
    init: () => ({ pos: 0, to: 0, t: 0, on: [], hold: false, bad: 0, angle: 0, rpm: 0, from: 0 }),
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
      if (!s.hold) {
        s.cut = true; // The coils go off. The magnet stops, also between two steps.
        return;
      }
      if (Math.abs(s.to - s.pos) < 1) s.cut = false;
      const d = wrap((Math.atan2(y, x) * 180) / Math.PI - s.pos);
      // The magnet is more than one step behind the coils. The next step then pulls it back, and it loses steps.
      if (Math.abs(s.to - s.pos) > 90 && Math.sign(d) !== Math.sign(s.to - s.pos)) {
        const why = s.cut ? 'cuts' : 'lost';
        s[why] = (s[why] || 0) + 1;
        if (s[why] > 3) api.problem('P_STEP_FAST', { off: s.cut });
      }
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
})();
