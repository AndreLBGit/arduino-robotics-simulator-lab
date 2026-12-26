// The parts of the large projects: soil sensor, sensor on a servo arm, wheel encoders and the maps.
export default ({ AS, test, ok, eq, near, run }) => {
  const { car, DRIVE, DRIVEF, MODES } = AS.robotKit;
  const soil = wet => {
    const p = AS.mk().power().put('soil', 'S1', 'e6', { wet }).toGnd('a6').to5V('a7').wire('A0', 'a8');
    return +run('void setup() { Serial.begin(9600); Serial.println(analogRead(A0)); } void loop() {}', 200, p.done())
      .serial;
  };
  test('Soil sensor: wet soil gives a lower voltage', () => {
    near(soil(0), (3 / 5) * 1024, 6, 'dry');
    near(soil(100), (1.3 / 5) * 1024, 6, 'wet');
    ok(soil(20) > soil(60), 'more water gives a lower number');
  });
  test('Distance sensor on a servo arm: it sees the object only in its direction', () => {
    const p = AS.newProject();
    p.parts.push({ id: 'SONAR1', kind: 'sonar', x: 5, y: 10, rot: 0, props: { cm: 50, mount: 'servo' } });
    p.parts.push({ id: 'SERVO1', kind: 'servo', x: 20, y: 2, rot: 0, props: {} });
    const s = new AS.Sim(p);
    s.start();
    const P = s.part('SONAR1'),
      at = deg => {
        s.part('SERVO1').st.angle = deg;
        return AS.sonarScene(P);
      };
    eq(at(70), 50, 'the object');
    ok(at(30) > 100 && at(120) > 100, 'the wall');
    P.props.mount = 'table';
    eq(at(30), 50, 'a sensor on the table');
  });
  const COUNT = `${DRIVE}volatile long left = 0;
volatile long right = 0;
void addLeft() { left++; }
void addRight() { right++; }
void setup() {
  Serial.begin(9600);
${MODES}
  attachInterrupt(digitalPinToInterrupt(2), addLeft, CHANGE);
  attachInterrupt(digitalPinToInterrupt(3), addRight, CHANGE);
  drive(SPEED);
  delay(1000);
  drive(0, 0);
  delay(500);
  Serial.println(left);
  Serial.println(right);
}
void loop() {}
${DRIVEF}`;
  test('Wheel encoders: one step for each 5 mm of travel', () => {
    const s = run(COUNT.replace('SPEED', '180, 180'), 2000, car('empty', '', undefined, true)),
      [l, r] = s.serial.trim().split(/\s+/).map(Number),
      b = s.part('BOT1').st;
    ok(l > 40, `${l} steps`);
    near(((l + r) / 2) * 5, b.path * 1000, 12, 'mm');
    ok(l > r, 'the right motor is a little slower');
  });
  test('Wheel encoders: a turn at the place moves both wheels', () => {
    const s = run(COUNT.replace('SPEED', '150, -150'), 2000, car('empty', '', undefined, true)),
      [l, r] = s.serial.trim().split(/\s+/).map(Number);
    ok(l > 20 && r > 20, `${l} and ${r} steps`);
    ok(s.part('BOT1').st.path < 0.03, 'the robot stays at its place');
  });
  test('Each map starts in a free place', () => {
    for (const [id, m] of Object.entries(AS.world.MAPS)) {
      const s = run('void setup() {} void loop() {}', 100, car(id, 'void setup() {} void loop() {}')),
        b = s.part('BOT1').st;
      eq(b.bumps, 0, id + ' bumps');
      ok(b.x > 0 && b.x < AS.world.W && b.y > 0 && b.y < AS.world.H, id + ' start');
      ok(m.name, id + ' has no name');
    }
  });
};
