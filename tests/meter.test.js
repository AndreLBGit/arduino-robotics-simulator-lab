// The multimeter: each dial, the fuses, and proof that the meter changes nothing except the electrical load.
import { faults, lastLine } from './helpers.js';

export default ({ AS, test, near, eq, ok, run }) => {
  const EMPTY = 'void setup() {} void loop() {}',
    HIGH8 = 'void setup() { pinMode(8, OUTPUT); digitalWrite(8, HIGH); } void loop() {}',
    PWM9 = 'void setup() { pinMode(9, OUTPUT); analogWrite(9, 128); } void loop() {}';
  const at = s => {
    const [part, pin] = s.includes('.') ? s.split('.') : [/^([a-j]|[tb][pn])\d+$/.test(s) ? 'bb1' : 'uno', s];
    return { part, pin };
  };
  const meterAt = (dial, red, com) => {
    const m = new AS.Meter(dial);
    m.setProbe(0, at(red));
    m.setProbe(1, at(com));
    return m;
  };
  const meterIn = (dial, wire) => {
    const m = new AS.Meter(dial);
    m.setWire(wire);
    return m;
  };
  /** Starts the sketch with the meter and gives the display after some time. */
  const live = (project, code, m, ms = 700) => {
    const s = new AS.Sim(project);
    project.code = code;
    s.connect(m);
    ok(s.start(), 'the sketch does not start');
    s.runFor(ms);
    return { s, ...m.read(s) };
  };
  const stopped = (project, m) => m.read(new AS.Sim(project));

  const divider = (top, bottom) =>
    AS.mk()
      .power()
      .wire('a5', 'bp3')
      .put('resistor', 'R1', 'c5', { ohms: top })
      .put('resistor', 'R2', 'd9', { ohms: bottom })
      .wire('a13', 'bn5')
      .done();
  const led = (color = 'red') =>
    AS.mk()
      .gnd()
      .wire('8', 'a19')
      .put('resistor', 'R1', 'c19', { ohms: 220 })
      .put('led', 'LED1', 'e23', { color })
      .wire('a24', 'bn20')
      .done();
  const wireOf = (project, name) =>
    project.wires.find(w => [w.a, w.b].some(e => e.part + '.' + e.pin === name || e.pin === name)).id;

  // ---------- Voltage ----------
  test('the voltage of a divider', () => {
    const r = live(divider(10000, 10000), EMPTY, meterAt('vdc', 'b9', 'bn1'));
    eq(r.state, 'ok');
    near(r.v, 2.5, 0.025);
    eq([r.text, r.unit], ['2.50', 'V']);
  });
  test('swapped probes give a minus sign', () => {
    const m = meterAt('vdc', 'b9', 'bn1');
    m.swap();
    const r = live(divider(10000, 10000), EMPTY, m);
    near(r.v, -2.5, 0.025);
    eq(r.text, '-2.50');
  });
  test('the meter loads a divider of 1 MΩ and 1 MΩ', () => {
    const r = live(divider(1e6, 1e6), EMPTY, meterAt('vdc', 'b9', 'bn1')),
      lower = 1 / (1 / 1e6 + 1 / 1e7);
    near(r.v, (5 * lower) / (1e6 + lower), 0.003);
    ok(r.v < 2.4, 'the meter shows no load error');
  });
  test('PWM: V DC shows the mean and V AC shows the RMS value', () => {
    const duty = 128 / 255;
    near(live(AS.mk().done(), PWM9, meterAt('vdc', '9', 'GND1')).v, 5 * duty, 0.02);
    near(live(AS.mk().done(), PWM9, meterAt('vac', '9', 'GND1')).v, 5 * Math.sqrt(duty * (1 - duty)), 0.02);
    near(live(AS.mk().done(), HIGH8, meterAt('vac', '8', 'GND1')).v, 0, 0.001);
  });
  test('three values each second', () => {
    const p = AS.mk().done(),
      m = meterAt('vdc', '8', 'GND1');
    eq(live(p, HIGH8, m, 300).state, 'wait');
    eq(live(p, HIGH8, m, 340).state, 'ok');
    const { s } = live(p, HIGH8, m, 1010),
      seen = new Set([m.value]);
    for (let i = 0; i < 50; i++) {
      s.runFor(20);
      seen.add(m.value);
    }
    eq(seen.size, 4);
  });
  test('a point with no connection shows no number', () => {
    const r = live(AS.mk().done(), EMPTY, meterAt('vdc', 'a5', 'GND1'));
    eq([r.state, r.text], ['unknown', '- - -']);
    eq(live(AS.mk().done(), EMPTY, meterAt('vac', '7', 'GND1')).state, 'unknown');
  });

  test('a battery with no wire to the Uno has its true voltage', () => {
    const b = () => AS.mk().at('battery', 'BAT1', 40, 20, { volts: '6' }),
      split = b()
        .put('resistor', 'R1', 'c5', { ohms: 1000 })
        .put('resistor', 'R2', 'd9', { ohms: 1000 })
        .wire('BAT1.P', 'a5')
        .wire('BAT1.N', 'a13');
    const v = (p, red, com) => live(p.done(), EMPTY, meterAt('vdc', red, com));
    near(v(b(), 'BAT1.P', 'BAT1.N').v, 6, 0.01);
    near(v(b(), 'BAT1.N', 'BAT1.P').v, -6, 0.01);
    near(v(split, 'b9', 'BAT1.N').v, 3, 0.01);
    eq(v(split, 'b9', 'GND1').state, 'unknown');
    eq(v(b().at('battery', 'BAT2', 50, 20), 'BAT1.P', 'BAT2.N').state, 'unknown');
  });
  test('an open contact and a diode that blocks are not a path', () => {
    const base = () => AS.mk().at('battery', 'BAT1', 40, 20).wire('BAT1.P', 'a5').wire('BAT1.N', 'a20');
    const button = base().put('button', 'BTN1', 'e5').done(),
      right = AS.netlist(button).leads.find(l => l.part === 'BTN1' && l.pin === '2a').hole.pin,
      m = meterAt('vdc', right, 'BAT1.N'),
      { s, state } = live(button, EMPTY, m);
    eq(state, 'unknown');
    s.press('BTN1', true);
    s.runFor(700);
    near(m.read(s).v, 6, 0.01);
    eq(live(base().put('diode', 'D1', 'c1').done(), EMPTY, meterAt('vdc', 'a1', 'BAT1.N')).state, 'unknown');
  });

  // ---------- Current ----------
  test('the current of an LED, in series in a wire', () => {
    for (const [dial, own] of [
      ['ma', 1],
      ['a10', 0.01]
    ]) {
      const p = led(),
        r = live(p, HIGH8, meterIn(dial, wireOf(p, '8')));
      near(Math.abs(r.v) * 1000, (3.2 / (220 + 25 + 10 + own)) * 1000, 0.02, dial);
      ok(r.s.part('LED1').st.b > 0.5, 'the LED is dark');
      eq(faults(r.s), []);
    }
  });
  test('the wire is open: a blown fuse stops the current', () => {
    const p = led(),
      m = meterIn('ma', wireOf(p, '8'));
    m.blown.add('ma');
    const r = live(p, HIGH8, m);
    eq([r.state, r.text], ['fuse', '0.00']);
    eq(r.s.part('LED1').st.b, 0);
  });
  test('the fuse blows across 5 V after 10 ms, and a new fuse works', () => {
    for (const dial of ['ma', 'a10']) {
      const p = led(),
        m = meterAt(dial, '5V', 'GND1'),
        s = live(p, HIGH8, m, 9).s;
      ok(!m.blown.has(dial), 'the fuse is open too soon');
      s.runFor(8);
      eq(m.read(s).state, 'fuse');
      s.runFor(500);
      eq(s.state, 'running');
      eq(faults(s), []);
      m.newFuse();
      m.setWire(wireOf(p, '8'));
      s.connect(m);
      s.runFor(700);
      const r = m.read(s);
      eq(r.state, 'ok');
      near(Math.abs(r.v), 0.0125, 0.0002);
    }
  });
  test('a blown fuse in the emitter wire of a motor transistor gives no false problem', () => {
    const L = AS.lessons.find(l => l.id === 'L14'),
      p = L.steps.find(q => q.id === 'run').sol?.() || L.solution(),
      emitter = p.parts.find(q => q.kind === 'npn'),
      hole = AS.netlist(p).leads.find(l => l.part === emitter.id && l.pin === 'E').hole,
      row = AS.geom.strip('breadboard-half', hole.pin),
      wire = p.wires.find(w =>
        [w.a, w.b].some(e => e.part === 'bb1' && AS.geom.strip('breadboard-half', e.pin) === row)
      ),
      s = new AS.Sim(p),
      m = meterIn('ma', wire.id);
    s.connect(m);
    s.start();
    s.runFor(2500);
    eq(m.read(s).state, 'fuse');
    eq(faults(s), []);
  });
  test('the fuse of one input does not change the other input', () => {
    const m = meterAt('ma', '5V', 'GND1');
    live(AS.mk().done(), EMPTY, m, 50);
    m.setDial('vdc');
    near(live(AS.mk().done(), EMPTY, m).v, 5, 0.01);
    m.setDial('ma');
    eq(m.read(new AS.Sim(AS.mk().done())).state, 'fuse');
  });

  // ---------- Resistance ----------
  const loose = (ohms, more) => {
    const b = AS.mk().put('resistor', 'R1', 'c5', { ohms });
    if (more) b.put('resistor', 'R2', 'd5', { ohms: more });
    return b.done();
  };
  test('resistance: 220 Ω and each range', () => {
    const show = ohms => {
      const r = stopped(loose(ohms), meterAt('ohm', 'a5', 'a9'));
      return `${r.text} ${r.unit}`;
    };
    eq([1, 220, 4700, 47000, 1e6, 1e7].map(show), ['1.0 Ω', '0.220 kΩ', '4.70 kΩ', '47.0 kΩ', '1.000 MΩ', '10.00 MΩ']);
  });
  test('two parallel resistors', () => near(stopped(loose(1000, 1000), meterAt('ohm', 'a5', 'a9')).v, 500, 0.5));
  test('a parallel path in the circuit changes the value', () => {
    const p = divider(1000, 1000);
    p.parts.push({ id: 'R3', kind: 'resistor', x: 5, y: 10, rot: 0, props: { ohms: 1000 } });
    p.wires.push({ id: 'x1', a: at('b13'), b: at('b20'), color: '#000', via: [] });
    near(stopped(p, meterAt('ohm', 'b5', 'b9')).v, 500, 0.5);
  });
  test('without power, 5V and GND have no voltage', () => {
    near(stopped(divider(1000, 2200), meterAt('ohm', '5V', 'GND1')).v, 3200, 1);
    eq(stopped(AS.mk().done(), meterAt('ohm', '5V', 'GND1')).state, 'ol');
    eq(stopped(AS.mk().done(), meterAt('ohm', '8', 'GND1')).state, 'ol');
  });
  test('an open path shows OL', () => {
    const r = stopped(AS.mk().done(), meterAt('ohm', 'a5', 'a9'));
    eq([r.state, r.text], ['ol', 'OL']);
  });
  test('a motor is a coil, and a battery and a capacitor are open', () => {
    const p = AS.mk()
      .at('motor', 'M1', 40, 20)
      .at('battery', 'BAT1', 50, 20)
      .put('capacitor', 'C1', 'e5', { uf: 100 })
      .done();
    near(stopped(p, meterAt('ohm', 'M1.A', 'M1.B')).v, 8, 0.1);
    eq(stopped(p, meterAt('ohm', 'BAT1.P', 'BAT1.N')).state, 'ol');
    eq(stopped(p, meterAt('ohm', 'a5', 'a6')).state, 'ol');
  });
  test('continuity: the sound starts below 50 Ω', () => {
    const beep = ohms => stopped(loose(ohms), meterAt('beep', 'a5', 'a9')).beep;
    eq([1, 49, 51, 1000].map(beep), [true, true, false, false]);
    eq(stopped(AS.mk().done(), meterAt('beep', 'a5', 'e5')).beep, true);
    eq(stopped(AS.mk().done(), meterAt('beep', 'a5', 'f5')).beep, false);
    eq(stopped(loose(1), meterAt('ohm', 'a5', 'a9')).beep, false);
  });
  test('continuity of a pressed and a released button, and of a switch', () => {
    const p = AS.mk().put('button', 'BTN1', 'e5').put('switch', 'SW1', 'c20', { on: false }).done(),
      hole = pin => AS.netlist(p).leads.find(l => l.part === 'BTN1' && l.pin === pin).hole.pin,
      m = meterAt('beep', hole('1a'), hole('2a')),
      s = new AS.Sim(p),
      beep = () => m.read(s).beep;
    eq(beep(), false);
    s.press('BTN1', true);
    eq(beep(), true);
    s.press('BTN1', false);
    eq(beep(), false);
    s.start();
    s.press('BTN1', true);
    s.runFor(50);
    s.stop();
    eq(beep(), true);
    s.press('BTN1', false);
    eq(beep(), false);
    const contact = on => {
      p.parts.find(q => q.id === 'SW1').props.on = on;
      return stopped(p, meterAt('beep', 'a21', 'a22')).beep;
    };
    eq([contact(false), contact(true)], [false, true]);
  });
  test('diode and LED: the forward voltage, or OL in the other direction', () => {
    const p = AS.mk().put('diode', 'D1', 'c5').put('led', 'LED1', 'e12', { color: 'red' });
    p.put('led', 'LED2', 'e16', { color: 'white' });
    const v = (a, b) => stopped(p.done(), meterAt('diode', a, b));
    near(v('a5', 'a9').v, 0.65, 0.005);
    near(v('a12', 'a13').v, 1.81, 0.01);
    near(v('a16', 'a17').v, 2.815, 0.01);
    eq([v('a9', 'a5').state, v('a13', 'a12').text], ['ol', 'OL']);
  });

  // ---------- When a dial works ----------
  test('resistance needs a stopped sketch, and voltage needs a running sketch', () => {
    for (const dial of ['ohm', 'beep', 'diode'])
      eq(live(loose(220), EMPTY, meterAt(dial, 'a5', 'a9'), 50).state, 'stop');
    for (const dial of ['vdc', 'vac', 'ma', 'a10']) eq(stopped(loose(220), meterAt(dial, 'a5', 'a9')).state, 'run');
  });
  test('a dial for a stopped sketch adds nothing during a run', () => {
    const code =
      'void setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); Serial.println(digitalRead(2)); } void loop() {}';
    for (const dial of ['ohm', 'beep', 'diode']) {
      const { s } = live(AS.mk().done(), code, meterAt(dial, '2', 'GND1'), 100);
      eq([lastLine(s), s.circuit.probe], ['1', null], dial);
    }
  });
  test('the range has 1999 counts', () => {
    const f = v => AS.Meter.format(v, AS.DIALS.vdc.ranges).text;
    eq([1.999, 2, 19.99, 20, 199.9, 200, 0, -0.0001].map(f), [
      '1.999',
      '2.00',
      '19.99',
      '20.0',
      '199.9',
      'OL',
      '0.000',
      '0.000'
    ]);
  });
  test('a deleted part or wire takes the meter away', () => {
    const p = led(),
      w = wireOf(p, '8'),
      m = meterIn('ma', w),
      { s } = live(p, HIGH8, m);
    ok(s.circuit.probe, 'the meter is not in the circuit');
    p.wires = p.wires.filter(q => q.id !== w);
    m.prune(p);
    s.update(p);
    eq([m.wire, s.circuit.probe, m.read(s).state], [null, null, 'open']);
    m.setDial('vdc');
    m.setProbe(0, at('bb1.a19'));
    m.setProbe(1, at('GND1'));
    s.connect(m);
    ok(s.circuit.probe);
    p.parts = p.parts.filter(q => q.id === 'uno');
    p.wires = [];
    s.update(p);
    m.prune(p);
    eq([m.probes[0], s.circuit.probe], [null, null]);
    s.connect(null);
    s.runFor(50);
    eq(s.state, 'running');
  });
  test('without a meter the nets are the same', () => {
    const p = led(),
      a = AS.netlist(p),
      b = AS.netlist(p, 'no-wire');
    for (const h of AS.geom.SOCKETS['breadboard-half']) eq(a.netOf('bb1', h.name), b.netOf('bb1', h.name));
    const open = AS.netlist(p, wireOf(p, '8'));
    eq(a.netOf('bb1', 'a19'), a.netOf('uno', '8'));
    ok(open.netOf('bb1', 'a19') !== open.netOf('uno', '8'));
  });

  // ---------- The meter does not change the sketch ----------
  const LCD = `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() { lcd.init(); lcd.backlight(); lcd.print("Hello"); } void loop() {}`,
    OLED = `#include <Wire.h>
#include <Adafruit_SSD1306.h>
Adafruit_SSD1306 display(128, 64, &Wire, -1);
void setup() { display.begin(SSD1306_SWITCHCAPVCC, 0x3C); display.clearDisplay();
display.fillRect(0, 0, 10, 10, SSD1306_WHITE); display.display(); } void loop() {}`,
    DHT = `#include <DHT.h>
DHT dht(7, DHT11);
void setup() { Serial.begin(9600); dht.begin(); }
void loop() { delay(1500); Serial.println(dht.readTemperature()); }`;
  const wired = (kind, pins) => {
    const b = AS.mk().at(kind, 'X1', 40, 10);
    for (const [uno, pin] of pins) b.wire(uno, 'X1.' + pin);
    return b.done();
  };
  const bus = [
    ['5V', 'VCC'],
    ['GND1', 'GND'],
    ['A4', 'SDA'],
    ['A5', 'SCL']
  ];
  test('a meter in each wire of an LCD', () => {
    for (const [, pin] of bus)
      for (const dial of ['ma', 'a10']) {
        const p = wired('lcd', bus),
          { s } = live(p, LCD, meterIn(dial, wireOf(p, 'X1.' + pin)));
        ok(String.fromCharCode(...s.part('X1').st.ram.slice(0, 5)) === 'Hello', pin);
        eq(faults(s), []);
      }
  });
  test('a meter in the SDA wire of an OLED display', () => {
    const p = wired('oled', bus),
      P = live(p, OLED, meterIn('ma', wireOf(p, 'X1.SDA'))).s.part('X1');
    eq(P.def.count(P.st), 100);
  });
  test('a blown fuse in the SDA wire disconnects the display', () => {
    const p = wired('lcd', bus),
      m = meterIn('ma', wireOf(p, 'X1.SDA'));
    m.blown.add('ma');
    ok(live(p, LCD, m).s.part('X1').st.ram[0] === 32);
  });
  test('a meter in the data wire of a DHT11', () => {
    const b = AS.mk().power().put('dht11', 'X1', 'e10', { temp: 24 }),
      pins = AS.parts.get('dht11').pins,
      hole = n => 'a' + (10 + pins.find(q => q.name === n).x);
    const p = b.to5V(hole('VCC')).toGnd(hole('GND')).wire('7', hole('OUT')).done();
    near(+lastLine(live(p, DHT, meterIn('ma', wireOf(p, '7')), 2000).s), 24, 0.01);
  });
  test('the meter connects during a run and the sketch does not see it', () => {
    const code = `volatile int n = 0;
void hit() { n++; }
void setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); pinMode(8, OUTPUT);
attachInterrupt(digitalPinToInterrupt(2), hit, CHANGE); }
void loop() { digitalWrite(8, HIGH); delay(100); digitalWrite(8, LOW); delay(100); Serial.println(n); }`;
    const texts = [false, true].map(use => {
      const p = AS.mk().wire('8', 'a19').wire('2', 'b19').done(),
        s = run(code, 350, p),
        m = meterAt('vdc', '8', 'GND1');
      for (let i = 0; i < 6; i++) {
        if (use) s.connect(i % 2 ? null : m);
        s.runFor(130);
      }
      return s.serial;
    });
    ok(texts[0].length > 10);
    eq(texts[1], texts[0]);
  });
  test('the meter connects during a run and a hot LED does not cool down', () => {
    const s = run(HIGH8, 200, AS.mk().gnd().wire('8', 'a19').put('led', 'LED1', 'e19').wire('a20', 'bn20').done()),
      hot = s.part('LED1').st.hot;
    ok(hot > 100000);
    s.connect(meterAt('vdc', '8', 'GND1'));
    s.runFor(20);
    ok(s.part('LED1').st.hot >= hot);
  });
};
