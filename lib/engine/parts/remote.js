import AS from '../../as.js';

// The command numbers of the usual small remote control with 17 keys.
const KEYS = [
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
// The NEC protocol: light and dark times in microseconds. A key that stays down sends the short repeat code.
const PULSE = 562.5,
  PERIOD = 110000,
  necTimes = cmd => {
    const out = [9000, 4500];
    for (const byte of [0, 255, cmd, 255 - cmd])
      for (let i = 0; i < 8; i++) out.push(PULSE, (byte >> i) & 1 ? 3 * PULSE : PULSE);
    return [...out, PULSE];
  },
  REPEAT = [9000, 2250, PULSE];
AS.parts.define({
  kind: 'remote',
  name: 'Remote control',
  category: 'Input',
  prefix: 'REMOTE',
  free: true,
  pins: [],
  body: { x: 0, y: 0, w: 10.2, h: 24.4 },
  keys: KEYS,
  about: 'Sends invisible light to the IR receiver. It needs no wires. Run the sketch, then press its keys.',
  // next: a new key that waits for its message
  init: () => ({ key: null, next: null, busy: false, last: null }),
  press(P, api, down, t, key) {
    const s = P.st;
    if (!down) {
      if (s.key === key) s.key = null;
      return;
    }
    if (s.key || !KEYS.some(k => k.id === key)) return;
    s.key = s.next = key;
    if (!s.busy) P.def.send(P, api, t);
  },
  send(P, api, t) {
    const s = P.st;
    s.busy = !!(s.next || s.key);
    if (!s.busy) return;
    const times = s.next ? necTimes(KEYS.find(k => k.id === s.next).cmd) : REPEAT;
    if (s.next) s.last = s.next;
    s.next = null;
    const step = (i, x, a) => {
      for (const R of a.circuit.P.values()) if (R.kind === 'ir-receiver') R.def.light(R, R.api, x, times[i]);
      if (i + 2 < times.length) a.at(x + times[i] + times[i + 1], (y, Q, b) => step(i + 2, y, b));
    };
    step(0, t, api);
    api.at(t + PERIOD, (x, Q, a) => Q.def.send(Q, a, x));
  },
  bom: { text: 'IR remote control, 17 keys, NEC protocol' },
  real: [
    'Your remote control can send different numbers. Print the command of each key, then change the sketch.',
    'Remove the plastic strip from the battery of a new remote control.'
  ]
});
