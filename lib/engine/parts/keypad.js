import AS from '../../as.js';

const KEYS = ['123A', '456B', '789C', '*0#D'].flatMap((row, r) =>
  [...row].map((id, c) => ({ id, r, c, x: -2.2 + c * 3, y: -13.4 + r * 3, w: 2.4, h: 2.4 }))
);
AS.parts.define({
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
  keys: KEYS,
  about: 'A keypad with 16 keys and only 8 wires. Each key connects one row to one column. Use the Keypad library.',
  init: () => ({ down: {}, from: {}, tok: {} }),
  els: (p, st) =>
    KEYS.map(k => ({ id: k.id, t: 'SW', a: 'R' + (k.r + 1), b: 'C' + (k.c + 1), closed: !!st.down[k.id] })),
  press(P, api, down, t, key) {
    const s = P.st;
    if (!P.el[key] || (!down && !s.down[key])) return;
    const token = (s.tok[key] = {}),
      release = (x, Q, a) => {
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
    if (t < end) api.at(end, release);
    else release(t, P, api);
  },
  bom: { text: 'Keypad, 4 x 4 keys, membrane' },
  real: ['If a key gives the wrong character, two wires are exchanged. Compare the wires with rowPins and colPins.']
});
