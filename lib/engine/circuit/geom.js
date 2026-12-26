// Positions of all holes and pins on a 0.1 inch grid. Finds which leads sit in which holes.
import AS from '../../as.js';

AS.geom = (function () {
  // --- Arduino Uno: 27 x 21 units, USB on the left ---
  const uno = [];
  const top = { 8: 'SCL', 9: 'SDA', 10: 'AREF', 11: 'GND3' };
  for (let i = 0; i < 6; i++) top[12 + i] = String(13 - i);
  for (let i = 0; i < 8; i++) top[19 + i] = String(7 - i);
  const bottom = { 12: 'IOREF', 13: 'RESET', 14: '3V3', 15: '5V', 16: 'GND1', 17: 'GND2', 18: 'VIN' };
  for (let i = 0; i < 6; i++) bottom[20 + i] = 'A' + i;
  for (const x in top) uno.push({ name: top[x], x: +x, y: 1 });
  for (const x in bottom) uno.push({ name: bottom[x], x: +x, y: 20 });

  // --- Breadboards ---
  const ROWS = { j: 3, i: 4, h: 5, g: 6, f: 7, e: 10, d: 11, c: 12, b: 13, a: 14 };
  const RAILS = { tp: 0, tn: 1, bp: 16, bn: 17 };
  function board(cols, railX) {
    const pins = [];
    for (const r in ROWS) for (let c = 1; c <= cols; c++) pins.push({ name: r + c, x: c, y: ROWS[r] });
    for (const r in RAILS) railX.forEach((x, i) => pins.push({ name: r + (i + 1), x, y: RAILS[r] }));
    return pins;
  }
  const half = [],
    full = [];
  for (let g = 0; g < 5; g++) for (let i = 0; i < 5; i++) half.push(2 + g * 6 + i);
  for (let g = 0; g < 10; g++) for (let i = 0; i < 5; i++) full.push(3 + g * 6 + i);
  const SOCKETS = { uno, 'breadboard-half': board(30, half), 'breadboard-full': board(63, full) };

  function rotate(x, y, rot) {
    switch ((((rot || 0) % 360) + 360) % 360) {
      case 90:
        return [-y, x];
      case 180:
        return [-x, -y];
      case 270:
        return [y, -x];
    }
    return [x, y];
  }
  const isSocket = kind => kind in SOCKETS;
  function localPins(kind) {
    return SOCKETS[kind] || AS.parts.get(kind).pins;
  }
  function pinsOf(part) {
    if (isSocket(part.kind)) return SOCKETS[part.kind].map(p => ({ name: p.name, x: p.x + part.x, y: p.y + part.y }));
    return localPins(part.kind).map(p => {
      const [x, y] = rotate(p.x, p.y, part.rot);
      return { name: p.name, x: x + part.x, y: y + part.y };
    });
  }
  function pinPos(part, name) {
    const p = localPins(part.kind).find(q => q.name === name);
    if (!p) return null;
    const [x, y] = isSocket(part.kind) ? [p.x, p.y] : rotate(p.x, p.y, part.rot);
    return { x: x + part.x, y: y + part.y };
  }
  // The metal strip inside the board that a hole belongs to.
  function strip(kind, pin) {
    if (kind === 'uno') {
      if (pin.startsWith('GND')) return 'GND';
      return pin === 'SDA' ? 'A4' : pin === 'SCL' ? 'A5' : pin === 'IOREF' ? '5V' : pin;
    }
    if (kind.startsWith('breadboard')) {
      if (/^[tb][pn]/.test(pin)) return pin.slice(0, 2);
      return (pin[0] <= 'e' ? 'lo' : 'up') + pin.slice(1);
    }
    return pin;
  }
  // Map from "x,y" to the hole at that place.
  function holeMap(project) {
    const m = new Map();
    for (const p of project.parts)
      if (isSocket(p.kind))
        for (const q of SOCKETS[p.kind]) m.set(q.x + p.x + ',' + (q.y + p.y), { part: p.id, pin: q.name });
    return m;
  }
  // For each part lead: the hole that it sits in.
  function leads(project, holes) {
    holes = holes || holeMap(project);
    const out = [];
    for (const p of project.parts) {
      if (isSocket(p.kind) || AS.parts.get(p.kind).free) continue;
      for (const q of pinsOf(p)) {
        const h = holes.get(Math.round(q.x) + ',' + Math.round(q.y));
        if (h) out.push({ part: p.id, pin: q.name, hole: h });
      }
    }
    return out;
  }
  return { SOCKETS, ROWS, RAILS, rotate, isSocket, pinsOf, pinPos, strip, holeMap, leads, localPins };
})();
