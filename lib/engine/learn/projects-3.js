// The large projects of level 3 (Inventor).
import AS from '../../as.js';

(function () {
  const { mk, project } = AS,
    { C, X, RED, rises, lcd, button, num, row } = AS.projectKit,
    { car, DRIVE, DRIVEF, MODES, PING } = AS.robotKit;
  const bot = h => h.first('robot') || h.fail('Your circuit has no robot car.') || null;

  // ---------------------------------------------------------------- Radar
  const radar = (n, code) => {
    const b = mk()
      .power()
      .at('servo', 'SERVO1', X, 36)
      .wire('bn25', 'SERVO1.GND', '#6b4a2f', [
        [31.6, 18.6],
        [31.6, 39],
        [X, 39]
      ])
      .wire('bp24', 'SERVO1.VCC', RED, [
        [32.4, 17.6],
        [32.4, 38],
        [X + 1, 38]
      ])
      .wire('9', 'SERVO1.SIG', '#e06a1b', [
        [20, 19.8],
        [30.8, 19.8],
        [30.8, 40],
        [X + 2, 40]
      ]);
    if (n > 1)
      b.put('sonar', 'SONAR1', 'e9', { mount: 'servo' }).to5V('a9').wire('12', 'a10').wire('11', 'a11').toGnd('a12');
    if (n > 2) b.led('LED1', '8', 17, 'red').put('buzzer', 'BZ1', 'e25').wire('7', 'a25').toGnd('a28');
    return b.done(code);
  };
  const RPIN = C`
const int TRIG = 12;
const int ECHO = 11;
`;
  // What the sensor sees at an angle: the object at 60 to 80 degrees, or the wall.
  const scene = (h, a) => {
    const p = h.parts('sonar')[0];
    return AS.sonarScene({
      props: p.props,
      api: { circuit: { P: new Map([['s', { kind: 'servo', st: { angle: a } }]]) } }
    });
  };
  const radarOk = h => {
    if (!h.first('servo') || !h.powered('servo')) return h.fail('Connect the servo motor. Its signal goes to pin 9.');
    const p = h.parts('sonar')[0];
    if (!p) return h.fail('Add a distance sensor.');
    if (p.props.mount !== 'servo') return h.fail('Click the sensor. Set its place to "On the arm of the servo".');
    return !!h.powered('sonar');
  };
  // The arm holds still in the last stage. The LED and the sound must still show the object.
  const SEEN = {
    run: true,
    runMs: 16000,
    do: [
      [300, 'set', 'SONAR1', 'cm', 25],
      [8500, 'set', 'SONAR1', 'cm', 250]
    ],
    check: h => {
      if (!radarOk(h)) return false;
      const led = h.ledOn(8);
      if (!led) return false;
      const z = h.at('buzzer', 7);
      if (!z) return h.fail('Connect a buzzer to pin 7.');
      const cm = +h.parts('sonar')[0].props.cm,
        light = h.lit(led),
        sound = h.st(z).f > 30;
      if (cm < 38 && light && sound) h.mark('on');
      if (h.held('off', cm > 60 && !light && !sound) > 500) h.mark('off');
      return h.has('on', 'off') || h.fail('The LED and the sound must be on only while the sensor sees the object.');
    }
  };
  project({
    id: 'b-radar',
    level: 3,
    title: 'Radar',
    make: 'A distance sensor turns from side to side. It finds an object and points at it.',
    made: 'a radar that finds an object',
    idea: 'Move and measure at the same time, and send the data in a fixed form.',
    hours: 3,
    needs: ['L13', 'L15', 'L17', 'L18'],
    words: ['servo', 'sensor', 'array'],
    start: () =>
      mk().done(C`
// Stage 1: a servo motor on pin 9 turns from 20 to 160 degrees and back.
#include <Servo.h>

Servo head;

void setup() {
  head.attach(9);
}

void loop() {

}
`),
    steps: [
      {
        id: 'sweep',
        title: 'Turn from side to side',
        text: [
          'Connect a servo motor to pin 9. It turns slowly from 20 to 160 degrees and back, again and again.',
          'Keep the angle and the direction in two variables. Move 2 degrees each 30 ms.'
        ],
        see: 'The arm turns smoothly to one side and back.',
        because: 'The direction is 2 or -2. At each end the sketch changes its sign, so the arm comes back.',
        hint: 'int angle = 20;   // above setup()\nint direction = 2;\n\nangle += direction;\nif (angle <= 20 || angle >= 160) direction = -direction;\nhead.write(angle);\ndelay(30);',
        run: true,
        runMs: 12000,
        check: h => {
          const s = h.first('servo');
          if (!s) return h.fail('Add a servo motor.');
          if (!h.powered('servo')) return false;
          const d = h.data;
          if (h.t > 800) {
            if (d.a !== undefined && Math.abs(s.angle - d.a) > 8)
              return h.fail('The arm jumps. Move it in small steps.');
            d.a = s.angle;
            if (s.angle < 26) h.mark(h.has('right') ? 'back' : 'left');
            if (s.angle > 154) h.mark('right');
          }
          return h.has('right', 'back') || h.fail('The arm must go to 160 degrees and back to 20 degrees.');
        },
        sol: () =>
          radar(
            1,
            C`
#include <Servo.h>

Servo head;
int angle = 20;
int direction = 2;

void setup() {
  head.attach(9);
}

void loop() {
  move();
  delay(30);
}

void move() {
  angle += direction;
  if (angle <= 20 || angle >= 160) direction = -direction;
  head.write(angle);
}
`
          )
      },
      {
        id: 'data',
        title: 'Send angle and distance',
        text: [
          'Add the distance sensor, TRIG on pin 12 and ECHO on pin 11.',
          'Click the sensor. Set its place to "On the arm of the servo".',
          'At each angle, send one line such as "angle:90,distance:150".'
        ],
        see: 'Open the Plotter tab. You see two lines. The distance drops at 60 to 80 degrees.',
        because: 'A fixed form of each line lets a program read the data. The Plotter tab reads name:value.',
        hint: 'Serial.print("angle:");\nSerial.print(angle);\nSerial.print(",distance:");\nSerial.println(readDistance());',
        run: true,
        runMs: 12000,
        check: h => {
          if (!radarOk(h)) return false;
          const L = h
            .lines()
            .map(t => /^angle:\s*(\d+),\s*distance:\s*(\d+)/.exec(t))
            .filter(Boolean)
            .slice(-60)
            .map(m => [+m[1], +m[2]]);
          if (L.length < 40) return h.fail('Send 40 lines or more in the form angle:90,distance:150');
          const good = L.filter(([a, d]) => [-6, 0, 6].some(k => Math.abs(scene(h, a + k) - d) < 12)).length;
          if (good < L.length * 0.85) return h.fail('The angle and the distance do not belong together.');
          return new Set(L.map(q => q[0])).size > 20 || h.fail('The angle must change from line to line.');
        },
        sol: () =>
          radar(
            2,
            C`
#include <Servo.h>

Servo head;
` +
              RPIN +
              C`
int angle = 20;
int direction = 2;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  head.attach(9);
}

void loop() {
  move();
  delay(30);   // The arm needs time to arrive.

  Serial.print("angle:");
  Serial.print(angle);
  Serial.print(",distance:");
  Serial.println(readDistance());
}

void move() {
  angle += direction;
  if (angle <= 20 || angle >= 160) direction = -direction;
  head.write(angle);
}

` +
              PING
          )
      },
      {
        id: 'alarm',
        title: 'Something is near',
        text: [
          'Add a red LED on pin 8 and a buzzer on pin 7.',
          'The two go on while the sensor sees something nearer than 40 cm.'
        ],
        see: 'Set the distance slider to 25 cm. The LED and the sound go on when the radar looks at the object.',
        because: 'The sketch decides again at each angle. So the light shows the direction of the object.',
        hint: 'bool near = distance < 40;\ndigitalWrite(LIGHT, near);\nif (near) tone(SOUND, 1200);\nelse noTone(SOUND);',
        run: true,
        runMs: 14000,
        do: [[300, 'set', 'SONAR1', 'cm', 25]],
        check: h => {
          if (!radarOk(h)) return false;
          const led = h.ledOn(8);
          if (!led) return false;
          const z = h.at('buzzer', 7);
          if (!z) return h.fail('Connect a buzzer to pin 7.');
          const a = h.first('servo').angle,
            cm = +h.parts('sonar')[0].props.cm,
            on = h.lit(led) && h.st(z).f > 30;
          if (cm >= 38) return h.fail('Set the distance slider to 25 cm.');
          if (on && a > 58 && a < 82) h.mark('see');
          if (h.held('off', a > 95 && a < 155 && !h.lit(led) && !h.st(z).f) > 500) h.mark('off');
          if (h.held('bad', a > 95 && a < 155 && h.lit(led)) > 300)
            return h.fail('The LED is on, but nothing is there.');
          if (!h.has('see')) return h.fail('The LED and the sound must go on at 60 to 80 degrees.');
          return h.has('off') || h.fail('The LED and the sound must go off at the other angles.');
        },
        sol: () =>
          radar(
            3,
            C`
#include <Servo.h>

Servo head;
` +
              RPIN +
              C`const int LIGHT = 8;
const int SOUND = 7;

int angle = 20;
int direction = 2;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LIGHT, OUTPUT);
  head.attach(9);
}

void loop() {
  move();
  delay(30);   // The arm needs time to arrive.
  long distance = readDistance();
  warn(distance < 40);

  Serial.print("angle:");
  Serial.print(angle);
  Serial.print(",distance:");
  Serial.println(distance);
}

void move() {
  angle += direction;
  if (angle <= 20 || angle >= 160) direction = -direction;
  head.write(angle);
}

void warn(bool near) {
  digitalWrite(LIGHT, near);
  if (near) tone(SOUND, 1200);
  else noTone(SOUND);
}

` +
              PING
          )
      },
      {
        id: 'nearest',
        title: 'Where is the object?',
        text: [
          'Remember the smallest distance of each sweep and its angle.',
          'At the end of the sweep, send for example "Nearest: 70 degrees, 25 cm".'
        ],
        see: 'After each sweep, one line shows the direction and the distance of the object.',
        because: 'The sketch compares each new value with the best value. This finds the minimum of any list.',
        hint: 'long best = 999;   // above setup()\nint bestAngle = 0;\n\nif (distance < best) {\n  best = distance;\n  bestAngle = angle;\n}',
        run: true,
        runMs: 16000,
        do: [[300, 'set', 'SONAR1', 'cm', 25]],
        check: h => {
          if (!radarOk(h)) return false;
          const t = h.lines().filter(q => /nearest/i.test(q));
          if (!t.length) return h.fail('Send a line that starts with "Nearest:" after each sweep.');
          const n = (t[t.length - 1].match(/\d+/g) || []).map(Number),
            cm = +h.parts('sonar')[0].props.cm;
          return (
            (n.length >= 2 && n[0] >= 54 && n[0] <= 86 && Math.abs(n[1] - cm) < 5) ||
            h.fail(`The object is at 60 to 80 degrees and at ${Math.round(cm)} cm. Your line shows a different place.`)
          );
        },
        sol: () =>
          radar(
            3,
            C`
#include <Servo.h>

Servo head;
` +
              RPIN +
              C`const int LIGHT = 8;
const int SOUND = 7;

int angle = 20;
int direction = 2;
long best = 999;      // the smallest distance of this sweep
int bestAngle = 0;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LIGHT, OUTPUT);
  head.attach(9);
}

void loop() {
  bool end = move();
  delay(30);   // The arm needs time to arrive.
  long distance = readDistance();
  warn(distance < 40);

  if (distance < best) {
    best = distance;
    bestAngle = angle;
  }
  if (end) {
    Serial.print("Nearest: ");
    Serial.print(bestAngle);
    Serial.print(" degrees, ");
    Serial.print(best);
    Serial.println(" cm");
    best = 999;
  }
}

// Gives true at the end of a sweep.
bool move() {
  angle += direction;
  head.write(angle);
  if (angle > 20 && angle < 160) return false;
  direction = -direction;
  return true;
}

void warn(bool near) {
  digitalWrite(LIGHT, near);
  if (near) tone(SOUND, 1200);
  else noTone(SOUND);
}

` +
              PING
          )
      },
      {
        id: 'point',
        title: 'Point at the object',
        text: [
          'Use two states: SEARCH and HOLD. In SEARCH the arm turns.',
          'If something is nearer than 40 cm, go to HOLD. The arm stays and points at it.',
          'If the object goes away, go back to SEARCH.'
        ],
        see: 'Set 25 cm: the arm stops and points at the object. Set 200 cm: the arm turns again.',
        because: 'The state tells the sketch what to do now. The sensor decides when the state changes.',
        hint: 'enum State { SEARCH, HOLD };\nState state = SEARCH;\n\nif (state == SEARCH && distance < 40) state = HOLD;\nif (state == HOLD && distance > 60) state = SEARCH;\nif (state == SEARCH) move();',
        run: true,
        keeps: ['sweep', SEEN],
        runMs: 16000,
        do: [
          [300, 'set', 'SONAR1', 'cm', 25],
          [8500, 'set', 'SONAR1', 'cm', 250]
        ],
        check: h => {
          if (!radarOk(h)) return false;
          const a = h.first('servo').angle,
            cm = +h.parts('sonar')[0].props.cm;
          if (h.held('p', cm < 38 && a > 56 && a < 84) > 2500) h.mark('hold');
          if (!h.has('hold')) return h.fail('Set 25 cm. The arm must stop and point at the object.');
          if (cm < 60) return h.fail('Now set 200 cm. The arm must search again.');
          return a > 120 || a < 35 || h.fail('The arm must search again.');
        },
        sol: () =>
          radar(
            3,
            C`
#include <Servo.h>

Servo head;
` +
              RPIN +
              C`const int LIGHT = 8;
const int SOUND = 7;

enum State { SEARCH, HOLD };
State state = SEARCH;
int angle = 20;
int direction = 2;

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  pinMode(LIGHT, OUTPUT);
  head.attach(9);
}

void loop() {
  if (state == SEARCH) move();
  delay(30);   // The arm needs time to arrive.
  long distance = readDistance();

  if (state == SEARCH && distance < 40) {
    state = HOLD;
    Serial.print("Object at ");
    Serial.print(angle);
    Serial.println(" degrees");
  } else if (state == HOLD && distance > 60) {
    state = SEARCH;
    Serial.println("Search");
  }
  warn(state == HOLD);
}

void move() {
  angle += direction;
  if (angle <= 20 || angle >= 160) direction = -direction;
  head.write(angle);
}

void warn(bool near) {
  digitalWrite(LIGHT, near);
  if (near) tone(SOUND, 1200);
  else noTone(SOUND);
}

` +
              PING
          )
      }
    ],
    better: [
      'Find the left and the right side of the object. Point at its center.',
      'Measure each angle three times and use the middle value.',
      'Put the radar on the robot car. It looks for the free way.'
    ],
    wrap: ['A sensor that moves can see the full room.', 'A fixed form of the data helps other programs.'],
    real: ['Fix the sensor to the servo arm with a holder. Leave the wires long, so they can move.']
  });

  // ---------------------------------------------------------------- Line racer with PD control
  const LINE = 'const int LEFT = A0;\nconst int MID = A1;\nconst int RIGHT = A2;\n';
  const ERR = C`

// Where is the line? -3 = far to the left, 0 = in the middle, 3 = far to the right.
int readError() {
  bool left = digitalRead(LEFT);
  bool mid = digitalRead(MID);
  bool right = digitalRead(RIGHT);

  if (left && mid) lastError = -1;
  else if (right && mid) lastError = 1;
  else if (mid) lastError = 0;
  else if (left) lastError = -2;
  else if (right) lastError = 2;
  else if (lastError < 0) lastError = -3;   // No line: use the last side.
  else if (lastError > 0) lastError = 3;
  return lastError;
}
`;
  const race = (kp, kd, base, plot) =>
    car(
      'track',
      DRIVE +
        LINE +
        C`
const float KP = ${kp};     // how strong the robot turns for the error
const float KD = ${kd};    // how strong it brakes the turn
const int BASE = ${base};    // the speed on a straight line

int lastError = 0;
float smooth = 0;       // the calm error
float lastSmooth = 0;
${plot ? 'int count = 0;\n' : ''}
void setup() {
${plot ? '  Serial.begin(9600);\n' : ''}` +
        MODES +
        C`}

void loop() {
  smooth = 0.7 * smooth + 0.3 * readError();
  float turn = KP * smooth + KD * (smooth - lastSmooth);
  lastSmooth = smooth;
  drive(limit(BASE + turn), limit(BASE - turn));
${
  plot
    ? `
  if (++count % 5 == 0) {   // each 50 ms
    Serial.print("error:");
    Serial.print(smooth);
    Serial.print(",turn:");
    Serial.println(turn / 100);
  }
`
    : ''
}  delay(10);
}

int limit(float speed) {
  return constrain(speed, -255, 255);
}
` +
        ERR +
        DRIVEF,
      true
    );
  const lap = (h, max) => {
    const s = bot(h);
    if (!s) return false;
    if (s.map !== 'track') return h.fail('Click the robot. Select the area "Race track".');
    if (s.off > 3000) return h.fail('The robot was off the line for more than 3 seconds. Click Run to start again.');
    if (h.t > max * 1000) return h.fail(`The lap took more than ${max} seconds. Click Run to start again.`);
    return (
      s.lap >= 1 ||
      h.fail(
        `Lap: ${Math.min(99, Math.round((Math.abs(s.prog) / (2 * Math.PI)) * 100))} %. Time: ${Math.round(h.t / 1000)} s.`
      )
    );
  };
  project({
    id: 'b-racer',
    level: 3,
    title: 'Line racer',
    make: 'The robot follows the race track smoothly and fast. You tune it with a plot.',
    made: 'a racing robot with a real controller',
    idea: 'PD control: act on the error, and on the change of the error.',
    hours: 3,
    needs: ['L24', 'L25', 'L26'],
    words: ['robot', 'pwm', 'sensor'],
    start: () =>
      car(
        'track',
        DRIVE +
          LINE +
          C`
int lastError = 0;

void setup() {
  Serial.begin(9600);
` +
          MODES +
          C`}

void loop() {
  drive(110, 113);   // The right motor is a little weaker.
  // Stage 1: write readError() and send the error to Serial.

  delay(20);
}
` +
          DRIVEF,
        true
      ),
    steps: [
      {
        id: 'error',
        title: 'Measure the error',
        text: [
          'Write a function readError(). It gives one number for the place of the line.',
          'Use -2 for left, -1 for left and middle, 0 for middle, 1 for right and middle, 2 for right.',
          'If no sensor sees the line, give -3 or 3 for the last side. Send the number to Serial.'
        ],
        see: 'The robot leaves the line at the curve. The number goes from 0 to -3 or 3.',
        because: 'A controller needs a number, not only left or right. The number says how large the error is.',
        hint: 'if (left && mid) lastError = -1;\nelse if (right && mid) lastError = 1;\nelse if (mid) lastError = 0;\nelse if (left) lastError = -2;\nelse if (right) lastError = 2;\nelse if (lastError < 0) lastError = -3;\nelse if (lastError > 0) lastError = 3;',
        run: true,
        runMs: 8000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          const n = h.lastNum();
          if (Number.isNaN(n)) return h.fail('Send the error to Serial.');
          const see = h.stable('s', [s.LEFT, s.MID, s.RIGHT].map(Number).join(''), 90);
          if (see === '010' && n === 0) h.mark('mid');
          if (see === '000' && Math.abs(n) === 3) h.mark('none');
          if ((see === '100' || see === '110') && n < 0) h.mark('side');
          if ((see === '001' || see === '011') && n > 0) h.mark('side');
          if (!h.has('mid')) return h.fail('The error must be 0 while only the middle sensor sees the line.');
          if (!h.has('side'))
            return h.fail('The error must be negative on the left side and positive on the right side.');
          return h.has('none') || h.fail('Without a line, the error must be -3 or 3.');
        },
        sol: () =>
          car(
            'track',
            DRIVE +
              LINE +
              C`
int lastError = 0;

void setup() {
  Serial.begin(9600);
` +
              MODES +
              C`}

void loop() {
  drive(110, 113);   // The right motor is a little weaker.
  Serial.println(readError());
  delay(20);
}
` +
              ERR +
              DRIVEF,
            true
          )
      },
      {
        id: 'p',
        title: 'Turn with the error',
        text: [
          'Calculate turn = KP * error. Drive with BASE + turn on the left and BASE - turn on the right.',
          'Start with KP = 40 and BASE = 130. Keep the speeds between -255 and 255.',
          'The goal is one lap in 30 seconds.'
        ],
        see: 'The robot follows the track. In a curve it turns more.',
        because: 'A small error gives a small turn. This is proportional control, the P in PID.',
        hint: 'int turn = KP * readError();\ndrive(constrain(BASE + turn, -255, 255), constrain(BASE - turn, -255, 255));',
        run: true,
        runMs: 30000,
        check: h => lap(h, 30),
        sol: () =>
          car(
            'track',
            DRIVE +
              LINE +
              C`
const int KP = 40;      // how strong the robot turns for the error
const int BASE = 130;   // the speed on a straight line

int lastError = 0;

void setup() {
` +
              MODES +
              C`}

void loop() {
  int turn = KP * readError();
  drive(limit(BASE + turn), limit(BASE - turn));
  delay(10);
}

int limit(int speed) {
  return constrain(speed, -255, 255);
}
` +
              ERR +
              DRIVEF,
            true
          )
      },
      {
        id: 'd',
        title: 'Brake the turn',
        text: [
          'The error jumps from step to step. Make it calm: smooth = 0.7 * smooth + 0.3 * error.',
          'Add KD * (smooth - lastSmooth) to the turn. It acts on the change of the error.',
          'The goal is one lap in 20 seconds.'
        ],
        see: 'The robot swings less. You can use a higher speed.',
        because: 'When the error gets smaller, the D part acts against the turn. So the robot does not go too far.',
        hint: 'smooth = 0.7 * smooth + 0.3 * readError();\nfloat turn = KP * smooth + KD * (smooth - lastSmooth);\nlastSmooth = smooth;',
        run: true,
        runMs: 20000,
        check: h => lap(h, 20),
        sol: () => race(60, 150, 150)
      },
      {
        id: 'plot',
        title: 'Tune with the plot',
        text: [
          'Send the values each 50 ms, for example "error:0.4,turn:0.2". Open the Plotter tab.',
          'Change KP and KD one at a time. Look for a calm line.',
          'Drive one lap in 14 seconds while the sketch sends the values.'
        ],
        see: 'The Plotter shows the error and the turn. A good pair of numbers gives small waves.',
        because: 'A plot shows what the eye cannot see. Engineers tune with measured data, not with a guess.',
        hint: 'if (++count % 5 == 0) {\n  Serial.print("error:");\n  Serial.print(smooth);\n  Serial.print(",turn:");\n  Serial.println(turn / 100);\n}',
        run: true,
        runMs: 20000,
        check: h => {
          const n = h.lines().filter(t => /^error:\s*-?[\d.]+,\s*turn:\s*-?[\d.]+/.test(t)).length;
          if (h.t > 3000 && n < 20) return h.fail('Send lines in the form error:0.4,turn:0.2');
          return lap(h, 14) && n >= 100;
        },
        sol: () => race(80, 300, 190, true)
      },
      {
        id: 'fast',
        title: 'The race lap',
        text: ['Drive one lap in 11 seconds. Raise BASE step by step.', 'After each step, set KP and KD again.'],
        see: 'The robot is fast and stays on the line.',
        because: 'A faster robot needs a stronger controller. Speed and control always belong together.',
        hint: '// These numbers are a good start for your own test.\nconst float KP = 90;\nconst float KD = 400;\nconst int BASE = 230;',
        run: true,
        runMs: 11000,
        check: h => lap(h, 11),
        sol: () => race(90, 400, 235)
      }
    ],
    better: [
      'Slow down only in curves. Use the size of the error to set the speed.',
      'Measure the lap time in the sketch and send it to Serial.',
      'Race on the "Line track" with the same numbers. Then find better numbers for it.'
    ],
    wrap: ['P acts on the error. D acts on its change.', 'Change one number at a time, and measure each time.'],
    real: ['A battery gets weaker while the robot drives. Tune with a full battery.']
  });

  // ---------------------------------------------------------------- Maze robot
  const ENC = C`const int ENCL = 2;     // left wheel encoder
const int ENCR = 3;     // right wheel encoder
const int TRIG = 12;
const int ECHO = 11;

volatile int leftSteps = 0;    // 1 step = 5 mm of the wheel
volatile int rightSteps = 0;
`;
  const ESET = C`  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  attachInterrupt(digitalPinToInterrupt(ENCL), countLeft, CHANGE);
  attachInterrupt(digitalPinToInterrupt(ENCR), countRight, CHANGE);
`;
  const COUNT = C`

void countLeft() {
  leftSteps++;
}

void countRight() {
  rightSteps++;
}

void clearSteps() {
  leftSteps = 0;
  rightSteps = 0;
}
`;
  const TURN = C`

// Turns 90 degrees on the spot. side: 1 = right, -1 = left
void quarter(int side) {
  clearSteps();
  drive(120 * side, -120 * side);
  while (leftSteps + rightSteps < QUARTER) {
    // Wait for the wheels.
  }
  brake();
}

// Stops at once: the two sides of each motor get the same level.
void brake() {
  drive(0, 0);
  analogWrite(ENA, 255);
  analogWrite(ENB, 255);
  delay(250);
}
`;
  const AHEAD = C`

// Drives straight. The wheel with more steps gets less speed.
void ahead(int speed) {
  int error = leftSteps - rightSteps;
  drive(speed - 8 * error, speed + 8 * error);
}
`;
  const maze = (map, body, more = '') =>
    car(
      map,
      DRIVE +
        ENC +
        'const int QUARTER = 38;    // steps of the two wheels for 90 degrees\n' +
        more +
        '\nvoid setup() {\n  Serial.begin(9600);\n' +
        MODES +
        ESET +
        '}\n' +
        body +
        TURN +
        AHEAD +
        COUNT +
        '\n' +
        PING +
        DRIVEF,
      false,
      true
    );
  const turned = s => (s.turned * 180) / Math.PI;
  const still = (h, s, ms = 500) => h.held('still', Math.abs(s.vl) + Math.abs(s.vr) < 0.01) > ms;
  const LOOK = C`

// Looks to the two sides. Then turns to the side with more space.
void chooseWay() {
  quarter(1);
  long right = readDistance();
  quarter(-1);
  quarter(-1);
  long left = readDistance();

  Serial.print("Left: ");
  Serial.print(left);
  Serial.print(" Right: ");
  Serial.println(right);
  if (right > left) {
    quarter(1);
    quarter(1);
  }
}
`;
  const goal = (h, s) => {
    const g = AS.world.MAPS[s.map].goal;
    return s.x > g.x && s.x < g.x + g.w && s.y > g.y && s.y < g.y + g.h;
  };
  const solveIt = (h, map, name) => {
    const s = bot(h);
    if (!s) return false;
    if (s.map !== map) return h.fail(`Click the robot. Select the area "${name}".`);
    if (s.bumps) return h.fail('The robot touched a wall. Click Run to start again.');
    if (h.t > 90000) return h.fail('The time is over. The limit is 90 seconds.');
    return goal(h, s) || h.fail(`Path: ${s.path.toFixed(1)} m. The goal is the green area.`);
  };
  const SOLVE = C`

void loop() {
  switch (state) {
    case GO:
      ahead(150);
      if (readDistance() < 22) state = STOP;
      break;
    case STOP:
      brake();
      state = CHOOSE;
      break;
    case CHOOSE:
      chooseWay();
      clearSteps();
      state = GO;
      break;
  }
  delay(20);
}
`;
  project({
    id: 'b-maze',
    level: 3,
    title: 'Maze robot',
    make: 'The robot finds the way out of a maze that it did not see before.',
    made: 'a robot that finds its way',
    idea: 'Measure the wheels for exact turns, and use states for the plan.',
    hours: 4,
    needs: ['L15', 'L19', 'L23', 'L25'],
    words: ['robot', 'state', 'interrupt'],
    start: () =>
      car(
        'empty',
        DRIVE +
          ENC +
          C`
void setup() {
  Serial.begin(9600);
` +
          MODES +
          ESET +
          C`

  // Stage 1: turn right by exactly 90 degrees. Then stop.
}

void loop() {

}
` +
          COUNT +
          DRIVEF,
        false,
        true
      ),
    steps: [
      {
        id: 'turn',
        title: 'Turn exactly 90 degrees',
        text: [
          'Write a function quarter(int side). It turns the robot by 90 degrees on the spot.',
          'Count the steps of the two wheels. One step is 5 mm. Stop after about 38 steps in total.',
          'Call quarter(1) in setup(). Then the robot must stay still.'
        ],
        see: 'The robot turns to the right by one quarter and stops.',
        because: 'Time is not exact, because a weak battery turns more slowly. The steps of the wheels are exact.',
        hint: 'clearSteps();\ndrive(120 * side, -120 * side);\nwhile (leftSteps + rightSteps < QUARTER) {\n}\nbrake();',
        run: true,
        runMs: 5000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          const a = turned(s);
          if (Math.abs(a) < 20 || !still(h, s)) return h.fail('The robot must turn and then stay still.');
          return Math.abs(a - 90) < 9 || h.fail(`The robot turned ${Math.round(a)} degrees. The goal is 90.`);
        },
        sol: () =>
          car(
            'empty',
            DRIVE +
              ENC +
              'const int QUARTER = 38;    // steps of the two wheels for 90 degrees\n\nvoid setup() {\n  Serial.begin(9600);\n' +
              MODES +
              ESET +
              '\n  quarter(1);\n}\n\nvoid loop() {\n\n}\n' +
              TURN +
              COUNT +
              DRIVEF,
            false,
            true
          )
      },
      {
        id: 'wall',
        title: 'Drive to the wall',
        text: [
          'Drive straight until the wall is nearer than 22 cm. Then stop and stay still.',
          'Keep the robot straight: the wheel with more steps gets less speed.'
        ],
        see: 'The robot drives in a straight line. It stops in front of the wall.',
        because: 'The two motors are not equal. The difference of the steps is an error, and the sketch corrects it.',
        hint: 'int error = leftSteps - rightSteps;\ndrive(speed - 8 * error, speed + 8 * error);',
        run: true,
        runMs: 12000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.bumps) return h.fail('The robot touched the wall. Click Run to start again.');
          if (s.path < 0.8 || !still(h, s)) return h.fail('Drive to the wall. Then stay still.');
          const d = AS.parts.get('robot').dist({ st: s }),
            a = Math.abs(turned(s)) % 360;
          if (a > 7 && a < 353) return h.fail(`The robot turned ${Math.round(a)} degrees. It must drive straight.`);
          return (d > 8 && d < 30) || h.fail(`The wall is ${Math.round(d)} cm away. The goal is 10 to 25 cm.`);
        },
        sol: () =>
          maze(
            'empty',
            C`

void loop() {
  if (readDistance() < 22) {
    brake();
    while (true) {
      // The robot is at the wall. Stay here.
    }
  }
  ahead(150);
  delay(20);
}
`
          )
      },
      {
        id: 'look',
        title: 'Look left and right',
        text: [
          'Click the robot and select the area "Maze". Drive to the first wall.',
          'Then look to the right and to the left. Send the two distances to Serial.',
          'Turn to the side with more space and stay still.'
        ],
        see: 'The robot stops at the wall and looks to the two sides. Then it points to the free way.',
        because: 'One sensor can look in many directions if the robot turns. This is slow, but it is cheap.',
        hint: 'quarter(1);\nlong right = readDistance();\nquarter(-1);\nquarter(-1);\nlong left = readDistance();\nif (right > left) {\n  quarter(1);\n  quarter(1);\n}',
        run: true,
        runMs: 16000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.map !== 'maze') return h.fail('Click the robot. Select the area "Maze".');
          if (s.bumps) return h.fail('The robot touched a wall. Click Run to start again.');
          const a = turned(s);
          if (a > 70) h.mark('r');
          if (a < -70) h.mark('l');
          if (!h.has('r', 'l')) return h.fail('The robot must look to the right and to the left.');
          if (!still(h, s, 900)) return h.fail('The robot must stay still at the end.');
          return (
            AS.parts.get('robot').dist({ st: s }) > 45 || h.fail('The robot must point to the side with more space.')
          );
        },
        sol: () =>
          maze(
            'maze',
            C`

void loop() {
  if (readDistance() < 22) {
    brake();
    chooseWay();
    while (true) {
      // The robot points to the free way. Stay here.
    }
  }
  ahead(150);
  delay(20);
}
` + LOOK
          )
      },
      {
        id: 'solve',
        title: 'Solve the maze',
        text: [
          'Use three states: GO, STOP and CHOOSE. After CHOOSE comes GO again.',
          'Drive to the green area in 90 seconds with no contact.'
        ],
        see: 'The robot goes from wall to wall and finds the green area.',
        because: 'The robot does not know the maze. The same small rules repeat until it is at the goal.',
        hint: 'enum State { GO, STOP, CHOOSE };\nState state = GO;\n\nswitch (state) {\n  case GO:\n    ahead(150);\n    if (readDistance() < 22) state = STOP;\n    break;\n}',
        run: true,
        runMs: 90000,
        check: h => solveIt(h, 'maze', 'Maze'),
        sol: () => maze('maze', SOLVE + LOOK, '\nenum State { GO, STOP, CHOOSE };\nState state = GO;\n')
      },
      {
        id: 'new',
        title: 'A maze it does not know',
        text: [
          'Click the robot. Select the area "Second maze".',
          'Do not write special code for this maze. The same sketch must solve the two mazes.'
        ],
        see: 'The robot also finds the green area of the second maze.',
        because: 'Good rules work in a place that the programmer never saw. Test a robot in more than one place.',
        hint: '// If the robot touches a wall, change these two numbers:\nahead(130);\nif (readDistance() < 24) state = STOP;',
        run: true,
        runMs: 90000,
        check: h => solveIt(h, 'maze2', 'Second maze'),
        sol: () => maze('maze2', SOLVE + LOOK, '\nenum State { GO, STOP, CHOOSE };\nState state = GO;\n')
      }
    ],
    better: [
      'Keep each turn in an array. Then drive back to the start with the same turns.',
      'Detect a dead end: the two sides are blocked. Then turn around.',
      'Send the path to Serial and draw it on paper.'
    ],
    wrap: ['Wheel encoders make a robot exact.', 'States and simple rules can solve a large problem.'],
    real: ['Real wheels slip a little. Measure ten turns and set QUARTER for your floor.']
  });

  // ---------------------------------------------------------------- Lift with three floors
  const lift = (n, code) => {
    const SX = X + 3; // The two wires of the LCD go down at the left side of the servo.
    const b = lcd(mk().power())
      .at('servo', 'SERVO1', SX, 36)
      .wire('bn25', 'SERVO1.GND', '#6b4a2f', [
        [31.6, 18.6],
        [31.6, 39],
        [SX, 39]
      ])
      .wire('bp22', 'SERVO1.VCC', RED, [
        [32.4, 17.6],
        [32.4, 38],
        [SX + 1, 38]
      ])
      .wire('9', 'SERVO1.SIG', '#e06a1b', [
        [20, 19.8],
        [30.8, 19.8],
        [30.8, 40],
        [SX + 2, 40]
      ]);
    ['2', '3', '4'].forEach((pin, i) => button(b, 'BTN' + (i + 1), pin, 1 + i * 4));
    if (n > 1) b.led('LED1', '8', 13, 'green');
    if (n > 2) {
      button(b, 'BTN4', '5', 20);
      b.put('buzzer', 'BZ1', 'e23').wire('6', 'a23').toGnd('a26');
    }
    return b.done(code);
  };
  const LIFT = C`
#include <LiquidCrystal_I2C.h>
#include <Servo.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);
Servo cabin;

const int CALL[3] = {2, 3, 4};       // the call buttons of the floors 1, 2 and 3
const int PLACE[3] = {0, 90, 180};   // the angle of each floor
`;
  const LSET = C`
void setup() {
  for (int i = 0; i < 3; i++) pinMode(CALL[i], INPUT_PULLUP);
  cabin.attach(9);
  cabin.write(0);
  lcd.init();
  lcd.backlight();
  showFloor();
}
`;
  const SHOWF = C`

void showFloor() {
  lcd.setCursor(0, 0);
  lcd.print("Floor ");
  lcd.print(floorNow + 1);
}
`;
  const STEP = C`

// Moves the cabin by one degree each 15 ms. Gives true at the target.
bool moveCabin() {
  if (angle == PLACE[target]) return true;
  if (millis() - lastStep >= 15) {
    lastStep = millis();
    angle += angle < PLACE[target] ? 1 : -1;
    cabin.write(angle);
  }
  return false;
}
`;
  const READ = C`

// A call stays in the list until the cabin arrives.
void readCalls() {
  for (int i = 0; i < 3; i++) {
    if (digitalRead(CALL[i]) == LOW) calls[i] = true;
  }
}
`;
  // The floor (1 to 3) where the cabin stands still for some time, or 0.
  const floorAt = (h, ms = 700) => {
    const s = h.first('servo'),
      n = [0, 90, 180].findIndex(a => Math.abs(s.angle - a) < 4) + 1;
    return h.stable('floor', n, ms) || 0;
  };
  const stops = h => h.seq('stops', floorAt(h) || null).filter(Boolean);
  const liftOk = h => {
    if (!h.first('servo') || !h.powered('servo')) return h.fail('Connect the servo motor. Its signal goes to pin 9.');
    for (const p of [2, 3, 4]) if (!h.at('button', p)) return h.fail(`Connect a push button to pin ${p}.`);
    if (!h.parts('lcd').length) return h.fail('Add an LCD.');
    return true;
  };
  project({
    id: 'b-lift',
    level: 3,
    title: 'Lift with three floors',
    make: 'Three call buttons move a cabin. The lift goes to the floors in a good order.',
    made: 'a lift that plans its way',
    idea: 'A list of requests, and a state machine with timers and safety rules.',
    hours: 4,
    needs: ['L13', 'L16', 'L17', 'L19'],
    words: ['state', 'array', 'servo'],
    start: () =>
      mk().done(
        LIFT +
          C`
// Stage 1: a servo motor on pin 9 is the lift. 0 degrees is floor 1, 90 is floor 2 and 180 is floor 3.
// The call buttons are on the pins 2, 3 and 4. The LCD shows the floor.

void setup() {

}

void loop() {

}
`
      ),
    steps: [
      {
        id: 'call',
        title: 'Call the lift',
        text: [
          'Connect three buttons, an LCD and the servo motor. The servo arm shows the place of the cabin.',
          'A button moves the cabin to its floor. Move it slowly: one degree each 15 ms.',
          'Show the floor in the first row of the LCD, for example "Floor 3".'
        ],
        see: 'Press the button of floor 3. The arm moves slowly to 180 degrees.',
        because: 'A lift with a jump would hurt people. Small steps with millis() give a smooth movement.',
        hint: 'if (millis() - lastStep >= 15) {\n  lastStep = millis();\n  angle += angle < PLACE[target] ? 1 : -1;\n  cabin.write(angle);\n}',
        run: true,
        runMs: 9000,
        do: [
          [800, 'press', 'BTN3'],
          [1000, 'release', 'BTN3'],
          [5000, 'press', 'BTN2'],
          [5200, 'release', 'BTN2']
        ],
        check: h => {
          if (!liftOk(h)) return false;
          const s = h.first('servo'),
            d = h.data;
          if (h.t > 900) {
            if (d.a !== undefined && Math.abs(s.angle - d.a) > 6) return h.fail('The cabin jumps. Move it slowly.');
            d.a = s.angle;
          }
          const f = floorAt(h);
          if (f && num(row(h, 0)) === f) h.mark(f);
          if (!h.has(3)) return h.fail('Press the button of floor 3. The LCD must show this floor.');
          return h.has(2) || h.fail('Now press the button of floor 2.');
        },
        sol: () =>
          lift(
            1,
            LIFT +
              C`
int angle = 0;
int target = 0;
int floorNow = 0;
unsigned long lastStep = 0;
` +
              '\n' +
              LSET +
              C`

void loop() {
  for (int i = 0; i < 3; i++) {
    if (digitalRead(CALL[i]) == LOW) target = i;
  }
  if (moveCabin() && floorNow != target) {
    floorNow = target;
    showFloor();
  }
}
` +
              STEP +
              SHOWF
          )
      },
      {
        id: 'list',
        title: 'Remember each call',
        text: [
          'Keep an array calls[3]. A press sets its place to true, also while the cabin moves.',
          'At the floor, set the place to false. Wait two seconds. Then go to the next call.'
        ],
        see: 'Press 3 and then 1. The cabin goes to floor 3, waits, and goes to floor 1.',
        because: 'The array is a list of work. No call gets lost, also when many people press at the same time.',
        hint: 'bool calls[3] = {false, false, false};   // above setup()\n\nfor (int i = 0; i < 3; i++) {\n  if (digitalRead(CALL[i]) == LOW) calls[i] = true;\n}',
        run: true,
        runMs: 14000,
        do: [
          [800, 'press', 'BTN3'],
          [1000, 'release', 'BTN3'],
          [2000, 'press', 'BTN1'],
          [2200, 'release', 'BTN1']
        ],
        check: h => {
          if (!liftOk(h)) return false;
          const L = stops(h);
          if (!L.includes(3)) return h.fail('Press the button of floor 3. While the cabin moves, press floor 1.');
          return L.slice(L.indexOf(3)).includes(1) || h.fail('The cabin must also go to floor 1.');
        },
        sol: () =>
          lift(
            1,
            LIFT +
              C`
enum State { WAIT, MOVE, STAY };
State state = WAIT;
unsigned long since = 0;

bool calls[3] = {false, false, false};
int angle = 0;
int target = 0;
int floorNow = 0;
unsigned long lastStep = 0;
` +
              '\n' +
              LSET +
              C`

void loop() {
  readCalls();
  switch (state) {
    case WAIT:
      for (int i = 0; i < 3; i++) {
        if (calls[i]) {
          target = i;
          state = MOVE;
        }
      }
      break;
    case MOVE:
      if (moveCabin()) {
        floorNow = target;
        calls[target] = false;
        showFloor();
        since = millis();
        state = STAY;
      }
      break;
    case STAY:
      if (millis() - since > 2000) state = WAIT;
      break;
  }
}
` +
              READ +
              STEP +
              SHOWF
          )
      },
      {
        id: 'door',
        title: 'The door',
        text: [
          'Add a green LED on pin 8. It is on while the door is open.',
          'At each floor, open the door for two seconds. Close it 0.5 seconds before the cabin moves.',
          'The door must never be open while the cabin moves.'
        ],
        see: 'The LED goes on only when the cabin stands at a floor.',
        because: 'The safety rule is a part of the states. MOVE comes only after CLOSE, so no way skips it.',
        hint: 'enum State { WAIT, MOVE, OPEN, CLOSE };\n\ncase OPEN:\n  if (millis() - since > 2000) {\n    digitalWrite(DOOR, LOW);\n    change(CLOSE);\n  }\n  break;',
        run: true,
        runMs: 14000,
        do: [
          [800, 'press', 'BTN2'],
          [1000, 'release', 'BTN2'],
          [2000, 'press', 'BTN3'],
          [2200, 'release', 'BTN3']
        ],
        check: h => {
          if (!liftOk(h)) return false;
          const led = h.ledOn(8);
          if (!led) return false;
          const s = h.first('servo'),
            d = h.data,
            move = d.a !== undefined && Math.abs(s.angle - d.a) > 0.3;
          d.a = s.angle;
          if (h.t > 900 && move && h.lit(led))
            return h.fail('The door is open while the cabin moves. This is dangerous.');
          if (h.held('open', h.lit(led)) > 1400) h.mark(floorAt(h, 200));
          if (!h.has(2)) return h.fail('Call floor 2. The door must open there for two seconds.');
          return (h.has(3) && !h.lit(led)) || h.fail('Call floor 3. The door must open and close there.');
        },
        sol: () => lift(2, liftFull(false, false))
      },
      {
        id: 'order',
        title: 'A good order',
        text: [
          'On its way up, the lift stops at each called floor. Then it goes down.',
          'If you call floor 3 and then floor 2, it must stop at floor 2 first.'
        ],
        see: 'Press 3 and then 2. The cabin stops at floor 2, and then it goes to floor 3.',
        because: 'The lift keeps its direction as long as there is a call ahead. This saves time and energy.',
        hint: '// The next call in the present direction:\nfor (int f = floorNow + direction; f >= 0 && f < 3; f += direction) {\n  if (calls[f]) return f;\n}',
        run: true,
        runMs: 16000,
        do: [
          [800, 'press', 'BTN3'],
          [1000, 'release', 'BTN3'],
          [1300, 'press', 'BTN2'],
          [1500, 'release', 'BTN2']
        ],
        check: h => {
          if (!liftOk(h)) return false;
          const p3 = rises(h, 'p3', !!h.st(h.at('button', 4)).down),
            p2 = rises(h, 'p2', !!h.st(h.at('button', 3)).down),
            L = stops(h);
          if (!p3.length || !p2.length) return h.fail('At floor 1, press floor 3 and then quickly floor 2.');
          if (p2[0] < p3[0]) return h.fail('Press floor 3 first. Click Run to start again.');
          const a = L.indexOf(2),
            b = L.indexOf(3);
          if (b >= 0 && (a < 0 || b < a)) return h.fail('The cabin went to floor 3 first. Click Run to start again.');
          return b > a || h.fail('Wait for the cabin.');
        },
        sol: () => lift(2, liftFull(true, false))
      },
      {
        id: 'stop',
        title: 'The emergency stop',
        text: [
          'Add a button on pin 5 and a buzzer on pin 6.',
          'The first press stops the cabin at once, also between two floors. The buzzer sounds.',
          'The second press starts the lift again, and it finishes its work.'
        ],
        see: 'Press the button while the cabin moves. It stops. Press again, and it goes on.',
        because: 'The sketch checks the emergency button first in each loop. Safety always has the first place.',
        hint: 'if (newStop()) stopped = !stopped;\nif (stopped) {\n  tone(SOUND, 400);\n  return;   // Nothing else runs.\n}\nnoTone(SOUND);',
        run: true,
        keeps: ['call', 'list', 'door', 'order'],
        runMs: 16000,
        do: [
          [800, 'press', 'BTN3'],
          [1000, 'release', 'BTN3'],
          [2000, 'press', 'BTN4'],
          [2200, 'release', 'BTN4'],
          [5000, 'press', 'BTN4'],
          [5200, 'release', 'BTN4']
        ],
        check: h => {
          if (!liftOk(h)) return false;
          const e = h.at('button', 5),
            z = h.at('buzzer', 6);
          if (!e) return h.fail('Connect a push button to pin 5.');
          if (!z) return h.fail('Connect a buzzer to pin 6.');
          const n = rises(h, 'e', !!h.st(e).down).length,
            s = h.first('servo'),
            d = h.data,
            move = d.a !== undefined && Math.abs(s.angle - d.a) > 0.2;
          d.a = s.angle;
          const between = ![0, 90, 180].some(a => Math.abs(s.angle - a) < 6);
          if (h.held('stop', n === 1 && between && !move && h.st(z).f > 30) > 1200) h.mark('stop');
          if (!h.has('stop')) return h.fail('Call floor 3. Then press the emergency button between two floors.');
          if (n < 2) return h.fail('Press the emergency button again.');
          return (floorAt(h) === 3 && !h.st(z).f) || h.fail('The cabin must go on to floor 3.');
        },
        sol: () => lift(3, liftFull(true, true))
      }
    ],
    better: [
      'Show an arrow on the LCD for the direction.',
      'After 10 seconds with no call, go back to floor 1.',
      'Add a light sensor in the door. The door stays open while a person stands there.'
    ],
    wrap: ['Write the safety rules first. Then write the rest.', 'A list of requests makes a machine fair.'],
    real: ['Build the cabin from paper. A string from the servo arm can move it up and down.']
  });
  function liftFull(order, stop) {
    return (
      LIFT +
      'const int DOOR = 8;\n' +
      (stop ? 'const int STOP = 5;\nconst int SOUND = 6;\n' : '') +
      C`
enum State { WAIT, MOVE, OPEN, CLOSE };
State state = WAIT;
unsigned long since = 0;

bool calls[3] = {false, false, false};
int angle = 0;
int target = 0;
int floorNow = 0;
${order ? 'int direction = 1;      // 1 = up, -1 = down\n' : ''}unsigned long lastStep = 0;
${stop ? 'bool stopped = false;\nbool lastStop = HIGH;\n' : ''}` +
      LSET.replace(
        '  cabin.attach(9);',
        `  pinMode(DOOR, OUTPUT);\n${stop ? '  pinMode(STOP, INPUT_PULLUP);\n' : ''}  cabin.attach(9);`
      ) +
      C`

void loop() {
${
  stop
    ? `  if (newStop()) stopped = !stopped;
  if (stopped) {
    tone(SOUND, 400);
    return;   // Nothing else runs.
  }
  noTone(SOUND);

`
    : ''
}  readCalls();
  switch (state) {
    case WAIT: {
      int next = nextCall();
      if (next >= 0) {
        target = next;
        change(MOVE);
      }
      break;
    }
    case MOVE:
${order ? '      stopOnTheWay();\n' : ''}      if (moveCabin()) {
        floorNow = target;
        calls[target] = false;
        showFloor();
        digitalWrite(DOOR, HIGH);
        change(OPEN);
      }
      break;
    case OPEN:
      if (millis() - since > 2000) {
        digitalWrite(DOOR, LOW);
        change(CLOSE);
      }
      break;
    case CLOSE:   // The door needs time to close.
      if (millis() - since > 500) change(WAIT);
      break;
  }
}

void change(State next) {
  state = next;
  since = millis();
}
${
  order
    ? `
// The next call in the present direction. If there is none, look in the other direction.
int nextCall() {
  if (calls[floorNow]) return floorNow;
  for (int k = 0; k < 2; k++) {
    for (int f = floorNow + direction; f >= 0 && f < 3; f += direction) {
      if (calls[f]) return f;
    }
    direction = -direction;
  }
  return -1;
}

// A new call for a floor that is ahead: stop there first.
void stopOnTheWay() {
  for (int f = 0; f < 3; f++) {
    bool ahead = direction > 0 ? PLACE[f] > angle + 5 && f < target : PLACE[f] < angle - 5 && f > target;
    if (calls[f] && ahead) target = f;
  }
}
`
    : `
int nextCall() {
  for (int i = 0; i < 3; i++) {
    if (calls[i]) return i;
  }
  return -1;
}
`
}${
        stop
          ? `
// True one time for each press of the emergency button.
bool newStop() {
  bool now = digitalRead(STOP);
  bool start = now == LOW && lastStop == HIGH;
  if (now != lastStop) delay(20);   // The button bounces. Wait a short time.
  lastStop = now;
  return start;
}
`
          : ''
      }` +
      READ +
      STEP +
      SHOWF
    );
  }
})();
