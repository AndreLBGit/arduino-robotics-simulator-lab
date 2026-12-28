// The relay module: its contact, its coil and its time.
import { faults } from './helpers.js';

export default ({ AS, test, ok, eq, near, live }) => {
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
    eq(faults(s), [], 'problems');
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
  test('Wire test: relay', () => {
    const r = AS.wireTest(relay());
    eq([r.items, r.skipped, AS.cpp.compile(r.code).ok], [['RELAY1'], [], true]);
  });
};
