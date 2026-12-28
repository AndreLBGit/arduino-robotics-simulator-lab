import AS from '../../as.js';

const COIL_OHMS = 70,
  IDLE_OHMS = 5000,
  coil = on => (on ? COIL_OHMS : IDLE_OHMS);

AS.parts.define({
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
    { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: coil(st.want) },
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
    api.change('l', { r: coil(want) }, t);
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
