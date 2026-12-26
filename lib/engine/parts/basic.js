// Part definitions. No drawing here: lib/ui/views.js draws the parts.
//
// els      electrical elements (see lib/engine/circuit/circuit.js)
// inputs   pins that the part reads as HIGH or LOW. input() runs at each change.
// observe  runs each 10 ms of simulated time. tick runs each tickUs.
// free     the part does not sit in the breadboard. Wires connect to its pins.
import AS from '../../as.js';

AS.parts = (function () {
  // The dev server loads a changed file again. The list must then keep the parts of the other files.
  const defs = AS.parts ? AS.parts.defs : new Map();
  return {
    defs,
    define(d) {
      d.props = d.props || {};
      d.controls = d.controls || [];
      defs.set(d.kind, d);
      return d;
    },
    get(kind) {
      const d = defs.get(kind);
      if (!d) throw new Error('unknown part: ' + kind);
      return d;
    },
    has: kind => defs.has(kind),
    all: () => [...defs.values()],
    defaults(kind) {
      const o = {},
        d = defs.get(kind);
      if (d) for (const k in d.props) o[k] = d.props[k].def;
      return o;
    }
  };
})();

(function () {
  const def = AS.parts.define,
    L = AS.LIMITS,
    clamp = AS.util.clamp;

  // --- Boards ---
  def({
    kind: 'uno',
    name: 'Arduino Uno',
    category: 'Board',
    prefix: 'uno',
    sockets: true,
    w: 27,
    h: 21,
    hidden: true,
    about: 'The microcontroller board. It runs your sketch.'
  });
  def({
    kind: 'breadboard-half',
    name: 'Breadboard',
    category: 'Board',
    prefix: 'bb',
    sockets: true,
    w: 31,
    h: 18,
    body: { x: 0, y: -1, w: 31, h: 19 },
    about:
      'Holds parts and connects them. The 5 holes of a short row are one connection. The long rows at the edges are for 5V and GND.',
    bom: { text: 'Breadboard, 400 holes' },
    real: ['Some large breadboards have a break in the middle of the long rows.']
  });
  def({
    kind: 'breadboard-full',
    name: 'Large breadboard',
    category: 'Board',
    prefix: 'bb',
    sockets: true,
    w: 64,
    h: 18,
    body: { x: 0, y: -1, w: 64, h: 19 },
    about: 'The same as the breadboard, but with 63 columns.',
    bom: { text: 'Breadboard, 830 holes' },
    real: ['Some large breadboards have a break in the middle of the long rows. Join the two halves with a wire.']
  });

  // --- Note: a text on the work area. It has no legs and no electrical function. ---
  def({
    kind: 'note',
    name: 'Note',
    category: 'Board',
    prefix: 'NOTE',
    free: true,
    pins: [],
    body: { x: 0, y: 0, w: 15, h: 8 },
    props: {
      text: { type: 'text', def: '', max: 200, label: 'Text' },
      color: { type: 'enum', values: ['yellow', 'blue', 'green', 'red'], def: 'yellow', label: 'Color' }
    },
    about: 'A text on the work area. Use it to explain your circuit. It has no electrical function.'
  });

  // --- Resistor, capacitor, diode, transistor ---
  def({
    kind: 'resistor',
    name: 'Resistor',
    category: 'Basic',
    prefix: 'R',
    pins: [
      { name: 'A', x: 0, y: 0 },
      { name: 'B', x: 4, y: 0 }
    ],
    body: { x: 0, y: -0.7, w: 4, h: 1.4 },
    sym: true,
    props: {
      ohms: {
        type: 'number',
        def: 220,
        min: 1,
        max: 1e7,
        unit: 'Ω',
        label: 'Resistance',
        presets: [220, 330, 1000, 4700, 10000, 100000]
      }
    },
    about: 'Limits the current. It has no direction. Use 220 Ω with an LED.',
    els: p => [{ id: 'r', t: 'R', a: 'A', b: 'B', r: Math.max(0.5, +p.ohms || 220) }],
    observe(P, api) {
      const i = (P.st.i = api.avg('r')),
        w = i * i * P.el.r.r;
      P.st.w = w;
      if (w > L.resistorW) api.problem('P_RES_HOT', { w });
    },
    bom: p => ({ text: `Resistor, ${AS.util.ohms(+p.ohms)}` })
  });
  def({
    kind: 'capacitor',
    name: 'Capacitor',
    category: 'Basic',
    prefix: 'C',
    pins: [
      { name: 'P', x: 0, y: 0, label: '+ (long leg)' },
      { name: 'N', x: 1, y: 0, label: '− (stripe)' }
    ],
    body: { x: -0.8, y: -3.4, w: 2.6, h: 3.6 },
    props: {
      uf: {
        type: 'number',
        def: 100,
        min: 0.001,
        max: 4700,
        unit: 'µF',
        label: 'Capacitance',
        presets: [0.1, 1, 10, 100, 470, 1000]
      }
    },
    about: 'Stores charge. It makes voltage changes slow and smooth.',
    els: (p, st) => [{ id: 'c', t: 'C', a: 'P', b: 'N', f: Math.max(1e-10, p.uf * 1e-6), vc: st.vc || 0 }],
    observe(P, api) {
      P.st.v = P.st.vc || 0;
      if (P.props.uf >= 1 && P.st.v < -1) api.problem('P_CAP_REVERSED');
    },
    bom: p => ({ text: `Capacitor, ${AS.util.farads(p.uf * 1e-6)}` }),
    real: ['The stripe on the capacitor marks the negative leg.']
  });
  def({
    kind: 'diode',
    name: 'Diode',
    category: 'Basic',
    prefix: 'D',
    pins: [
      { name: 'A', x: 0, y: 0, label: 'Anode' },
      { name: 'K', x: 4, y: 0, label: 'Cathode (stripe)' }
    ],
    body: { x: 0, y: -0.7, w: 4, h: 1.4 },
    about: 'Lets current flow one way only. The stripe marks the cathode.',
    els: () => [{ id: 'd', t: 'D', a: 'A', b: 'K', vf: 0.65, rs: 0.5 }],
    observe(P, api) {
      P.st.i = api.avg('d');
    },
    bom: { text: 'Diode, 1N4007' },
    real: ['The stripe on the diode marks the cathode.']
  });
  def({
    kind: 'npn',
    name: 'NPN transistor',
    category: 'Basic',
    prefix: 'Q',
    pins: [
      { name: 'E', x: 0, y: 0, label: 'Emitter' },
      { name: 'B', x: 1, y: 0, label: 'Base' },
      { name: 'C', x: 2, y: 0, label: 'Collector' }
    ],
    body: { x: -0.4, y: -2.4, w: 2.8, h: 2.6 },
    about: 'An electronic switch. A small current into the base lets a large current flow from collector to emitter.',
    els: () => [{ id: 'q', t: 'Q', c: 'C', b: 'B', e: 'E', beta: 150 }],
    observe(P, api) {
      const i = (P.st.i = api.avg('q'));
      if (i > L.npnMax) {
        P.st.hot = (P.st.hot || 0) + 1;
        if (P.st.hot > 30) api.problem('P_NPN_HOT', { ma: i * 1000 });
      } else P.st.hot = 0;
    },
    bom: { text: 'NPN transistor, PN2222A' },
    real: [
      'The pin order is not the same for all transistors. PN2222A is E-B-C. BC547 and P2N2222A are C-B-E. Read the datasheet.'
    ]
  });

  // --- LEDs ---
  const LED = { red: [1.8, 10], yellow: [1.9, 10], green: [2.0, 10], blue: [2.8, 15], white: [2.8, 15] };
  // Brightness and damage of one LED.
  function ledState(P, api, id, s, t, dt, code) {
    const i = api.avg(id);
    s.i = i;
    s.b += (Math.min(1, Math.sqrt(Math.max(0, i) / 0.018)) - s.b) * 0.55;
    if (s.b < 0.004) s.b = 0;
    if (i > L.ledBurn) s.hot += dt;
    else s.hot = Math.max(0, s.hot - dt);
    if (s.hot > 300000 || i > L.ledPeak) {
      s.burned = true;
      s.b = 0;
      s.burnI = i;
      api.change(id, { open: true, on: 0 }, t);
    } else if (i > L.ledWarn) api.problem(code, { ma: i * 1000 });
    if (s.burned) api.problem('P_LED_BURNED', { ma: s.burnI * 1000 });
  }
  const newLed = () => ({ i: 0, b: 0, hot: 0, burned: false });
  def({
    kind: 'led',
    name: 'LED',
    category: 'Output',
    prefix: 'LED',
    pins: [
      { name: 'A', x: 0, y: 0, label: 'Anode +, long leg' },
      { name: 'K', x: 1, y: 0, label: 'Cathode −, short leg' }
    ],
    body: { x: -0.6, y: -3.2, w: 2.2, h: 3.4 },
    props: { color: { type: 'enum', values: ['red', 'yellow', 'green', 'blue', 'white'], def: 'red', label: 'Color' } },
    about: 'A light. Current flows from the long leg (+) to the short leg (−). It always needs a resistor.',
    init: newLed,
    els: (p, st) => {
      const [vf, rs] = LED[p.color] || LED.red;
      return [{ id: 'd', t: 'D', a: 'A', b: 'K', vf, rs, open: st.burned }];
    },
    observe(P, api, t, dt) {
      ledState(P, api, 'd', P.st, t, dt, 'P_LED_HOT');
    },
    bom: p => ({ text: `LED, 5 mm, ${p.color}` }),
    real: ['The long leg of an LED is the positive leg.']
  });
  def({
    kind: 'rgb',
    name: 'RGB LED',
    category: 'Output',
    prefix: 'RGB',
    pins: [
      { name: 'R', x: 0, y: 0, label: 'Red' },
      { name: 'COM', x: 1, y: 0, label: 'Cathode −, longest leg' },
      { name: 'G', x: 2, y: 0, label: 'Green' },
      { name: 'B', x: 3, y: 0, label: 'Blue' }
    ],
    body: { x: -0.5, y: -3.6, w: 4, h: 3.8 },
    about: 'Three LEDs in one part: red, green and blue. Mix them to make other colors. Each color needs a resistor.',
    init: () => ({ R: newLed(), G: newLed(), B: newLed() }),
    els: (p, st) =>
      ['R', 'G', 'B'].map(k => {
        const [vf, rs] = LED[{ R: 'red', G: 'green', B: 'blue' }[k]];
        return { id: k, t: 'D', a: k, b: 'COM', vf, rs, open: st[k].burned };
      }),
    observe(P, api, t, dt) {
      for (const k of ['R', 'G', 'B']) ledState(P, api, k, P.st[k], t, dt, 'P_LED_HOT');
    },
    bom: { text: 'RGB LED, 5 mm, common cathode' },
    real: [
      'Buy an RGB LED with a common cathode. The common anode type needs different wires.',
      'Some RGB LEDs have green and blue in a different order. Test each color.'
    ]
  });
  const SEG = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'dp'];
  def({
    kind: 'seg7',
    name: '7-segment display',
    category: 'Output',
    prefix: 'DISP',
    pins: [
      { name: 'g', x: 0, y: 0 },
      { name: 'f', x: 1, y: 0 },
      { name: 'COM1', x: 2, y: 0, label: 'Common cathode −' },
      { name: 'a', x: 3, y: 0 },
      { name: 'b', x: 4, y: 0 },
      { name: 'e', x: 0, y: 6 },
      { name: 'd', x: 1, y: 6 },
      { name: 'COM2', x: 2, y: 6, label: 'Common cathode −' },
      { name: 'c', x: 3, y: 6 },
      { name: 'dp', x: 4, y: 6, label: 'Decimal point' }
    ],
    body: { x: -0.6, y: -0.6, w: 5.2, h: 7.2 },
    internal: () => [['COM1', 'COM2']],
    about: 'Shows one digit with 7 LEDs named a to g. Each segment needs a resistor.',
    init: () => {
      const o = {};
      for (const s of SEG) o[s] = newLed();
      return o;
    },
    els: (p, st) => SEG.map(s => ({ id: s, t: 'D', a: s, b: 'COM1', vf: 1.8, rs: 10, open: st[s].burned })),
    observe(P, api, t, dt) {
      for (const s of SEG) ledState(P, api, s, P.st[s], t, dt, 'P_LED_HOT');
    },
    bom: { text: '7-segment display, 1 digit, common cathode (5161AS)' },
    real: ['The type 5161BS has a common anode. It needs different wires.']
  });

  // --- Buttons, switches and knobs ---
  def({
    kind: 'button',
    name: 'Push button',
    category: 'Input',
    prefix: 'BTN',
    pins: [
      { name: '1a', x: 0, y: 0 },
      { name: '2a', x: 2, y: 0 },
      { name: '1b', x: 0, y: 3 },
      { name: '2b', x: 2, y: 3 }
    ],
    body: { x: -0.4, y: 0.2, w: 2.8, h: 2.6 },
    internal: () => [
      ['1a', '1b'],
      ['2a', '2b']
    ],
    props: { bounce: { type: 'bool', def: true, label: 'Contact bounce (as on a real button)' } },
    about:
      'Connects its left side to its right side while you press it. Put it across the center gap of the breadboard.',
    init: () => ({ down: false, n: 0 }),
    els: (p, st) => [{ id: 's', t: 'SW', a: '1a', b: '2a', closed: st.down }],
    press(P, api, down, t) {
      if (P.st.down === down) return;
      P.st.down = down;
      if (down) P.st.n++;
      const token = (P.st.tok = {});
      api.change('s', { closed: down }, t);
      if (P.props.bounce === false) return;
      let at = t;
      const k = 1 + Math.floor(api.rng() * 3);
      for (let j = 0; j < k; j++) {
        at += 150 + api.rng() * 700;
        api.at(at, (x, Q, a) => {
          if (Q.st.tok === token) a.change('s', { closed: !down }, x);
        });
        at += 80 + api.rng() * 500;
        api.at(at, (x, Q, a) => {
          if (Q.st.tok === token) a.change('s', { closed: down }, x);
        });
      }
    },
    bom: { text: 'Push button, 4 legs' },
    real: ['Two legs of a button are always connected. If the button is always on, turn it by 90 degrees.']
  });
  def({
    kind: 'switch',
    name: 'Slide switch',
    category: 'Input',
    prefix: 'SW',
    pins: [
      { name: '1', x: 0, y: 0 },
      { name: 'C', x: 1, y: 0, label: 'Common' },
      { name: '2', x: 2, y: 0 }
    ],
    body: { x: -0.6, y: -1.5, w: 3.2, h: 1.7 },
    props: { on: { type: 'bool', def: false, label: 'Right position' } },
    controls: [{ prop: 'on', type: 'toggle', label: 'Position' }],
    about: 'Connects the center pin to the left pin or to the right pin.',
    els: p => [
      { id: 'l', t: 'SW', a: '1', b: 'C', closed: !p.on },
      { id: 'r', t: 'SW', a: 'C', b: '2', closed: !!p.on }
    ],
    apply(P, api, t) {
      api.change('l', { closed: !P.props.on }, t);
      api.change('r', { closed: !!P.props.on }, t);
    },
    bom: { text: 'Slide switch, 3 pins' }
  });
  def({
    kind: 'pot',
    name: 'Potentiometer',
    category: 'Input',
    prefix: 'POT',
    pins: [
      { name: '1', x: 0, y: 0, label: 'End (to GND)' },
      { name: 'W', x: 2, y: 0, label: 'Wiper (signal)' },
      { name: '3', x: 4, y: 0, label: 'End (to 5V)' }
    ],
    body: { x: -0.7, y: -5.2, w: 5.4, h: 5.4 },
    props: { pos: { type: 'range', def: 0.5, min: 0, max: 1, label: 'Position' } },
    controls: [
      { prop: 'pos', type: 'knob', min: 0, max: 1, step: 0.01, label: 'Knob', fmt: v => Math.round(v * 100) + ' %' }
    ],
    about: 'A knob. The center pin gives a voltage between the two end pins.',
    els: p => [
      { id: 'a', t: 'R', a: '1', b: 'W', r: 1 + 1e4 * p.pos },
      { id: 'b', t: 'R', a: 'W', b: '3', r: 1 + 1e4 * (1 - p.pos) }
    ],
    apply(P, api, t) {
      const x = clamp(+P.props.pos, 0, 1);
      api.change('a', { r: 1 + 1e4 * x }, t);
      api.change('b', { r: 1 + 1e4 * (1 - x) }, t);
    },
    bom: { text: 'Potentiometer, 10 kΩ' },
    real: ['Small potentiometers have their legs closer together.']
  });

  // --- Sensors ---
  const ldr = lux => Math.min(1e6, 15000 * Math.pow(lux / 10, -0.7));
  def({
    kind: 'ldr',
    name: 'Light sensor',
    category: 'Input',
    prefix: 'LDR',
    pins: [
      { name: 'A', x: 0, y: 0 },
      { name: 'B', x: 2, y: 0 }
    ],
    body: { x: -0.4, y: -2.6, w: 2.8, h: 2.8 },
    sym: true,
    props: { lux: { type: 'range', def: 300, min: 1, max: 1000, label: 'Light', unit: 'lux' } },
    controls: [
      { prop: 'lux', type: 'slider', min: 1, max: 1000, log: true, label: 'Light', fmt: v => Math.round(v) + ' lux' }
    ],
    about:
      'A resistor that changes with light. Light makes its resistance small. Use it together with a 10 kΩ resistor.',
    els: p => [{ id: 'r', t: 'R', a: 'A', b: 'B', r: ldr(p.lux) }],
    apply(P, api, t) {
      api.change('r', { r: ldr(Math.max(1, +P.props.lux)) }, t);
    },
    observe(P, api) {
      P.st.i = api.avg('r');
    },
    bom: { text: 'Light sensor (LDR), GL5528' },
    real: ['Each light sensor is a little different. Measure the values in your room.']
  });
  def({
    kind: 'tmp36',
    name: 'Temperature sensor',
    category: 'Input',
    prefix: 'TMP',
    pins: [
      { name: 'VCC', x: 0, y: 0, label: '5V' },
      { name: 'OUT', x: 1, y: 0, label: 'Signal' },
      { name: 'GND', x: 2, y: 0, label: 'GND' }
    ],
    body: { x: -0.4, y: -2.4, w: 2.8, h: 2.6 },
    props: { temp: { type: 'range', def: 24, min: -10, max: 60, label: 'Temperature', unit: '°C' } },
    controls: [
      {
        prop: 'temp',
        type: 'slider',
        min: -10,
        max: 60,
        step: 0.5,
        label: 'Temperature',
        fmt: v => (+v).toFixed(1) + ' °C'
      }
    ],
    about: 'TMP36. Its output voltage changes with the temperature: 0.5 V is 0 °C, and each 0.01 V is one degree.',
    els: () => [
      { id: 'o', t: 'V', a: 'OUT', b: 'GND', v: 0, r: Infinity },
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 1e5 }
    ],
    apply(P, api, t) {
      const on = api.powered('VCC', 'GND', 2.6);
      api.change('o', { v: 0.5 + 0.01 * P.props.temp, r: on ? 1 : Infinity }, t);
    },
    observe(P, api, t) {
      P.def.apply(P, api, t);
      if (!api.floating('VCC') && !api.floating('GND') && P.net.VCC.v - P.net.GND.v < -2) api.problem('P_TMP_REVERSED');
    },
    bom: { text: 'Temperature sensor, TMP36' },
    real: [
      'Look at the flat side of the TMP36. The pins are 5V, signal, GND from left to right.',
      'Remove power if the sensor gets hot. A hot sensor is the wrong way around.'
    ]
  });
  def({
    kind: 'lm35',
    name: 'LM35 sensor',
    category: 'Input',
    prefix: 'LM',
    pins: [
      { name: 'VCC', x: 0, y: 0, label: '5V' },
      { name: 'OUT', x: 1, y: 0, label: 'Signal' },
      { name: 'GND', x: 2, y: 0, label: 'GND' }
    ],
    body: { x: -0.4, y: -2.4, w: 2.8, h: 2.6 },
    props: { temp: { type: 'range', def: 24, min: 2, max: 100, label: 'Temperature', unit: '°C' } },
    controls: [
      {
        prop: 'temp',
        type: 'slider',
        min: 2,
        max: 100,
        step: 0.5,
        label: 'Temperature',
        fmt: v => (+v).toFixed(1) + ' °C'
      }
    ],
    about: 'LM35. A temperature sensor. Each 0.01 V at its output is one degree, so 0.24 V is 24 °C.',
    els: () => [
      { id: 'o', t: 'V', a: 'OUT', b: 'GND', v: 0, r: Infinity },
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 8e4 }
    ],
    apply(P, api, t) {
      const on = api.powered('VCC', 'GND', 4);
      api.change('o', { v: 0.01 * P.props.temp, r: on ? 1 : Infinity }, t);
    },
    observe(P, api, t) {
      P.def.apply(P, api, t);
    },
    bom: { text: 'Temperature sensor LM35' },
    real: ['The LM35 needs 4 V or more. Do not connect it to 3.3V.']
  });
  def({
    kind: 'soil',
    name: 'Soil moisture sensor',
    category: 'Input',
    prefix: 'SOIL',
    pins: [
      { name: 'GND', x: 0, y: 0 },
      { name: 'VCC', x: 1, y: 0 },
      { name: 'OUT', x: 2, y: 0, label: 'Signal' }
    ],
    body: { x: -0.9, y: -8.6, w: 3.8, h: 8.8 },
    props: { wet: { type: 'range', def: 40, min: 0, max: 100, label: 'Water in the soil', unit: '%' } },
    controls: [
      {
        prop: 'wet',
        type: 'slider',
        min: 0,
        max: 100,
        step: 1,
        label: 'Water in the soil',
        fmt: v => Math.round(v) + ' %'
      }
    ],
    about: 'Measures how wet the soil is. Dry soil gives a high voltage, about 3 V. Wet soil gives about 1.3 V.',
    els: () => [
      { id: 'o', t: 'V', a: 'OUT', b: 'GND', v: 0, r: Infinity },
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 1000 }
    ],
    apply(P, api, t) {
      api.change('o', { v: 3 - 0.017 * P.props.wet, r: api.powered('VCC', 'GND', 3.2) ? 100 : Infinity }, t);
    },
    observe(P, api, t) {
      P.def.apply(P, api, t);
    },
    bom: { text: 'Capacitive soil moisture sensor' },
    real: [
      'Each sensor gives different numbers. Measure dry air and a glass of water first. Then set your limits.',
      'Keep the electronic parts at the top of the sensor dry.'
    ]
  });
  def({
    kind: 'pir',
    name: 'Motion sensor',
    category: 'Input',
    prefix: 'PIR',
    pins: [
      { name: 'VCC', x: 0, y: 0 },
      { name: 'OUT', x: 1, y: 0 },
      { name: 'GND', x: 2, y: 0 }
    ],
    body: { x: -1.6, y: -5.4, w: 5.2, h: 5.6 },
    controls: [{ type: 'button', act: 'motion', label: 'Move' }],
    about: 'Its output goes HIGH for 2 seconds when something warm moves.',
    init: () => ({ until: 0, on: false }),
    els: () => [
      { id: 'o', t: 'V', a: 'OUT', b: 'GND', v: 0, r: Infinity, code: 0, keyed: true },
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 1e5 }
    ],
    act(P, api, name, t) {
      P.st.until = t + 2e6;
      P.def.observe(P, api, t);
    },
    apply(P, api, t) {
      P.def.observe(P, api, t);
    },
    observe(P, api, t) {
      const on = (P.st.on = t < P.st.until);
      api.out('o', api.powered() ? on : null, t, 3.3, 100);
    },
    bom: { text: 'Motion sensor, HC-SR501' },
    real: [
      'The pin order of motion sensors is not always the same. Read the labels below the white dome.',
      'A real motion sensor needs 30 to 60 seconds to start.'
    ]
  });
  def({
    kind: 'dht11',
    name: 'DHT11 sensor',
    category: 'Input',
    prefix: 'DHT',
    pins: [
      { name: 'OUT', x: 0, y: 0, label: 'Data' },
      { name: 'VCC', x: 1, y: 0 },
      { name: 'GND', x: 2, y: 0 }
    ],
    body: { x: -0.9, y: -5.6, w: 3.8, h: 5.8 },
    props: {
      temp: { type: 'range', def: 24, min: 0, max: 50, label: 'Temperature', unit: '°C' },
      hum: { type: 'range', def: 45, min: 20, max: 90, label: 'Humidity', unit: '%' }
    },
    controls: [
      { prop: 'temp', type: 'slider', min: 0, max: 50, step: 1, label: 'Temperature', fmt: v => Math.round(v) + ' °C' },
      { prop: 'hum', type: 'slider', min: 20, max: 90, step: 1, label: 'Humidity', fmt: v => Math.round(v) + ' %' }
    ],
    about: 'Measures temperature and humidity. Use the DHT library to read it.',
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 5000 },
      { id: 'u', t: 'R', a: 'OUT', b: 'VCC', r: 1e4 }
    ],
    bom: { text: 'Temperature and humidity sensor, DHT11 module' },
    real: ['Some DHT11 modules have a different pin order. Read the labels on the module.']
  });
  def({
    kind: 'sonar',
    name: 'Distance sensor',
    category: 'Input',
    prefix: 'SONAR',
    pins: [
      { name: 'VCC', x: 0, y: 0 },
      { name: 'TRIG', x: 1, y: 0 },
      { name: 'ECHO', x: 2, y: 0 },
      { name: 'GND', x: 3, y: 0 }
    ],
    body: { x: -7, y: -8.6, w: 17, h: 8.4 },
    props: {
      cm: { type: 'range', def: 60, min: 2, max: 400, label: 'Distance', unit: 'cm' },
      mount: {
        type: 'enum',
        values: ['fixed', 'servo'],
        def: 'fixed',
        label: 'Place',
        names: { fixed: 'Fixed', servo: 'On the arm of the servo' }
      }
    },
    controls: [
      {
        prop: 'cm',
        type: 'slider',
        min: 2,
        max: 400,
        log: true,
        label: 'Distance',
        fmt: v => (v < 10 ? (+v).toFixed(1) : Math.round(v)) + ' cm'
      }
    ],
    about: 'HC-SR04. It sends a sound pulse and measures the time until the echo comes back.',
    init: () => ({ busy: false, up: 0, pings: 0 }),
    els: () => [
      { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 400 },
      { id: 'tl', t: 'R', a: 'TRIG', b: 'GND', r: 6e6 },
      { id: 'echo', t: 'V', a: 'ECHO', b: 'GND', v: 0, r: Infinity, code: 0, keyed: true }
    ],
    inputs: ['TRIG'],
    input(P, api, pin, lv, t) {
      AS.sonarInput(P, api, lv, t, 'echo', () => AS.sonarScene(P));
    },
    observe(P, api, t) {
      if (!api.powered()) api.out('echo', null, t);
      else if (P.el.echo.code === 0) api.out('echo', 0, t);
    },
    apply(P, api, t) {
      P.def.observe(P, api, t);
    },
    bom: { text: 'Distance sensor, HC-SR04' }
  });
  // The distance that the sensor sees. On the arm of a servo, the object is at 60 to 80 degrees and a wall is behind it.
  AS.sonarScene = P => {
    const cm = +P.props.cm;
    if (P.props.mount !== 'servo') return cm;
    const s = [...P.api.circuit.P.values()].find(q => q.kind === 'servo'),
      a = s ? s.st.angle : 90,
      wall = 150 / Math.max(0.5, Math.sin((a * Math.PI) / 180));
    return a >= 60 && a <= 80 ? Math.min(cm, wall) : wall;
  };
  // The HC-SR04 protocol. The robot car uses it too.
  AS.sonarInput = function (P, api, lv, t, el, cm) {
    const s = P.st;
    if (lv) {
      s.up = t;
      return;
    }
    if (s.busy || t - s.up < 9 || !api.powered(P.net.VCC ? 'VCC' : '5V')) return;
    s.busy = true;
    s.pings++;
    const d = cm(),
      w = d > 400 || d < 0 ? 38000 : Math.max(2, d) * 58.31;
    api.at(t + 450, (x, Q, a) => {
      a.out(el, 1, x);
      a.at(x + w, (y, Q2, b) => {
        b.out(el, 0, y);
        b.at(y + 200, (z, Q3) => {
          Q3.st.busy = false;
        });
      });
    });
  };
})();
