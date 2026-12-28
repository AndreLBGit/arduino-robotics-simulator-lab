// The parts of the starter kits: joystick, relay module, keypad and stepper motor.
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

  const PAD = `#include <Keypad.h>
char keys[4][4] = {{'1','2','3','A'},{'4','5','6','B'},{'7','8','9','C'},{'*','0','#','D'}};
byte rows[4] = {9, 8, 7, 6};
byte cols[4] = {5, 4, 3, 2};
Keypad pad = Keypad(makeKeymap(keys), rows, cols, 4, 4);
`;
  const LOOP = 'void setup() { Serial.begin(9600); } void loop() { char k = pad.getKey(); if (k) Serial.print(k); }';
  const keypad = (code = LOOP, legs = ['R1', 'R2', 'R3', 'R4', 'C1', 'C2', 'C3', 'C4']) => {
    const b = AS.mk().at('keypad', 'KEYPAD1', 37, 16);
    legs.forEach((leg, i) => b.wire(String(9 - i), 'KEYPAD1.' + leg));
    return b.done(PAD + code);
  };
  const ALL = '123A456B789C*0#D';
  const type = (s, keys, ms = 60) => {
    for (const k of keys) {
      s.press('KEYPAD1', true, k);
      s.runFor(ms);
      s.press('KEYPAD1', false, k);
      s.runFor(60);
    }
    return s.serial;
  };
  test('Keypad: each of the 16 keys gives its character one time', () => {
    const s = live(keypad());
    eq(type(s, ALL), ALL);
    eq(
      s.problems().filter(p => p.severity !== 'info'),
      [],
      'problems'
    );
  });
  test('Keypad: a click with no length also gives its character', () => {
    const s = live(keypad());
    for (const k of ALL) {
      s.press('KEYPAD1', true, k);
      s.press('KEYPAD1', false, k);
      s.runFor(120);
    }
    eq(s.serial, ALL);
    eq(Object.values(s.part('KEYPAD1').st.down).filter(Boolean), [], 'keys that stay down');
  });
  test('Keypad: a long press gives one character, and two keys at a time are possible', () => {
    const s = live(keypad());
    eq(type(s, '5', 900), '5');
    s.press('KEYPAD1', true, '1');
    s.runFor(60);
    s.press('KEYPAD1', true, '9');
    s.runFor(60);
    s.press('KEYPAD1', false, '1');
    s.runFor(60);
    eq(
      Object.keys(s.part('KEYPAD1').st.down).filter(k => s.part('KEYPAD1').st.down[k]),
      ['9'],
      'keys that are down'
    );
  });
  test('Keypad: with two exchanged row wires, the two rows give the wrong characters', () => {
    const s = live(keypad(LOOP, ['R2', 'R1', 'R3', 'R4', 'C1', 'C2', 'C3', 'C4']));
    eq(type(s, ALL), '456B123A789C*0#D');
  });
  test('Keypad: waitForKey() stops the sketch, and setDebounceTime() changes the scan time', () => {
    const s = live(
      keypad(
        'void setup() { Serial.begin(9600); pad.setDebounceTime(200); Serial.print("wait "); char k = pad.waitForKey(); Serial.print(k); Serial.print(" go"); } void loop() {}'
      ),
      500
    );
    eq(s.serial, 'wait ');
    type(s, '7', 300);
    eq(s.serial, 'wait 7 go');
    const slow = live(keypad(LOOP.replace('9600);', '9600); pad.setDebounceTime(1000);')), 1100);
    eq(type(slow, '7', 30), '', 'a short press between two scans');
  });

  test('Keypad: the type KeyState works, but only with the library', () => {
    const s = live(
      keypad(`KeyState old = IDLE;
void show(KeyState k) { switch (k) { case PRESSED: Serial.print("P"); break; case HOLD: Serial.print("H"); break; case RELEASED: Serial.print("R"); break; case IDLE: Serial.print("I"); } }
void setup() { Serial.begin(9600); }
void loop() { pad.getKeys(); KeyState now = pad.getState(); if (now != old) { show(now); old = now; } }`)
    );
    type(s, '5', 900);
    s.runFor(100);
    eq(s.serial, 'PHRI');
    ok(!AS.cpp.compile('KeyState a; void setup() {} void loop() {}').ok, 'compiles with no #include');
    ok(AS.cpp.compile('enum KeyState { UP, DOWN }; KeyState a = UP; void setup() {} void loop() {}').ok, 'own type');
  });

  const stepper = (body, { order = '8, 10, 9, 11', rpm = 10, power = true } = {}) => {
    const b = AS.mk().power().at('stepper', 'STEP1', 38, 18).wire('bn24', 'STEP1.GND');
    [8, 9, 10, 11].forEach((pin, i) => b.wire(String(pin), 'STEP1.IN' + (i + 1)));
    if (power) b.wire('bp24', 'STEP1.VCC');
    return b.done(`#include <Stepper.h>
Stepper motor(2048, ${order});
void setup() { Serial.begin(9600); motor.setSpeed(${rpm}); motor.step(4); delay(1000); ${body} Serial.print("end"); }
void loop() {}`);
  };
  // The angle that the shaft turns between the start and the end of the steps.
  const turned = (p, ms) => {
    const s = live(p, 500),
      from = s.part('STEP1').st.angle;
    s.runFor(ms);
    eq(s.serial, 'end');
    return [s.part('STEP1').st.angle - from, s.problems().map(q => q.code)];
  };
  test('Stepper: 2048 steps make 360 degrees in each direction', () => {
    const [a, p1] = turned(stepper('motor.step(2048);'), 7500),
      [b, p2] = turned(stepper('motor.step(-2048);'), 7500);
    near(Math.abs(a), 360, 0.5, 'forward');
    near(b, -a, 0.5, 'back');
    ok(![...p1, ...p2].some(c => /^P_STEP/.test(c)), 'problems ' + [...p1, ...p2]);
    near(turned(stepper('motor.step(512); motor.step(-512);'), 5000)[0], 0, 0.5, 'there and back');
  });
  test('Stepper: the speed is correct, and the lights show two coils', () => {
    const s = live(stepper('motor.step(2048);'), 4000),
      m = s.part('STEP1').st;
    near(Math.abs(m.rpm), 10, 0.5, 'rpm');
    eq(m.on.filter(Boolean).length, 2, 'coils');
  });
  test('Stepper: a wrong order of the pins does not turn the motor and shows a problem', () => {
    const [a, codes] = turned(stepper('motor.step(2048);', { order: '8, 9, 10, 11' }), 7500);
    ok(Math.abs(a) < 5, 'angle ' + a);
    ok(codes.includes('P_STEP_ORDER'), codes.join());
  });
  test('Stepper: steps that are too fast get lost and show a problem', () => {
    const [a, codes] = turned(stepper('motor.step(2048);', { rpm: 40 }), 7500);
    ok(Math.abs(a) < 300, 'angle ' + a);
    ok(codes.includes('P_STEP_FAST'), codes.join());
  });
  // The motor turns all the time. This is the usual sketch of a beginner.
  const loop = (rpm, ms = 6000) => {
    const p = stepper('', { rpm });
    p.code = `#include <Stepper.h>
Stepper motor(2048, 8, 10, 9, 11);
void setup() { motor.setSpeed(${rpm}); }
void loop() { motor.step(2048); }`;
    const s = live(p, ms);
    return [Math.abs(s.part('STEP1').st.angle) / ((rpm * 360 * ms) / 60000), s.problems().map(q => q.code)];
  };
  test('Stepper: a motor that turns all the time shows a problem when it loses steps', () => {
    for (const rpm of [17, 20, 26, 33, 40, 48, 70, 100]) {
      const [part, codes] = loop(rpm);
      ok(part < 0.9, `${rpm}: turns ${part}`);
      ok(codes.includes('P_STEP_FAST'), `${rpm}: ${codes}`);
    }
    for (const rpm of [1, 5, 14, 15, 16]) {
      const [part, codes] = loop(rpm);
      near(part, 1, 0.02, rpm + ' turns per minute');
      eq(
        codes.filter(c => /^P_STEP/.test(c)),
        [],
        rpm + ' turns per minute'
      );
    }
  });
  // Runs a loop() for 5 seconds. Gives the message about lost steps, or ''.
  const lossOf = (rpm, body) => {
    const p = stepper('', { rpm });
    p.code = `#include <Stepper.h>
Stepper motor(2048, 8, 10, 9, 11);
void off() { for (int i = 8; i < 12; i++) digitalWrite(i, LOW); }
void setup() { for (int i = 8; i < 12; i++) pinMode(i, OUTPUT); motor.setSpeed(${rpm}); }
void loop() { ${body} }`;
    const q = live(p, 5000)
      .problems()
      .find(x => x.code === 'P_STEP_FAST');
    return q ? q.message + ' ' + q.fix : '';
  };
  test('Stepper: coils that go off directly after step() lose steps, and the problem tells why', () => {
    for (const rpm of [5, 10, 14])
      for (const n of [4, -4, 30, -30, -50, 1]) {
        const text = lossOf(rpm, `motor.step(${n}); off(); delay(50);`);
        ok(text.includes('coils go off too early') && text.includes('delay(5)'), `${rpm}, step(${n}): ${text}`);
        eq(lossOf(rpm, `motor.step(${n}); delay(5); off(); delay(50);`), '', `${rpm}, step(${n}) with the delay`);
      }
    // The sketch has the delay, so the speed is the cause. With no delay, the two causes are true.
    for (const [rpm, n] of [
      [30, 4],
      [30, -5],
      [40, 30],
      [40, -30]
    ]) {
      const text = lossOf(rpm, `motor.step(${n}); delay(5); off(); delay(50);`);
      ok(text.includes('too fast'), `${rpm}, step(${n}): ${text}`);
      ok(lossOf(rpm, `motor.step(${n}); off(); delay(50);`), `${rpm}, step(${n}): no message`);
    }
  });
  test('Stepper: a sketch with one coil at a time gets the correct reason', () => {
    for (const next of ['(i + 1) % 4', '(i + 3) % 4']) {
      const wave = wait =>
        lossOf(10, `static int i = 0; digitalWrite(8 + i, LOW); i = ${next}; digitalWrite(8 + i, HIGH); ${wait}`);
      for (const wait of ['delay(1);', 'delayMicroseconds(900);', 'delayMicroseconds(1500);'])
        ok(wave(wait).includes('too fast'), `${next} ${wait}: ${wave(wait)}`);
      eq(wave('delay(2);'), '', next);
    }
  });
  test('Stepper: a speed of 0 or less shows a problem, and the motor stands still', () => {
    for (const rpm of [0, -10]) {
      const s = live(stepper('', { rpm }), 3000),
        found = s.problems().filter(q => /^P_STEP/.test(q.code));
      eq(
        found.map(q => q.code),
        ['P_STEP_SPEED'],
        rpm + ''
      );
      ok(found[0].message.includes(`gets ${rpm}.`), found[0].message);
      ok(Math.abs(s.part('STEP1').st.angle) < 1, 'angle');
    }
  });
  test('Stepper: with no 5V wire it does not turn', () => {
    const s = live(stepper('motor.step(2048);', { power: false }), 3000);
    eq(s.part('STEP1').st.angle, 0);
    ok(
      s.problems().some(p => p.refs.some(r => r.part === 'STEP1')),
      'no problem for STEP1'
    );
  });
  test('Wire test: keypad and stepper', () => {
    const k = AS.wireTest(keypad());
    for (const c of '159D') ok(k.code.includes('KEYPAD1 key ' + c), c);
    ok(AS.cpp.compile(k.code).ok, 'keypad');
    const m = AS.wireTest(stepper(''));
    eq([m.items, m.skipped, AS.cpp.compile(m.code).ok], [['STEP1'], [], true]);
    const p = stepper('');
    p.code = m.code;
    const s = live(p, 15000);
    near(Math.abs(s.part('STEP1').st.angle), 90, 2, 'a quarter turn');
  });
};
