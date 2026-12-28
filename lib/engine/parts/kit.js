// Parts of the usual starter kits: joystick and relay module. lib/ui/views.js draws them.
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
})();
