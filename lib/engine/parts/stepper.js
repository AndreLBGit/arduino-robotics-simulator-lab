import AS from '../../as.js';

// The coils IN1 to IN4 pull the magnet to 0, 90, 180 and 270 degrees. 512 turns of the magnet are one turn of the shaft.
const COILS = ['IN1', 'IN2', 'IN3', 'IN4'],
  DEGREES_PER_US = 90 / 1800,
  GEAR = 512,
  wrap = a => ((((a + 180) % 360) + 360) % 360) - 180;

function moveMagnet(s, t) {
  const d = s.to - s.pos,
    max = DEGREES_PER_US * Math.max(0, t - s.t);
  if (s.hold) s.pos += Math.sign(d) * Math.min(Math.abs(d), max);
  s.t = t;
  s.angle = s.pos / GEAR;
}
// "ideal" is the place of a magnet that follows each step immediately. Gives the size of the last step.
// The real magnet loses 4 steps when it is more than 3 steps away from this place.
function followStep(P, api, dir) {
  const s = P.st;
  if (dir === null) return 0;
  const d = wrap(dir - s.ideal);
  if (Math.abs(d) < 179) s.ideal += d;
  const gap = s.ideal - s.pos;
  if (Math.abs(gap) > 260) {
    s.ideal -= 360 * Math.sign(gap);
    const why = s.quick ? 'lost' : 'cuts';
    if (++s[why] > 1) api.problem('P_STEP_FAST', { off: !s.quick });
  }
  return Math.abs(d);
}
// A sketch changes one pin after the other, so there are short states between two steps. This finds the complete steps.
function findSteps(P, api, n, dir, t) {
  const s = P.st,
    time = t - s.since;
  if (s.n && time >= 100) {
    s.peak = s.dir;
    s.short = time * DEGREES_PER_US < followStep(P, api, s.dir);
  }
  if (!n) followStep(P, api, s.peak);
  else if (!s.n && time >= 1000) {
    s.quick = s.short = false; // The motor starts again after a pause with no current.
    s.peak = dir;
  } else if (n >= s.n || s.n > 2) {
    if (s.short) s.quick = true; // The next step comes before the magnet can complete this one.
    s.peak = dir;
  }
  Object.assign(s, { n, dir, since: t });
}

AS.parts.define({
  kind: 'stepper',
  name: 'Stepper motor',
  category: 'Output',
  prefix: 'STEP',
  free: true,
  pins: [
    ...COILS.map((name, x) => ({ name, x, y: 0 })),
    { name: 'GND', x: 5, y: 0, label: '−' },
    { name: 'VCC', x: 6, y: 0, label: '+ (5V)' }
  ],
  body: { x: -2, y: -16, w: 10, h: 15.6 },
  about:
    'A motor that turns in small steps. 2048 steps make one full turn. Its driver board needs four pins and 5V. Use the Stepper library.',
  init: () => ({
    pos: 0,
    to: 0,
    t: 0,
    on: [],
    hold: false,
    bad: 0,
    angle: 0,
    rpm: 0,
    from: 0,
    // The state of followStep() and findSteps()
    ideal: 0,
    n: 0,
    dir: null,
    peak: null,
    since: 0,
    short: false,
    quick: false,
    lost: 0,
    cuts: 0
  }),
  els: () => [
    ...COILS.map(a => ({ id: a, t: 'R', a, b: 'GND', r: 5000 })),
    { id: 'l', t: 'R', a: 'VCC', b: 'GND', r: 5000 }
  ],
  inputs: COILS,
  input(P, api, pin, lv, t) {
    P.def.drive(P, api, t);
  },
  drive(P, api, t) {
    const s = P.st,
      power = api.powered('VCC', 'GND', 4),
      on = COILS.map(k => power && !!api.in(k)),
      n = on.filter(Boolean).length;
    if (on.join() === s.on.join()) return;
    moveMagnet(s, t);
    // Two opposite coils pull with the same force, so the magnet does not move.
    if (n === 2 && on[0] === on[2]) {
      const token = (s.tok = {});
      api.at(t + 1000, (x, Q, a) => {
        if (Q.st.tok === token && ++Q.st.bad > 2) a.problem('P_STEP_ORDER');
      });
    } else s.tok = null;
    s.on = on;
    api.change('l', { r: n ? 60 / n : 5000 }, t);
    const x = on[0] - on[2],
      y = on[1] - on[3];
    s.hold = !!(x || y);
    const dir = s.hold ? (Math.atan2(y, x) * 180) / Math.PI : null;
    findSteps(P, api, n, dir, t);
    if (!s.hold) return;
    const d = wrap(dir - s.pos);
    s.to = Math.abs(d) > 179 ? s.pos : s.pos + d;
  },
  observe(P, api, t) {
    P.def.drive(P, api, t);
  },
  tickUs: 20000,
  tick(P, api, t, us) {
    const s = P.st;
    moveMagnet(s, t);
    s.rpm += ((s.angle - s.from) / 360 / (us / 6e7) - s.rpm) * 0.2;
    s.from = s.angle;
  },
  bom: { text: 'Stepper motor 28BYJ-48 (5 V) with driver board ULN2003' },
  real: [
    'Write the pins in the order IN1, IN3, IN2, IN4 in the sketch. The Stepper library needs this order.',
    'Do not use more than 15 turns per minute. The motor then loses steps.',
    'Use a separate 5 V supply for the motor when the board resets. Connect the two GND lines.'
  ]
});
