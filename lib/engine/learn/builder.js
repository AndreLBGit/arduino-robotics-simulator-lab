// A short way to write a circuit in the lesson files.
//   mk().power().put('led', 'LED1', 'e23', {color: 'red'}).wire('8', 'a19').done(code)
// Places: '13', 'A0', '5V', 'GND1' are Uno pins. 'a19', 'bp3' are breadboard holes. 'SERVO1.SIG' is a part pin.
import AS from '../../as.js';

AS.UNO_AT = { x: 2, y: 22 };
AS.mk = function (from) {
  const p = from
    ? JSON.parse(JSON.stringify(from))
    : {
        format: 1,
        name: '',
        board: 'uno',
        code: '',
        parts: [
          { id: 'uno', kind: 'uno', x: AS.UNO_AT.x, y: AS.UNO_AT.y, rot: 0, props: {} },
          { id: 'bb1', kind: 'breadboard-half', x: 0, y: 0, rot: 0, props: {} }
        ],
        wires: []
      };
  const end = s => {
    const m = /^(\w+)\.(\w+)$/.exec(s);
    if (m) return { part: m[1], pin: m[2] };
    return /^([a-j]|[tb][pn])\d+$/.test(s) ? { part: 'bb1', pin: s } : { part: 'uno', pin: s };
  };
  const used = new Set(p.wires.flatMap(w => [w.a.part + '.' + w.a.pin, w.b.part + '.' + w.b.pin]));
  let around = p.wires.filter(w => w.via.length === 3).length;
  const add = (kind, id, x, y, props, rot) => {
    p.parts.push({ id, kind, x, y, rot: rot || 0, props: Object.assign(AS.parts.defaults(kind), props) });
    return b;
  };
  const b = {
    put(kind, id, hole, props, rot) {
      const e = end(hole),
        pt = p.parts.find(q => q.id === e.part),
        pos = AS.geom.pinPos(pt, e.pin);
      if (!pos) throw new Error('no hole ' + hole);
      return add(kind, id, pos.x, pos.y, props, rot);
    },
    at: add,
    wire(a, c, color, via) {
      a = end(a);
      c = end(c);
      // A wire from the lower Uno pins goes around the right side of the board.
      const low = e => e.part === 'uno' && AS.geom.pinPos(p.parts[0], e.pin).y > 40;
      if (!via && low(a) !== low(c)) {
        const u = AS.geom.pinPos(p.parts[0], (low(a) ? a : c).pin),
          k = around++ * 0.7;
        via = [
          [u.x, 44 + k],
          [30.4 + k, 44 + k],
          [30.4 + k, 20]
        ];
        if (low(c)) via.reverse();
      }
      for (const e of [a, c]) used.add(e.part + '.' + e.pin);
      p.wires.push({
        id: 'w' + (p.wires.length + 1),
        a,
        b: c,
        color: color || AS.WIRE_COLORS[p.wires.length % 6],
        via: via || []
      });
      return b;
    },
    // Connects a hole to the nearest free hole of a long row. rail: bp, bn, tp or tn.
    rail(hole, rail, color) {
      const bb = p.parts.find(q => q.id === 'bb1'),
        x = end(hole).part === 'bb1' ? AS.geom.pinPos(bb, hole).x : 15;
      const list = AS.geom
        .pinsOf(bb)
        .filter(q => q.name.startsWith(rail) && !used.has('bb1.' + q.name))
        .sort((q, r) => Math.abs(q.x - x) - Math.abs(r.x - x));
      return b.wire(hole, list[0].name, color);
    },
    toGnd: hole => b.rail(hole, 'bn', '#2b2f33'),
    to5V: hole => b.rail(hole, 'bp', '#d5342b'),
    // 5V to the + row and GND to the - row at the bottom of the breadboard.
    gnd() {
      return b.wire('GND3', 'bn10', '#2b2f33');
    },
    power() {
      return b.gnd().wire('5V', 'bp25', '#d5342b');
    },
    // Pin -> resistor -> LED -> GND. It uses the columns c to c + 5.
    led(id, pin, c, color, ohms = 220) {
      return b
        .wire(pin, 'a' + c)
        .put('resistor', 'R' + id.replace(/\D/g, ''), 'c' + c, { ohms })
        .put('led', id, 'e' + (c + 4), { color })
        .toGnd('a' + (c + 5));
    },
    remove(id) {
      p.parts = p.parts.filter(q => q.id !== id);
      p.wires = p.wires.filter(w => w.id !== id && w.a.part !== id && w.b.part !== id);
      return b;
    },
    done(code) {
      p.code = code || '';
      return p;
    }
  };
  return b;
};
AS.WIRE_COLORS = ['#e8a200', '#2f7fd6', '#3c9a45', '#8a55c4', '#e06a1b', '#1796a0'];
AS.newProject = code =>
  AS.mk().done(
    code ||
      'void setup() {\n  // This code runs one time.\n\n}\n\nvoid loop() {\n  // This code runs again and again.\n\n}\n'
  );
