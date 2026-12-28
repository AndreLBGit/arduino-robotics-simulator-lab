// The parts of the starter kits: joystick and relay module.
export default ({ AS, test, ok, eq, near }) => {
  const live = (p, ms = 50) => {
    const s = new AS.Sim(p);
    ok(s.start(), 'does not start');
    s.runFor(ms);
    return s;
  };
  const READ = `void setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); }
void loop() {
  Serial.print(analogRead(A0)); Serial.print(" "); Serial.print(analogRead(A1)); Serial.print(" ");
  Serial.println(digitalRead(2)); delay(10);
}`;
  const joystick = power => {
    const b = AS.mk().power().at('joystick', 'JOY1', 38, 12).wire('bn24', 'JOY1.GND');
    if (power) b.wire('bp24', 'JOY1.VCC');
    return b.wire('A0', 'JOY1.VRX').wire('A1', 'JOY1.VRY').wire('2', 'JOY1.SW').done(READ);
  };
  const last = s => s.serial.split('\r\n').at(-2).split(' ').map(Number);

  test('Joystick: the middle and the ends of the two axes', () => {
    const s = live(joystick(true), 100),
      at = (x, y) => {
        s.setProp('JOY1', 'x', x);
        s.setProp('JOY1', 'y', y);
        s.runFor(100);
        return last(s);
      };
    for (const [x, y] of [
      [0.5, 0.5],
      [0, 1],
      [1, 0]
    ]) {
      const r = at(x, y);
      near(r[0], x * 1023, 2, 'x');
      near(r[1], y * 1023, 2, 'y');
    }
  });
  test('Joystick: the switch gives LOW and opens again', () => {
    const s = live(joystick(true), 100);
    eq(last(s)[2], 1, 'open');
    s.act('JOY1', 'push');
    s.runFor(100);
    eq(last(s)[2], 0, 'closed');
    s.runFor(300);
    eq(last(s)[2], 1, 'open again');
  });
  test('Joystick: with no 5V wire, the values stay low and a problem shows', () => {
    const s = live(joystick(false), 200);
    ok(last(s)[0] < 5, 'x ' + last(s));
    ok(
      s.problems().some(p => p.refs.some(r => r.part === 'JOY1')),
      'no problem for JOY1'
    );
  });

  const relay = (o = {}) => {
    const b = AS.mk()
      .power()
      .at('relay-module', 'RELAY1', 37, 12)
      .wire('bn24', 'RELAY1.GND')
      .wire('7', 'RELAY1.IN')
      .at('motor', 'M1', 37, 32)
      .at('battery', 'BAT1', 47, 34)
      .wire('RELAY1.COM', 'BAT1.P')
      .wire('RELAY1.' + (o.contact || 'NO'), 'M1.A')
      .wire('M1.B', 'BAT1.N');
    if (o.power !== false) b.wire('bp24', 'RELAY1.VCC');
    return b.done(
      'void setup() { pinMode(7, OUTPUT); } void loop() { digitalWrite(7, LOW); delay(1000); digitalWrite(7, HIGH); delay(1000); }'
    );
  };
  test('Relay: COM connects to NC when it is off and to NO when it is on', () => {
    for (const [contact, off, on] of [
      ['NO', false, true],
      ['NC', true, false]
    ]) {
      const s = live(relay({ contact }), 900),
        m = s.part('M1').st;
      eq(m.i > 0.05, off, contact + ' off');
      s.runFor(1000);
      eq(m.i > 0.05, on, contact + ' on');
    }
  });
  test('Relay: the coil current comes from 5V and not from the pin', () => {
    const s = live(relay(), 1900);
    near(s.circuit.rails['5V'] * 1000, 73, 8, 'mA from 5V');
    ok(s.circuit.pins[7].ma < 3, 'pin ' + s.circuit.pins[7].ma);
    eq(
      s.problems().filter(p => p.severity !== 'info'),
      [],
      'problems'
    );
  });
  test('Relay: with no 5V wire it does not switch', () => {
    const s = live(relay({ power: false }), 1900);
    eq(s.part('RELAY1').st.on, false);
    eq(s.part('M1').st.rpm, 0);
  });
  test('Relay: a very short pulse does not move the contact', () => {
    const p = relay();
    p.code =
      'void setup() { pinMode(7, OUTPUT); digitalWrite(7, HIGH); delay(2); digitalWrite(7, LOW); } void loop() {}';
    eq(live(p, 200).part('RELAY1').st.n, 0);
  });
  test('Wire test: joystick and relay', () => {
    const t = AS.wireTest(joystick(true));
    for (const w of ['left and right', 'up and down', 'switch']) ok(t.code.includes('JOY1 ' + w), w);
    ok(AS.cpp.compile(t.code).ok, 'joystick');
    const r = AS.wireTest(relay());
    eq([r.items, r.skipped, AS.cpp.compile(r.code).ok], [['RELAY1'], [], true]);
  });
};
