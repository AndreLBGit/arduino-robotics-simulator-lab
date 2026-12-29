// The symbols of the circuit diagram: legs, size and drawing. A part with no entry here is a box with named pins.
// A symbol with two ends lies from left to right. The first end is at x = -40, the second end is at x = 40.
// leads: the line from each end to the body. draw: the body.
import AS from '../../as.js';

const stroke = (d, more = '') => `<path d="${d}" fill="none" ${more}/>`,
  solid = d => `<path d="${d}" fill="currentColor"/>`,
  // The letter stays upright when the symbol turns.
  letter = (s, rot) =>
    `<text transform="rotate(${-rot})" y="5" font-size="14" text-anchor="middle" stroke="none" fill="currentColor">${s}</text>`,
  plus = (x, y) => stroke(`M${x - 3} ${y}h6M${x} ${y - 3}v6`, 'stroke-width="1.2"'),
  arrow = (x, y, dx, dy) => {
    const n = Math.hypot(dx, dy),
      [u, v] = [dx / n, dy / n],
      [ex, ey] = [x + dx, y + dy],
      at = (a, b) => `${(ex - u * a - v * b).toFixed(1)} ${(ey - v * a + u * b).toFixed(1)}`;
    return stroke(`M${x} ${y}L${ex} ${ey}`, 'stroke-width="1.2"') + solid(`M${ex} ${ey}L${at(5, 2.5)}L${at(5, -2.5)}z`);
  },
  body = '<rect x="-20" y="-7" width="40" height="14" fill="#fff"/>',
  diode = (fill, light = 1) =>
    `<path d="M-9 -9V9L9 0z" fill="${fill}" fill-opacity="${light || 1}"/>` + stroke('M9 -9V9');

const LIGHT = { red: '#e5342b', yellow: '#f2b705', green: '#1f9d4d', blue: '#2f6fe4', white: '#fff3b0' },
  two = (first, second, half, draw, more) => ({
    type: 'two',
    ends: [first, second],
    leads: [`M-40 0H${-half}`, `M40 0H${half}`],
    draw,
    ...more
  });

const leg = (name, ...legs) => ({ name, legs });

AS.symbols = {
  resistor: two(leg('leg 1', 'A'), leg('leg 2', 'B'), 20, () => body, {
    value: p => AS.util.ohms(+p.ohms || 220)
  }),
  ldr: two(leg('leg 1', 'A'), leg('leg 2', 'B'), 20, () => body + arrow(-16, -20, 8, 11) + arrow(-6, -20, 8, 11), {
    high: 22
  }),
  capacitor: two(
    leg('+ leg', 'P'),
    leg('− leg', 'N'),
    4,
    () => stroke('M-4 -10V10') + stroke('M8 -10Q0 0 8 10') + plus(-12, -6),
    { value: p => AS.util.farads(p.uf * 1e-6) }
  ),
  diode: two(leg('anode', 'A'), leg('cathode', 'K'), 9, () => diode('#fff')),
  led: two(
    leg('anode', 'A'),
    leg('cathode', 'K'),
    9,
    ({ light, props, burned }) =>
      diode(light ? LIGHT[props.color] || LIGHT.red : '#fff', light) +
      arrow(-1, -9, 7, -9) +
      arrow(7, -7, 7, -9) +
      (burned ? stroke('M-14 -14L14 14M14 -14L-14 14', 'stroke="#c4271b"') : ''),
    { high: 20, value: p => p.color }
  ),
  button: two(
    leg('side 1', '1a', '1b'),
    leg('side 2', '2a', '2b'),
    14,
    ({ closed }) => {
      const y = closed ? -2.5 : -9;
      return (
        '<circle cx="-14" r="2.5" fill="#fff"/><circle cx="14" r="2.5" fill="#fff"/>' +
        stroke(`M-18 ${y}H18M0 ${y}V${y - 7}M-5 ${y - 7}H5`)
      );
    },
    { high: 18 }
  ),
  motor: two(
    leg('wire A', 'A'),
    leg('wire B', 'B'),
    15,
    ({ rot }) => '<circle r="15" fill="#fff"/>' + letter('M', rot),
    {
      high: 16
    }
  ),
  buzzer: two(
    leg('+ leg', 'P'),
    leg('− leg', 'N'),
    9,
    () => '<path d="M-15 -2A15 15 0 0 1 15 -2z" fill="#fff"/>' + plus(-20, -7),
    { high: 18, leads: ['M-40 0H-9V-2', 'M40 0H9V-2'] }
  ),
  battery: two(
    leg('+ side', 'P'),
    leg('− side', 'N'),
    9,
    () => stroke('M-9 -12V12M3 -12V12') + stroke('M-3 -6V6M9 -6V6', 'stroke-width="3"') + plus(-17, -8),
    { high: 14, value: p => `${p.volts} V` }
  ),
  npn: {
    type: 'three',
    ends: [leg('base', 'B'), leg('collector', 'C'), leg('emitter', 'E')],
    x: 10,
    leads: ['M-40 0H-16', 'M10 -40V-17', 'M10 40V17'],
    draw: () =>
      '<circle cx="3" r="19" fill="#fff"/>' +
      stroke('M-16 0H-5M10 -17V-13L-5 -5M10 17V13L-5 5') +
      stroke('M-5 -11V11', 'stroke-width="2.6"') +
      solid('M10 13L2.2 12.2L5.6 7z')
  },
  pot: {
    type: 'three',
    ends: [leg('wiper', 'W'), leg('end 3', '3'), leg('end 1', '1')],
    x: 0,
    swap: true,
    spare: ['1', '3'],
    leads: ['M-40 0H-14', 'M0 -40V-20', 'M0 40V20'],
    value: () => '10 kΩ',
    draw: () => '<rect x="-7" y="-20" width="14" height="40" fill="#fff"/>' + solid('M-7 0L-15 -4V4z')
  },
  switch: {
    type: 'three',
    ends: [leg('common', 'C'), leg('pin 2', '2'), leg('pin 1', '1')],
    x: 10,
    swap: true,
    spare: ['1', '2'],
    leads: ['M-40 0H-10', 'M10 -40V-13', 'M10 40V13'],
    draw: ({ props, swapped }) =>
      '<circle cx="-10" r="2.5" fill="#fff"/><circle cx="10" cy="-13" r="2.5" fill="#fff"/><circle cx="10" cy="13" r="2.5" fill="#fff"/>' +
      stroke(`M-8 0L9 ${!!props.on !== !!swapped ? -11 : 11}`)
  }
};

const UP = /^(VCC\d*|5V|3V3|VIN|VS|V\+)$/,
  DOWN = /^(GND\d*|COM\d?)$/,
  RIGHT = {
    '74hc595': /^Q/,
    l293d: /^OUT/,
    'relay-module': /^(NC|COM|NO)$/
  };

/** The side of a box where a pin is. */
const sideOf = (kind, pin) =>
  RIGHT[kind]?.test(pin) ? 'right' : UP.test(pin) ? 'top' : DOWN.test(pin) ? 'bottom' : 'left';

const UNO = [
  ...Array.from({ length: 14 }, (_, i) => leg(`D${i}`, String(i))),
  ...Array.from({ length: 6 }, (_, i) => leg(`A${i}`, `A${i}`)),
  leg('AREF', 'AREF'),
  leg('RESET', 'RESET')
].map(e => ({ ...e, side: 'right' }));
const UNO_POWER = [
  ...['5V', '3V3', 'VIN'].map(n => ({ ...leg(n, n), side: 'top' })),
  { ...leg('GND', 'GND'), side: 'bottom' }
];

/** The pins of a box. Legs with a connection inside the part are one pin. */
function boxEnds(kind, props) {
  if (kind === 'uno') return [...UNO, ...UNO_POWER];
  const def = AS.parts.get(kind),
    ends = def.pins.map(({ name }) => ({ ...leg(name, name), side: sideOf(kind, name) }));
  for (const pair of def.internal ? def.internal(props) : []) {
    const [a, b] = pair.map(name => ends.findIndex(e => e.legs.includes(name)));
    if (a === b) continue;
    ends[Math.min(a, b)].legs.push(...ends[Math.max(a, b)].legs);
    ends.splice(Math.max(a, b), 1);
  }
  for (const e of ends) if (e.legs.length > 1) e.name = e.legs[0].replace(/(\D)\d+$/, '$1');
  const rank = e => (e.side === 'right' ? 1 : 0);
  return ends.sort((a, b) => rank(a) - rank(b) || (rank(a) && a.name.localeCompare(b.name, 'en')));
}

/** The symbol of a part. spare: legs that can stay open if one of them has a connection. { type: 'two' | 'three' | 'box', ends: [{ name, legs, side }] }. */
AS.symbolOf = (kind, props = {}) => AS.symbols[kind] || { type: 'box', ends: boxEnds(kind, props) };
