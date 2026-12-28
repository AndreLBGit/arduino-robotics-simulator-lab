// The joystick: its two axes and its switch.
import { blames, lastLine } from './helpers.js';

export default ({ AS, test, ok, eq, near, live }) => {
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
  const last = s => lastLine(s).split(' ').map(Number);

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
    ok(blames(s, 'JOY1'), 'no problem for JOY1');
  });
  test('Wire test: joystick', () => {
    const t = AS.wireTest(joystick(true));
    for (const w of ['left and right', 'up and down', 'switch']) ok(t.code.includes('JOY1 ' + w), w);
    ok(AS.cpp.compile(t.code).ok, 'joystick');
  });
};
