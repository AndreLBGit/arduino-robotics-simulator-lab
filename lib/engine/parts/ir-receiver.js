import AS from '../../as.js';

// The output is LOW while light arrives, as in the data sheet of the VS1838B.
const PULL_UP_OHMS = 30000;

AS.parts.define({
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
  hasPower: api => api.powered('VCC', 'GND', 2.7),
  light(P, api, t, us) {
    P.st.until = Math.max(P.st.until, t + us);
    P.def.observe(P, api, t);
    api.at(t + us, (x, Q, a) => Q.def.observe(Q, a, x));
  },
  apply(P, api, t) {
    P.def.observe(P, api, t);
  },
  observe(P, api, t) {
    const power = P.def.hasPower(api),
      on = (P.st.on = power && t < P.st.until);
    api.out('o', power ? !on : null, t, api.v('VCC') - api.v('GND') > 4 ? 5 : 3.3, on ? 100 : PULL_UP_OHMS);
  },
  bom: { text: 'IR receiver, VS1838B' },
  real: [
    'The leg order of IR receivers is not always the same. Read the data sheet of your receiver.',
    'Sunlight and some lamps disturb the IR receiver.'
  ]
});
