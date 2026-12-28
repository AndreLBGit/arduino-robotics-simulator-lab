import AS from '../../as.js';

const TRACK_OHMS = 1e4,
  ohm = v => 1 + TRACK_OHMS * AS.util.clamp(+v, 0, 1);
AS.parts.define({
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
