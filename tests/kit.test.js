// The parts of the starter kits: joystick, relay module, IR receiver and remote control.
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

  // ---------- IR receiver and remote control ----------
  const PRINT = `#include <IRremote.hpp>
void setup() { Serial.begin(9600); IrReceiver.begin(11); }
void loop() {
  if (IrReceiver.decode()) {
    Serial.print(IrReceiver.decodedIRData.command, HEX); Serial.print(" ");
    Serial.println(IrReceiver.decodedIRData.flags & IRDATA_FLAGS_IS_REPEAT);
    IrReceiver.resume();
  }
}`;
  const infrared = (code = PRINT, { vcc = 'bp20', out = true } = {}) => {
    const b = AS.mk().power().put('ir-receiver', 'IR1', 'e5').toGnd('a6').at('remote', 'REMOTE1', 37, 1);
    if (out) b.wire('11', 'a5');
    if (vcc) b.wire(vcc, 'a7');
    return live(b.done(code));
  };
  const hold = (s, key, ms = 50, after = 250) => {
    s.press('REMOTE1', true, key);
    s.runFor(ms);
    s.press('REMOTE1', false, key);
    s.runFor(after);
  };
  const lines = s => s.serial.split('\r\n').slice(0, -1);
  const codes = s => s.problems().map(q => q.code);
  // The command numbers of the usual remote control with 17 keys.
  const COMMANDS = {
    ...{ 0: '19', 1: '45', 2: '46', 3: '47', 4: '44', 5: '40', 6: '43', 7: '7', 8: '15', 9: '9' },
    ...{ UP: '18', LEFT: '8', OK: '1C', RIGHT: '5A', DOWN: '52', '*': '16', '#': 'D' }
  };

  test('Remote control: each key gives its command', () => {
    const s = infrared(),
      keys = AS.parts.get('remote').keys;
    eq(keys.map(k => k.id).sort(), Object.keys(COMMANDS).sort(), 'the keys');
    for (const k of keys) {
      s.serial = '';
      hold(s, k.id);
      eq(lines(s), [COMMANDS[k.id] + ' 0'], 'key ' + k.id);
    }
    eq(s.problems(), [], 'problems');
  });
  test('Remote control: a key that stays down sends the repeat code each 110 ms', () => {
    const s = infrared();
    hold(s, '5', 500);
    eq(lines(s), ['40 0', '40 1', '40 1', '40 1', '40 1']);
  });
  test('Remote control: two fast presses give two messages, and a second key waits for the first', () => {
    const s = infrared();
    hold(s, '1', 20, 20);
    hold(s, '1');
    eq(lines(s), ['45 0', '45 0']);
    s.press('REMOTE1', true, '2');
    hold(s, '3', 20, 20);
    s.press('REMOTE1', false, '2');
    s.runFor(300);
    eq(lines(s), ['45 0', '45 0', '46 0'], 'only one key at a time');
  });
  test('IR receiver: the signal has the times of the NEC protocol', () => {
    const s = infrared('void setup() { pinMode(11, INPUT); } void loop() {}'),
      from = s.us,
      t = [];
    hold(s, '1', 150);
    s.circuit.pins[11].trace.each(from, (at, v) => t.push([at, v > 2.5]));
    const e = t.filter(q => q[0] >= from),
      d = e.slice(1).map((q, i) => q[0] - e[i][0]);
    eq(e[0][1], false, 'light gives LOW');
    [9000, 4500, 562.5, 562.5].forEach((us, i) => near(d[i], us, 1, 'time ' + i));
    near(e[68][0] - e[0][0], 110000, 1, 'the repeat code');
    [9000, 2250, 562.5].forEach((us, i) => near(d[68 + i], us, 1, 'repeat ' + i));
  });
  test('IR receiver: all data of a message, a copy of it and the printed text', () => {
    const s = infrared(`#include <IRremote.h>
void setup() { Serial.begin(115200); IrReceiver.begin(11, ENABLE_LED_FEEDBACK); }
void loop() {
  if (!IrReceiver.decode()) return;
  auto d = IrReceiver.decodedIRData;
  IrReceiver.printIRResultShort(&Serial);
  IrReceiver.resume();
  if (d.protocol == NEC) { Serial.println(IrReceiver.getProtocolString()); Serial.println(d.address); Serial.println(d.numberOfBits); }
}`);
    hold(s, '1');
    eq(lines(s), ['Protocol=NEC Address=0x0 Command=0x45 Raw-Data=0xBA45FF00 32 bits LSB first', 'NEC', '0', '32']);
  });
  test('IR receiver: it also works with 3.3 V', () => {
    const s = infrared(PRINT, { vcc: '3V3' });
    hold(s, 'OK');
    eq(lines(s), ['1C 0']);
    eq(s.problems(), [], 'problems');
  });
  test('IR receiver: a missing wire, begin() or resume() gives a clear message', () => {
    for (const o of [{ vcc: null }, { out: false }]) {
      const s = infrared(PRINT, o);
      hold(s, '1');
      eq(lines(s), [], 'no key');
      ok(codes(s).includes('P_IR_NONE'), codes(s).join());
    }
    ok(codes(infrared(PRINT.replace('IrReceiver.begin(11);', ''))).includes('P_IR_BEGIN'), 'begin');
    const s = infrared(PRINT.replace('IrReceiver.resume();', 'delay(100);'));
    hold(s, '1', 50, 2500);
    ok(!codes(s).includes('P_IR_RESUME'), 'too early');
    hold(s, '2');
    ok(codes(s).includes('P_IR_RESUME'), 'resume');
    ok(!lines(s).includes('46 0'), 'the second key is lost');
  });
  test('IR receiver: tone() stops it, start() starts it again, and pin 3 has no PWM', () => {
    const TONE = PRINT.replace('IrReceiver.begin(11);', 'IrReceiver.begin(11); tone(7, 440, 50); delay(100);');
    const s = infrared(TONE);
    s.runFor(200);
    hold(s, '1');
    eq(lines(s), [], 'stopped');
    ok(codes(s).includes('P_IR_TONE'), codes(s).join());
    const r = infrared(TONE.replace('delay(100);', 'delay(100); IrReceiver.start();'));
    r.runFor(200);
    hold(r, '1');
    eq(lines(r), ['45 0'], 'started again');
    ok(!codes(r).includes('P_IR_TONE'), 'no message');
    const w = infrared(PRINT.replace('IrReceiver.begin(11);', 'IrReceiver.begin(11); analogWrite(3, 100);'));
    ok(codes(w).includes('P_IR_PWM'), 'PWM');
  });
  test('IR receiver: the wire test finds a good wire and a missing wire', () => {
    const circuit = AS.examples.find(e => e.id === 'ir-remote').make(),
      t = AS.wireTest(circuit);
    eq(t.skipped, [], 'skipped');
    for (const press of [true, false]) {
      const s = live({ ...circuit, code: t.code });
      for (let n = 0; s.ms < 60000 && !s.serial.includes('is complete.'); n++) {
        if (press) s.press('REMOTE1', n % 4 < 2, '5');
        s.runFor(100);
      }
      ok(s.serial.includes(press ? 'IR1: OK' : 'IR1: NO SIGNAL'), s.serial);
    }
  });
};
