// Project files: a safe loader, and the data for the page "Build it for real".
import AS from '../../as.js';

// Reads a project from a file or from the browser storage. It keeps only known parts and correct values.
AS.cleanProject = function (o) {
  if (!o || typeof o !== 'object' || !Array.isArray(o.parts) || !Array.isArray(o.wires) || typeof o.code !== 'string')
    return null;
  const id = s => typeof s === 'string' && /^\w{1,24}$/.test(s),
    num = n => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 2000,
    G = AS.geom;
  const p = {
      format: 1,
      name: String(o.name || '').slice(0, 80),
      board: 'uno',
      code: o.code.slice(0, 400000),
      parts: [],
      wires: []
    },
    seen = new Map();
  for (const q of o.parts.slice(0, 400)) {
    if (!q || !id(q.id) || seen.has(q.id) || !AS.parts.has(q.kind) || !num(q.x) || !num(q.y)) continue;
    if (q.kind === 'uno' && p.parts.some(r => r.kind === 'uno')) continue;
    const d = AS.parts.get(q.kind),
      props = AS.parts.defaults(q.kind),
      src = q.props && typeof q.props === 'object' ? q.props : {};
    for (const k in d.props) {
      const t = d.props[k],
        v = src[k];
      if (v === undefined) continue;
      if (t.type === 'bool') props[k] = !!v;
      else if (t.type === 'text') props[k] = typeof v === 'string' ? v.slice(0, t.max) : t.def;
      else if (t.type === 'time') {
        if (typeof v === 'string' && AS.clock.read(v) !== null) props[k] = v;
      } else if (t.type === 'enum') {
        if (t.values.includes(v)) props[k] = v;
      } else if (typeof v === 'number' && Number.isFinite(v)) props[k] = AS.util.clamp(v, t.min ?? -1e9, t.max ?? 1e9);
    }
    const c = { id: q.id, kind: q.kind, x: q.x, y: q.y, rot: [90, 180, 270].includes(q.rot) ? q.rot : 0, props };
    seen.set(c.id, c);
    p.parts.push(c);
  }
  if (!p.parts.some(q => q.kind === 'uno')) return null;
  const has = e => e && seen.has(e.part) && typeof e.pin === 'string' && !!G.pinPos(seen.get(e.part), e.pin),
    ids = new Set();
  o.wires.slice(0, 1000).forEach((w, i) => {
    if (!w || !has(w.a) || !has(w.b)) return;
    let wid = id(w.id) && !ids.has(w.id) ? w.id : 'w' + (1000 + i);
    ids.add(wid);
    p.wires.push({
      id: wid,
      a: { part: w.a.part, pin: w.a.pin },
      b: { part: w.b.part, pin: w.b.pin },
      color: /^#[0-9a-f]{6}$/i.test(w.color) ? w.color : '#e8a200',
      via: (Array.isArray(w.via) ? w.via : [])
        .filter(v => Array.isArray(v) && num(v[0]) && num(v[1]))
        .slice(0, 40)
        .map(v => [v[0], v[1]])
    });
  });
  return p;
};

// Makes lines of a text. cols: the most letters in a line. rows: the most lines. A text that is too long ends with "…".
AS.wrapText = function (text, cols, rows) {
  const out = [];
  for (const line of String(text).split('\n')) {
    let cur = '';
    for (let w of line.split(/\s+/).filter(Boolean)) {
      while (w.length > cols) {
        if (cur) out.push(cur);
        cur = '';
        out.push(w.slice(0, cols));
        w = w.slice(cols);
      }
      if (cur && cur.length + 1 + w.length > cols) {
        out.push(cur);
        cur = w;
      } else cur = cur && w ? cur + ' ' + w : cur || w;
    }
    out.push(cur);
  }
  while (out.length && !out[out.length - 1]) out.pop();
  if (out.length > rows) {
    out.length = rows;
    out[rows - 1] = out[rows - 1].slice(0, cols - 1) + '…';
  }
  return out;
};

// Color bands of a resistor (4 bands): two digits, multiplier, tolerance.
AS.bands = function (ohms) {
  const N = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'grey', 'white'];
  let e = Math.floor(Math.log10(ohms)) - 1,
    d = Math.round(ohms / Math.pow(10, e));
  if (d >= 100) {
    d = 10;
    e++;
  }
  return [N[Math.floor(d / 10)], N[d % 10], e === -1 ? 'gold' : e === -2 ? 'silver' : N[e] || 'black', 'gold'];
};
AS.colorName = c =>
  ({
    '#d5342b': 'red',
    '#2b2f33': 'black',
    '#e8a200': 'yellow',
    '#2f7fd6': 'blue',
    '#3c9a45': 'green',
    '#8a55c4': 'violet',
    '#e06a1b': 'orange',
    '#1796a0': 'cyan',
    '#6b4a2f': 'brown',
    '#f2f2ee': 'white'
  })[c] || 'other';

// How a person names a hole or a pin.
AS.placeName = function (project, e) {
  const p = project.parts.find(q => q.id === e.part);
  if (!p) return e.pin;
  if (p.kind === 'uno')
    return /^\d+$/.test(e.pin)
      ? 'Uno pin ' + e.pin
      : 'Uno ' +
          e.pin
            .replace(/^GND\d$/, 'GND')
            .replace('3V3', '3.3V')
            .replace('VIN', 'Vin');
  if (p.kind.startsWith('breadboard')) {
    const more = project.parts.filter(q => q.kind.startsWith('breadboard')).length > 1 ? ` (${p.id})` : '';
    if (/^[tb][pn]/.test(e.pin))
      return `${e.pin[1] === 'p' ? '+' : '−'} row, ${e.pin[0] === 't' ? 'top' : 'bottom'}${more}`;
    return 'hole ' + e.pin + more;
  }
  const d = AS.parts.get(p.kind).pins.find(q => q.name === e.pin);
  return `${p.id} ${d && d.label ? d.label : e.pin}`;
};

AS.buildGuide = function (project, sim) {
  const count = new Map(),
    add = (t, n = 1) => count.set(t, (count.get(t) || 0) + n),
    notes = new Set(['Remove the USB cable before you change the wires.']),
    rows = [],
    leads = AS.geom.leads(project);
  add('Arduino Uno');
  add('USB cable for the Uno');
  let jump = 0,
    dupont = 0;
  for (const p of project.parts) {
    const d = AS.parts.get(p.kind);
    (d.real || []).forEach(t => notes.add(t));
    if (d.bom) {
      const b = typeof d.bom === 'function' ? d.bom(p.props) : d.bom;
      add(b.text);
      (b.extra || []).forEach(t => add(t));
    }
    if (AS.geom.isSocket(p.kind) || d.free) continue;
    const mine = leads.filter(l => l.part === p.id);
    if (!mine.length) continue;
    const name =
      p.kind === 'resistor'
        ? `${p.id}: resistor ${AS.util.ohms(+p.props.ohms)} (${AS.bands(+p.props.ohms).join(', ')})`
        : `${p.id}: ${d.name}`;
    const list = d.pins.length > 8 ? [mine[0]] : mine;
    rows.push({
      kind: 'part',
      part: p.id,
      what: name,
      how:
        list
          .map(l => {
            const q = d.pins.find(x => x.name === l.pin);
            return (d.sym ? '' : (q.label || l.pin) + ' in ') + AS.placeName(project, l.hole);
          })
          .join(d.sym ? ' and ' : '. ') + (d.pins.length > 8 ? '. Then push all legs in.' : '')
    });
  }
  for (const w of project.wires) {
    const free = [w.a, w.b].some(e => {
      const p = project.parts.find(q => q.id === e.part);
      return p && !AS.geom.isSocket(p.kind);
    });
    if (free) dupont++;
    else jump++;
    rows.push({
      kind: 'wire',
      part: w.id,
      color: w.color,
      what: `Wire, ${AS.colorName(w.color)}`,
      how: `${AS.placeName(project, w.a)} to ${AS.placeName(project, w.b)}`
    });
  }
  if (jump) add('Jumper wire, male to male', jump);
  if (dupont) add('Jumper wire for modules (check the plug type)', dupont);

  const c = sim.compile(),
    probs = sim.problems(),
    bad = probs.filter(p => p.severity !== 'info'),
    of = (...k) => bad.find(p => k.includes(p.code)),
    checks = [];
  const chk = (text, p) => checks.push({ ok: !p, text, fix: p ? `${p.message} ${p.fix || ''}` : '' });
  chk('The sketch compiles.', c.ok ? null : probs.find(p => p.source === 'code' && p.severity === 'error'));
  chk('5V, 3.3V and GND do not touch.', of('P_RAIL_SHORT', 'P_BAT_SHORT'));
  chk('Each LED has a resistor.', of('P_LED_NO_RESISTOR', 'P_LED_BURNED', 'P_LED_HOT'));
  chk(
    'No pin supplies too much current.',
    of('P_PIN_OVER', 'P_PIN_FIGHT', 'P_PIN_HIGH', 'P_PIN_SUM', 'P_USB_POWER', 'P_3V3_POWER')
  );
  chk('All modules have 5V and GND.', of('P_NO_POWER', 'P_SERVO_POWER', 'P_NO_COMMON_GND', 'P_IC_PIN'));
  chk('No part is the wrong way around.', of('P_LED_REVERSED', 'P_TMP_REVERSED', 'P_CAP_REVERSED'));
  const known = [
    'P_RAIL_SHORT',
    'P_BAT_SHORT',
    'P_LED_NO_RESISTOR',
    'P_LED_BURNED',
    'P_LED_HOT',
    'P_PIN_OVER',
    'P_PIN_FIGHT',
    'P_PIN_HIGH',
    'P_PIN_SUM',
    'P_USB_POWER',
    'P_3V3_POWER',
    'P_NO_POWER',
    'P_SERVO_POWER',
    'P_NO_COMMON_GND',
    'P_IC_PIN',
    'P_LED_REVERSED',
    'P_TMP_REVERSED',
    'P_CAP_REVERSED'
  ];
  chk(
    'The simulator shows no other warning.',
    bad.find(p => (p.severity !== 'error' || p.source !== 'code' ? !known.includes(p.code) : false))
  );
  const libs =
    c.ok && c.meta ? c.meta.libraries.map(l => ({ name: l.name, header: l.header, builtin: l.builtin })) : [];
  return {
    parts: [...count].map(([text, n]) => ({ n, text })),
    rows,
    checks,
    libs,
    notes: [...notes],
    ran: sim.us > 100000 && !!sim.circuit,
    baud: c.meta && c.meta.usesSerial ? c.meta.serialBaud || 9600 : 0
  };
};
