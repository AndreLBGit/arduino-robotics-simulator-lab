// The keypad and the library Keypad.
import { faults } from './helpers.js';

export default ({ AS, test, ok, eq, live }) => {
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
    eq(faults(s), [], 'problems');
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
  test('Wire test: keypad', () => {
    const k = AS.wireTest(keypad());
    for (const c of '159D') ok(k.code.includes('KEYPAD1 key ' + c), c);
    ok(AS.cpp.compile(k.code).ok, 'keypad');
  });
};
