// The stepper motor and the library Stepper.
import { blames, codes } from './helpers.js';

export default ({ AS, test, ok, eq, near, live }) => {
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
    return [s.part('STEP1').st.angle - from, codes(s)];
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
    return [Math.abs(s.part('STEP1').st.angle) / ((rpm * 360 * ms) / 60000), codes(s)];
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
    ok(blames(s, 'STEP1'), 'no problem for STEP1');
  });
  test('Wire test: stepper', () => {
    const m = AS.wireTest(stepper(''));
    eq([m.items, m.skipped, AS.cpp.compile(m.code).ok], [['STEP1'], [], true]);
    const p = stepper('');
    p.code = m.code;
    const s = live(p, 15000);
    near(Math.abs(s.part('STEP1').st.angle), 90, 2, 'a quarter turn');
  });
};
