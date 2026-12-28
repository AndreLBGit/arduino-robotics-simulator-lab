import AS from '../../as.js';
import { i2cElements } from './i2c.js';

const { Y2K, fromBcd } = AS.clock,
  CENTURY = 36525 * 86400,
  MIN_VOLTS = 2.3,
  REGISTERS = 19,
  CONTROL = 14,
  STATUS = 15,
  TEMPERATURE = 17,
  LOST_TIME = 0x80;

function readRegisters(P, t) {
  const s = P.def.now(P, t),
    r = new Array(REGISTERS).fill(0);
  AS.clock.registers(AS.clock.fields(s), AS.clock.weekday(s)).forEach((v, i) => (r[i] = v));
  r[CONTROL] = P.st.ctrl;
  r[STATUS] = P.st.lost ? LOST_TIME : 0;
  r[TEMPERATURE] = 25;
  return r;
}
function hourOf(register) {
  const twelveHours = register & 0x40,
    pm = register & 0x20;
  return twelveHours ? (fromBcd(register & 0x1f) % 12) + (pm ? 12 : 0) : fromBcd(register & 0x3f);
}
const microsecondsOf = r =>
  Date.UTC(
    2000 + fromBcd(r[6]),
    fromBcd(r[5] & 0x1f) - 1,
    fromBcd(r[4] & 0x3f),
    hourOf(r[2]),
    fromBcd(r[1] & 0x7f),
    fromBcd(r[0] & 0x7f)
  ) * 1e3;

AS.parts.define({
  kind: 'ds3231',
  name: 'Clock DS3231',
  category: 'Input',
  prefix: 'RTC',
  free: true,
  pins: [
    { name: 'GND', x: 0, y: 0 },
    { name: 'VCC', x: 1, y: 0 },
    { name: 'SDA', x: 2, y: 0, label: 'SDA (to A4)' },
    { name: 'SCL', x: 3, y: 0, label: 'SCL (to A5)' }
  ],
  body: { x: -3, y: -11.4, w: 9, h: 11 },
  props: {
    time: { type: 'time', def: '2026-01-01T12:00:00', label: 'Date and time' },
    battery: { type: 'bool', def: true, label: 'Battery in the clock' }
  },
  about:
    'Keeps the date and the time. Its battery keeps them when the Uno has no power. With no battery it starts at 1 January 2000. Use the RTClib library.',
  // us: the time of the clock minus the time of the simulator. from: the time in the panel that set the clock.
  // The bench draws a part with no run. Then there is no circuit.
  init(p, circuit, id) {
    const t = circuit ? circuit.env.now() : 0,
      old = circuit?.env.kept?.get(id),
      s = { us: 0, from: p.time, lost: !p.battery, reg: 0, ctrl: 0x1c };
    if (!p.battery) s.us = Y2K * 1e6 - t;
    else if (old && old.from === p.time) Object.assign(s, { us: old.us - t, lost: old.lost });
    else s.us = (AS.clock.read(p.time) ?? Y2K) * 1e6 - t;
    return s;
  },
  keep: (P, t) => ({ us: P.st.us + t, from: P.st.from, lost: P.st.lost }),
  // After the year 2099 the chip starts at 2000 again.
  now(P, t) {
    const s = Math.floor((P.st.us + t) / 1e6) - Y2K;
    return Y2K + (((s % CENTURY) + CENTURY) % CENTURY);
  },
  els: () => i2cElements(1500),
  // After Stop, the bench shows the time that the battery keeps for the next run.
  shown(part, P, running) {
    if (P && P.st.from === part.props.time && (running || part.props.battery))
      return { s: P.def.now(P, P.api.t), lost: P.st.lost };
    return part.props.battery ? { s: AS.clock.read(part.props.time) ?? Y2K, lost: false } : { s: Y2K, lost: true };
  },
  // With no "from", apply() sets the clock also when the time in the panel is the same as before.
  set(P, prop) {
    if (prop === 'time') P.st.from = null;
  },
  apply(P, api, t) {
    const s = P.st,
      v = AS.clock.read(P.props.time);
    if (P.props.time === s.from || v === null) return;
    Object.assign(s, { us: v * 1e6 - t, from: P.props.time, lost: false });
  },
  observe(P, api, t) {
    if (P.props.battery || api.powered('VCC', 'GND', MIN_VOLTS)) return;
    P.st.us = Y2K * 1e6 - t;
    P.st.lost = true;
  },
  i2c: {
    addr: () => 0x68,
    min: MIN_VOLTS,
    write(P, bytes, t) {
      if (!bytes.length) return;
      const s = P.st,
        r = readRegisters(P, t),
        // A write to the seconds starts a new second.
        part = bytes.length > 1 && bytes[0] === 0 ? 0 : (((s.us + t) % 1e6) + 1e6) % 1e6;
      let set = false;
      s.reg = bytes[0] % REGISTERS;
      for (const b of bytes.slice(1)) {
        if (s.reg < 7) {
          r[s.reg] = b;
          set = true;
        } else if (s.reg === CONTROL) s.ctrl = b;
        else if (s.reg === STATUS) s.lost = s.lost && !!(b & LOST_TIME);
        s.reg = (s.reg + 1) % REGISTERS;
      }
      if (!set) return;
      s.us = microsecondsOf(r) + part - t;
    },
    read(P, n, t) {
      const s = P.st,
        r = readRegisters(P, t);
      return Array.from({ length: n }, () => {
        const v = r[s.reg];
        s.reg = (s.reg + 1) % REGISTERS;
        return v;
      });
    }
  },
  bom: { text: 'Real time clock module DS3231 with battery' },
  real: [
    'A new clock does not have the correct time. Set it one time with rtc.adjust().',
    'Some modules charge the battery. Use an LIR2032 battery there, because a CR2032 battery can break.'
  ]
});
