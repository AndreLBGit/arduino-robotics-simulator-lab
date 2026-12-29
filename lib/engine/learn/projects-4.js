// The large projects of level 4 (Engineer).
import AS from '../../as.js';

(function () {
  const { mk, project } = AS,
    { C, BLACK, RED, button } = AS.projectKit,
    { car, DRIVE, DRIVEF, MODES, PING } = AS.robotKit;
  const bot = h => h.first('robot') || h.fail('Your circuit has no robot car.') || null;
  const still = (h, s, ms = 500) => h.held('still', Math.abs(s.vl) + Math.abs(s.vr) < 0.01) > ms;
  const turned = s => (s.turned * 180) / Math.PI;
  const sent = (h, re) => h.sim.sent.filter(q => re.test(q.text.trim()));

  // ---------------------------------------------------------------- Data logger
  const logger = code =>
    mk()
      .power()
      .put('dht11', 'DHT1', 'e3', { temp: 23, hum: 48 })
      .wire('2', 'a3')
      .to5V('a4')
      .toGnd('a5')
      .put('ldr', 'LDR1', 'e14', { lux: 300 })
      .put('resistor', 'R9', 'c16', { ohms: 10000 })
      .to5V('a14')
      .wire('A0', 'a16')
      .toGnd('a20')
      .done(code);
  const HEAD = C`
#include <DHT.h>

DHT sensor(2, DHT11);
const int LIGHT = A0;
`;
  const LREAD = C`

// One line of text from Serial. It never waits. Gives true when the line is complete.
bool readLine() {
  while (Serial.available()) {
    char c = Serial.read();
    if (c == '\n') return true;
    if (c != '\r') line += c;
  }
  return false;
}
`;
  const loggerOk = h => {
    if (!h.first('dht11') || !h.powered('dht11'))
      return h.fail('Connect the DHT11 sensor. Its data pin goes to pin 2.');
    return h.divider('ldr', 'A0') || h.fail('Connect the light sensor and a 10 kΩ resistor to pin A0.');
  };
  const body = t => t.replace(/\*[0-9A-F]{2}$/i, '');
  const rowsOf = h =>
    h
      .lines()
      .map(t => /^(\d+),\s*(-?[\d.]+),\s*(\d+)$/.exec(body(t)))
      .filter(Boolean)
      .map(m => [+m[1], +m[2], +m[3]]);
  // The mean time between the last lines.
  const beat = (L, n = 5) => {
    const q = L.slice(-n);
    return q.length < n ? 0 : (q[n - 1][0] - q[0][0]) / (n - 1);
  };
  const logSketch = ({ ring, sum, keep }) =>
    HEAD.replace('#include <DHT.h>\n', keep ? '#include <DHT.h>\n#include <EEPROM.h>\n' : '#include <DHT.h>\n') +
    C`
unsigned long next = 0;       // the time of the next measurement
unsigned long interval = 500;
String line = "";
${ring ? '\nconst int SIZE = 20;\nint ring[SIZE];               // the last light values\nint head = 0;                 // the place for the next value\nint count = 0;\n' : ''}
void setup() {
  Serial.begin(9600);
  sensor.begin();
${keep ? '\n  int saved = EEPROM.read(0);   // the interval in steps of 10 ms\n  if (saved != 255) interval = saved * 10;\n' : ''}}

void loop() {
  if (millis() >= next) {
    next += interval;   // Add. Do not use millis() here, or the time drifts.
    measure();
  }
  if (readLine()) {
    command(line);
    line = "";
  }
}

void measure() {
  int light = analogRead(LIGHT);
${ring ? '  ring[head] = light;\n  head = (head + 1) % SIZE;   // After the last place comes place 0.\n  if (count < SIZE) count++;\n' : ''}  ${sum ? 'sendLine' : 'Serial.println'}(String(next - interval) + "," + String(sensor.readTemperature(), 1) + "," + String(light));
}

void command(String text) {
  if (text == "GET") {
    ${sum ? 'sendLine' : 'Serial.println'}("NOW," + String(sensor.readTemperature(), 1) + "," + String(analogRead(LIGHT)));
  } else if (text.startsWith("RATE ")) {
    long value = text.substring(5).toInt();
    if (value < 100 || value > 2000) {
      ${sum ? 'sendLine' : 'Serial.println'}("ERR");
      return;
    }
    interval = value;
${keep ? '    EEPROM.update(0, value / 10);\n' : ''}    ${sum ? 'sendLine' : 'Serial.println'}("OK");
${ring ? '  } else if (text == "DUMP") {\n    dump();\n' : ''}  } else {
    ${sum ? 'sendLine' : 'Serial.println'}("ERR");
  }
}
${
  ring
    ? `
// Sends the values from the oldest to the newest.
void dump() {
  for (int i = 0; i < count; i++) {
    int place = (head - count + i + SIZE) % SIZE;
    ${sum ? 'sendLine(String(ring[place]))' : 'Serial.println(ring[place])'};
  }
  ${sum ? 'sendLine' : 'Serial.println'}("END");
}
`
    : ''
}${
      sum
        ? `
// Adds the checksum: the XOR of all characters, as two hex digits.
void sendLine(String text) {
  byte sum = 0;
  for (unsigned int i = 0; i < text.length(); i++) sum ^= text[i];
  Serial.print(text);
  Serial.print("*");
  if (sum < 16) Serial.print("0");
  Serial.println(sum, HEX);
}
`
        : ''
    }` +
    LREAD;
  project({
    id: 'b-logger',
    level: 4,
    title: 'Data logger',
    make: 'A station measures on time, keeps the last values and obeys text commands.',
    made: 'a data logger with its own protocol',
    idea: 'Exact timing, a ring buffer, and a protocol that finds errors.',
    hours: 5,
    needs: ['L09', 'L17', 'L18', 'L26'],
    words: ['serial', 'array', 'sensor'],
    start: () =>
      mk().done(
        HEAD +
          C`
// Stage 1: a DHT11 sensor on pin 2 and a light sensor on A0.
// Send one line each 500 ms: time,temperature,light

void setup() {
  Serial.begin(9600);
  sensor.begin();
}

void loop() {

}
`
      ),
    steps: [
      {
        id: 'time',
        title: 'Measure on time',
        text: [
          'Connect the DHT11 sensor to pin 2, and the light sensor with a 10 kΩ resistor to A0.',
          'Send one line each 500 ms: time, temperature and light. For example "1500,23.0,431".',
          'The time must not drift. Ten lines take exactly 5000 ms.'
        ],
        see: 'The Serial Monitor shows one line each 500 ms. The times are 0, 500, 1000 and so on.',
        because: 'next += 500 counts from the last plan, not from now. So a slow loop does not move the next lines.',
        hint: 'unsigned long next = 0;   // above setup()\n\nif (millis() >= next) {\n  next += 500;\n  // measure and send\n}',
        run: true,
        runMs: 8000,
        check: h => {
          if (!loggerOk(h)) return false;
          const L = rowsOf(h);
          if (L.length < 10) return h.fail('Send ten lines in the form 1500,23.0,431');
          const q = L.slice(-10),
            b = (q[9][0] - q[0][0]) / 9;
          if (Math.abs(b - 500) > 1.5)
            return h.fail(`The mean time between two lines is ${b.toFixed(1)} ms. The goal is 500 ms.`);
          if (Math.abs(q[9][1] - h.parts('dht11')[0].props.temp) > 2)
            return h.fail('The second value is not the temperature.');
          return q.every(r => r[2] > 0 && r[2] < 1024) || h.fail('The third value is not the light.');
        },
        sol: () =>
          logger(
            HEAD +
              C`
unsigned long next = 0;       // the time of the next measurement

void setup() {
  Serial.begin(9600);
  sensor.begin();
}

void loop() {
  if (millis() >= next) {
    Serial.print(next);
    Serial.print(",");
    Serial.print(sensor.readTemperature(), 1);
    Serial.print(",");
    Serial.println(analogRead(LIGHT));
    next += 500;   // Add. Do not use millis() here, or the time drifts.
  }
}
`
          )
      },
      {
        id: 'command',
        title: 'Obey commands',
        text: [
          'Read commands from Serial. GET sends one line now, for example "NOW,23.0,431".',
          'RATE 200 sets the time between two lines to 200 ms and sends "OK".',
          'Each other text gives the answer "ERR". The measurements must go on.'
        ],
        see: 'Send GET, then RATE 200, then HELLO. Each command gets its answer.',
        because:
          'A protocol is a fixed list of questions and answers. Then a program on a computer can use the station.',
        hint: 'if (text == "GET") {\n  // send one line\n} else if (text.startsWith("RATE ")) {\n  interval = text.substring(5).toInt();\n  Serial.println("OK");\n} else {\n  Serial.println("ERR");\n}',
        run: true,
        runMs: 8000,
        do: [
          [1200, 'send', 'GET\n'],
          [1800, 'send', 'RATE 200\n'],
          [2600, 'send', 'HELLO\n']
        ],
        check: h => {
          if (!loggerOk(h)) return false;
          const T = h.lines(),
            r = sent(h, /^RATE \d+$/);
          if (!sent(h, /^GET$/).length) return h.fail('Send GET.');
          if (!T.some(t => /^NOW,\s*-?[\d.]+,\s*\d+$/.test(t)))
            return h.fail('GET must give a line such as NOW,23.0,431');
          if (!r.length) return h.fail('Send RATE 200.');
          if (!T.includes('OK')) return h.fail('RATE 200 must give the answer OK.');
          const ms = +r[r.length - 1].text.trim().slice(5),
            b = beat(rowsOf(h));
          if (h.t - r[r.length - 1].t < ms * 6 || Math.abs(b - ms) > 5)
            return h.fail(`The time between two lines is ${Math.round(b)} ms. The goal is ${ms} ms.`);
          if (!sent(h, /^(?!GET$|RATE )./).length) return h.fail('Now send a wrong command, such as HELLO.');
          return T.includes('ERR') || h.fail('A wrong command must give the answer ERR.');
        },
        sol: () => logger(logSketch({}))
      },
      {
        id: 'ring',
        title: 'Keep the last 20 values',
        text: [
          'Keep the last 20 light values in a ring buffer. This is an array that starts again at place 0.',
          'DUMP sends them, one value in each line, from the oldest to the newest. Then it sends "END".'
        ],
        see: 'Send RATE 200 and change the light. After 5 seconds, send DUMP. You see the last 20 values.',
        because: 'The memory of the Uno is small. A ring buffer always has the newest data and never gets full.',
        hint: 'ring[head] = light;\nhead = (head + 1) % SIZE;   // After the last place comes place 0.\nif (count < SIZE) count++;',
        run: true,
        runMs: 10000,
        do: [
          [300, 'send', 'RATE 200\n'],
          [1500, 'set', 'LDR1', 'lux', 100],
          [3500, 'set', 'LDR1', 'lux', 800],
          [5000, 'set', 'LDR1', 'lux', 20],
          [7000, 'send', 'DUMP\n']
        ],
        check: h => {
          if (!loggerOk(h)) return false;
          if (!sent(h, /^DUMP$/).length) return h.fail('Wait for 25 lines or more. Then send DUMP.');
          const T = h.lines().map(body),
            e = T.lastIndexOf('END');
          if (e < 0) return h.fail('DUMP must end with the line END.');
          const v = [],
            before = [];
          for (let i = e - 1; i >= 0; i--) {
            const m = /^(\d+),\s*(-?[\d.]+),\s*(\d+)$/.exec(T[i]);
            if (m) before.unshift(+m[3]);
            else if (/^\d+$/.test(T[i]) && !before.length) v.unshift(+T[i]);
          }
          if (before.length < 21) return h.fail('Wait for 25 lines or more. Then send DUMP again.');
          if (v.length !== 20) return h.fail(`DUMP sent ${v.length} values. The goal is 20.`);
          return (
            v.join() === before.slice(-20).join() ||
            h.fail('The values must be the last 20 light values, from the oldest to the newest.')
          );
        },
        sol: () => logger(logSketch({ ring: true }))
      },
      {
        id: 'sum',
        title: 'Find errors in the data',
        text: [
          'Add a checksum to each line. It is the XOR of all characters, as two hex digits after "*".',
          'For example, the line "OK" becomes "OK*04".'
        ],
        see: 'Each line ends with a star and two digits.',
        because: 'A long wire can change a character. The receiver calculates the checksum again and finds the error.',
        hint: 'byte sum = 0;\nfor (unsigned int i = 0; i < text.length(); i++) sum ^= text[i];\nSerial.print(text);\nSerial.print("*");\nif (sum < 16) Serial.print("0");\nSerial.println(sum, HEX);',
        run: true,
        runMs: 8000,
        do: [[1000, 'send', 'RATE 200\n']],
        check: h => {
          if (!loggerOk(h)) return false;
          const T = h.lines().filter(Boolean);
          if (T.length < 12) return h.fail('Wait for 12 lines.');
          for (const t of T.slice(-12)) {
            const m = /^(.*)\*([0-9A-F]{2})$/i.exec(t);
            if (!m) return h.fail(`The line "${t}" has no checksum.`);
            const x = [...m[1]].reduce((a, c) => a ^ c.charCodeAt(0), 0);
            if (x !== parseInt(m[2], 16))
              return h.fail(
                `The checksum of "${m[1]}" is ${x.toString(16).toUpperCase().padStart(2, '0')}, not ${m[2]}.`
              );
          }
          return true;
        },
        sol: () => logger(logSketch({ ring: true, sum: true }))
      },
      {
        id: 'keep',
        title: 'Settings that stay',
        text: [
          'Save the interval in the EEPROM. This memory keeps its data with no power.',
          'One place holds 0 to 255, so save the interval in steps of 10 ms. Read it in setup().',
          'Send RATE 200. Then click Run again and send no command.'
        ],
        see: 'After the second Run, the station uses 200 ms from the start.',
        because: 'Variables lose their values at a restart. The EEPROM does not. An empty place gives 255.',
        hint: '// in setup():\nint saved = EEPROM.read(0);\nif (saved != 255) interval = saved * 10;\n\n// after RATE:\nEEPROM.update(0, interval / 10);',
        run: true,
        keeps: ['time', 'ring', 'sum'],
        runMs: 6000,
        before: sim => {
          sim.eeprom[0] = 20;
        },
        check: h => {
          if (!loggerOk(h)) return false;
          if (!h.usesEeprom()) return h.fail('Save the interval in the EEPROM, and read it in setup().');
          if (sent(h, /^RATE/).length) return h.fail('The interval is saved. Now click Run again and send no command.');
          if (h.sim.eeprom.every(v => v === 255)) return h.fail('The EEPROM is empty. Send RATE 200.');
          const L = rowsOf(h);
          if (L.length < 6) return h.fail('Wait for six lines.');
          const b = beat(L);
          return Math.abs(b - 500) > 40 || h.fail('The station started with 500 ms. It must use the saved value.');
        },
        sol: () => logger(logSketch({ ring: true, sum: true, keep: true }))
      }
    ],
    better: [
      'Add the command MEAN. It sends the mean of the last 20 values.',
      'Save the largest and the smallest temperature in the EEPROM.',
      'Write a small program on your computer that reads the lines and draws a chart.'
    ],
    wrap: ['Data needs a time, a fixed form and a checksum.', 'A ring buffer keeps the newest data in a small memory.'],
    real: [
      'One place of the EEPROM lives for about 100,000 write actions. Use update(), and do not write in each loop.'
    ]
  });

  // ---------------------------------------------------------------- Exact square: speed control with encoders
  const ENC = C`const int ENCL = 2;     // left wheel encoder
const int ENCR = 3;     // right wheel encoder
`;
  const ESET = C`  attachInterrupt(digitalPinToInterrupt(ENCL), stepLeft, CHANGE);
  attachInterrupt(digitalPinToInterrupt(ENCR), stepRight, CHANGE);
`;
  const WHEEL = C`
// One step is 5 mm of the wheel. The interrupts count the steps and measure the time of each step.
volatile long stepsL = 0, stepsR = 0;
volatile unsigned long lastL = 0, lastR = 0;     // micros() of the last step
volatile unsigned long timeL = 0, timeR = 0;     // microseconds for one step
`;
  const ISR = C`

void stepLeft() {
  unsigned long now = micros();
  timeL = now - lastL;
  lastL = now;
  stepsL++;
}

void stepRight() {
  unsigned long now = micros();
  timeR = now - lastR;
  lastR = now;
  stepsR++;
}

// 5 mm = 5,000,000 micrometers. Micrometers for each microsecond gives mm/s.
float speedOf(unsigned long time, unsigned long last) {
  if (time == 0 || micros() - last > 100000) return 0;   // The wheel stands.
  return 5000000.0 / time;
}
`;
  const CONTROL = C`

// Call this each 10 ms. goalL and goalR are speeds in mm/s. A negative goal turns the wheel back.
void control(float goalL, float goalR) {
  sumL += KI * (abs(goalL) - speedOf(timeL, lastL));
  sumR += KI * (abs(goalR) - speedOf(timeR, lastR));
  sumL = constrain(sumL, -60, 60);
  sumR = constrain(sumR, -60, 60);
  int left = constrain(70 + 0.35 * abs(goalL) + sumL, 0, 255);
  int right = constrain(70 + 0.35 * abs(goalR) + sumR, 0, 255);
  drive(goalL < 0 ? -left : left, goalR < 0 ? -right : right);
}
`;
  const MOVES = C`

// Stops at once: the two sides of each motor get the same level.
void halt() {
  drive(0, 0);
  analogWrite(ENA, 255);
  analogWrite(ENB, 255);
  delay(300);
}

void clearSteps() {
  noInterrupts();
  stepsL = 0;
  stepsR = 0;
  interrupts();
}

// Drives an exact distance. The wheel that is ahead gets a lower goal.
void forward(int mm) {
  clearSteps();
  int goal = mm / 5 - 2;   // The robot rolls about 2 steps more.
  while ((stepsL + stepsR) / 2 < goal) {
    int left = goal - (stepsL + stepsR) / 2;
    int speed = left < 20 ? 120 : 220;   // Slow down near the end.
    int error = stepsL - stepsR;
    control(speed - 15 * error, speed + 15 * error);
    delay(10);
  }
  halt();
}

// Turns on the spot. Each wheel drives a part of a circle with a radius of 65 mm.
void turn(int degrees) {
  clearSteps();
  int side = degrees > 0 ? 1 : -1;
  float goal = abs(degrees) * 0.01745 * 65 / 5 - 1.8;
  while ((stepsL + stepsR) / 2.0 < goal) {
    control(130 * side, -130 * side);
    delay(10);
  }
  halt();
}
`;
  const square = (loop, { setup = '', vars = '', ctl = true, moves = false, extra = '' } = {}) =>
    car(
      'empty',
      DRIVE +
        ENC +
        WHEEL +
        (ctl
          ? '\nconst float KI = 0.02;       // how fast the control corrects the power\nfloat sumL = 0, sumR = 0;    // the correction for each motor\n'
          : '') +
        vars +
        '\nvoid setup() {\n  Serial.begin(9600);\n' +
        MODES +
        ESET +
        setup +
        '}\n\nvoid loop() {\n' +
        loop +
        '}\n' +
        extra +
        ISR +
        (ctl ? CONTROL : '') +
        (moves ? MOVES : '') +
        DRIVEF,
      false,
      true
    );
  const place = (s, x, y, r = 0.05) => Math.hypot(s.x - x, s.y - y) < r;
  const HOME = AS.world.MAPS.empty.start;
  project({
    id: 'b-square',
    level: 4,
    title: 'Car with speed control',
    make: 'The car holds its speed, drives exact distances and obeys drive commands.',
    made: 'a car that drives exact ways',
    idea: 'Closed-loop control: measure the wheels, compare with the goal, and correct the power.',
    hours: 6,
    needs: ['L19', 'L24', 'L25'],
    words: ['robot', 'interrupt', 'pwm'],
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
          C`}

void loop() {
  drive(150, 150);
  // Stage 1: measure the speed of each wheel and send it.

  delay(100);
}
` +
          DRIVEF,
        false,
        true
      ),
    steps: [
      {
        id: 'speed',
        title: 'Measure the wheel speed',
        text: [
          'Each encoder changes its level after 5 mm. Use two interrupts and measure the time of one step.',
          'Calculate the speed in mm/s. Each 100 ms, send for example "left:215,right:208".'
        ],
        see: 'The two speeds are not equal, but the two motors get the same power.',
        because: 'Speed is distance divided by time. The right motor is a little weaker, as in a real car.',
        hint: 'void stepLeft() {\n  unsigned long now = micros();\n  timeL = now - lastL;   // the time for 5 mm\n  lastL = now;\n}\n\nfloat speed = 5000000.0 / timeL;   // mm/s',
        run: true,
        runMs: 5000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          const m = h
            .lines()
            .map(t => /^left:\s*(-?[\d.]+),\s*right:\s*(-?[\d.]+)/.exec(t))
            .filter(Boolean)
            .pop();
          if (!m) return h.fail('Send lines in the form left:215,right:208');
          const near = (a, v) => Math.abs(a - v * 1000) < Math.max(8, v * 40);
          if (s.vl < 0.05 || s.hit) return h.fail('The car must drive. Click Run to start again.');
          return (
            h.held('ok', near(+m[1], s.vl) && near(+m[2], s.vr)) > 500 ||
            h.fail(`The real speeds are ${Math.round(s.vl * 1000)} and ${Math.round(s.vr * 1000)} mm/s.`)
          );
        },
        sol: () =>
          square(
            C`  drive(150, 150);
  Serial.print("left:");
  Serial.print(speedOf(timeL, lastL), 0);
  Serial.print(",right:");
  Serial.println(speedOf(timeR, lastR), 0);
  delay(100);
`,
            { ctl: false }
          )
      },
      {
        id: 'hold',
        title: 'Hold the speed',
        text: [
          'Drive with exactly 200 mm/s on the two wheels.',
          'Each 10 ms, compare the speed with the goal. Add a small part of the error to the power.'
        ],
        see: 'After one second, the two speeds stay at 200 mm/s. The car drives straight.',
        because: 'The sum grows until the error is zero. This is integral control, the I in PID.',
        hint: 'const float KI = 0.02;   // above setup()\nfloat sumL = 0;\n\nsumL += KI * (200 - speedLeft);\nint left = constrain(140 + sumL, 0, 255);',
        run: true,
        runMs: 7000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.bumps) return h.fail('The car touched the wall. Click Run to start again.');
          const ok = Math.abs(s.vl - 0.2) < 0.008 && Math.abs(s.vr - 0.2) < 0.008;
          return (
            h.held('ok', ok) > 1500 ||
            h.fail(`The speeds are ${Math.round(s.vl * 1000)} and ${Math.round(s.vr * 1000)} mm/s. The goal is 200.`)
          );
        },
        sol: () =>
          square(
            C`  control(200, 200);
  delay(10);
`
          )
      },
      {
        id: 'way',
        title: 'Drive exactly 500 mm',
        text: [
          'Count the steps of the two wheels. Stop after 500 mm and stay still.',
          'Slow down near the end. Then the car does not roll too far.'
        ],
        see: 'The car stops 500 mm from the start.',
        because: 'The steps give the distance: 100 steps of 5 mm. A slow end makes the stop exact.',
        hint: 'int goal = 500 / 5 - 2;   // The car rolls about 2 steps more.\nwhile ((stepsL + stepsR) / 2 < goal) {\n  // control(...) each 10 ms\n}\nhalt();',
        run: true,
        runMs: 7000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.path < 0.2 || !still(h, s)) return h.fail('Drive 500 mm and then stay still.');
          const d = Math.hypot(s.x - HOME.x, s.y - HOME.y) * 1000;
          if (Math.abs(turned(s)) > 4)
            return h.fail('The car did not drive straight. Compare the steps of the two wheels.');
          return (
            Math.abs(d - 500) < 15 || h.fail(`The car stopped after ${Math.round(d)} mm. The goal is 485 to 515 mm.`)
          );
        },
        sol: () => square('', { moves: true, setup: '\n  forward(500);\n' })
      },
      {
        id: 'square',
        title: 'An exact square',
        text: [
          'Write turn(int degrees). The distance between the wheels is 130 mm.',
          'Drive a square: four times 500 mm and four turns of 90 degrees to the right.',
          'The car must stop at its start.'
        ],
        see: 'The path is a square, and its end touches its start.',
        because: 'A small error in each turn makes a large error at the end. So a square is a good test of a car.',
        hint: '// Each wheel drives a part of a circle with a radius of 65 mm.\nfloat goal = degrees * 0.01745 * 65 / 5;   // steps for each wheel',
        run: true,
        runMs: 24000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (place(s, HOME.x + 0.5, HOME.y, 0.06)) h.mark(1);
          if (h.has(1) && place(s, HOME.x + 0.5, HOME.y + 0.5, 0.07)) h.mark(2);
          if (h.has(2) && place(s, HOME.x, HOME.y + 0.5, 0.08)) h.mark(3);
          for (const i of [1, 2, 3]) if (!h.has(i)) return h.fail(`The car did not reach corner ${i}.`);
          if (!still(h, s, 700)) return h.fail('Drive back to the start and stay still.');
          const d = Math.hypot(s.x - HOME.x, s.y - HOME.y) * 1000,
            a = Math.abs(turned(s) - 360);
          if (d > 50) return h.fail(`The end is ${Math.round(d)} mm from the start. The limit is 50 mm.`);
          return a < 12 || a > 78 || h.fail(`The car turned ${Math.round(turned(s))} degrees. The goal is 360.`);
        },
        sol: () =>
          square('', {
            moves: true,
            setup: '\n  for (int i = 0; i < 4; i++) {\n    forward(500);\n    turn(90);\n  }\n'
          })
      },
      {
        id: 'remote',
        title: 'Drive by command',
        text: [
          'Read commands from Serial. "F 300" drives 300 mm. "R 90" and "L 90" turn the car.',
          'After each command, send "OK". Commands that come during a movement must wait, not get lost.',
          'Send F 400, R 90 and F 300 quickly.'
        ],
        see: 'The car does the three commands in order. The answer is OK, three times.',
        because: 'The Serial port keeps up to 64 characters until the sketch reads them. This is a small queue.',
        hint: "if (readLine()) {\n  int value = line.substring(2).toInt();\n  if (line[0] == 'F') forward(value);\n  if (line[0] == 'R') turn(value);\n  if (line[0] == 'L') turn(-value);\n  Serial.println(\"OK\");\n  line = \"\";\n}",
        run: true,
        runMs: 14000,
        do: [
          [500, 'send', 'F 400\n'],
          [700, 'send', 'R 90\n'],
          [900, 'send', 'F 300\n']
        ],
        check: h => {
          const s = bot(h);
          if (!s) return false;
          const q = sent(h, /^[FRL] \d+$/).map(x => x.text.trim());
          if (q.length < 3 || !q.some(t => t[0] !== 'F')) return h.fail('Send F 400, R 90 and F 300.');
          const ok = h.lines().filter(t => t === 'OK').length;
          if (ok < q.length || !still(h, s))
            return h.fail(`The car answered OK ${ok} times. Wait for ${q.length} answers.`);
          let x = HOME.x,
            y = HOME.y,
            a = 0;
          for (const t of q) {
            const v = +t.slice(2);
            if (t[0] === 'F') {
              x += (Math.cos(a) * v) / 1000;
              y += (Math.sin(a) * v) / 1000;
            } else a += ((t[0] === 'R' ? v : -v) * Math.PI) / 180;
          }
          if (s.bumps) return h.fail('The car touched the wall. Click Run and use shorter ways.');
          const d = Math.hypot(s.x - x, s.y - y) * 1000;
          return d < 50 || h.fail(`The car is ${Math.round(d)} mm from the correct place. The limit is 50 mm.`);
        },
        sol: () =>
          square(
            C`  if (!readLine()) return;
  int value = line.substring(2).toInt();
  if (line[0] == 'F') forward(value);
  if (line[0] == 'R') turn(value);
  if (line[0] == 'L') turn(-value);
  Serial.println("OK");
  line = "";
`,
            { moves: true, vars: 'String line = "";\n', extra: LREAD }
          )
      }
    ],
    better: [
      'Calculate the place of the car, x and y, from the steps. Send it after each command.',
      'Speed up slowly at the start. Then the wheels do not slip.',
      'Drive a circle: the outer wheel gets a higher speed than the inner wheel.'
    ],
    wrap: ['Measure, compare, correct: this is closed-loop control.', 'Exact robots count their wheel steps.'],
    real: ['Wheels slip on a smooth floor. Measure 1000 mm with a ruler and correct the 5 mm of one step.']
  });

  // ---------------------------------------------------------------- Robot arm
  const JOINTS = [
    ['1', '9', 'A0', '#e06a1b'],
    ['2', '10', 'A1', '#3c9a45'],
    ['3', '11', 'A2', '#2f7fd6']
  ];
  const arm = (n, code) => {
    // The upper + row has the 6 V of the battery. The two GND rows connect.
    const col = hole => AS.geom.pinPos({ kind: 'breadboard-half', x: 0, y: 0, rot: 0 }, hole).x,
      b = mk().power().at('battery', 'BAT1', 43, 42);
    b.wire('bn24', 'tn25', BLACK, [
      [31.2, 18.6],
      [31.2, 2]
    ])
      .wire('BAT1.P', 'tp24', RED, [
        [43, 44],
        [36.4, 44],
        [36.4, -1],
        [col('tp24'), -1]
      ])
      .wire('BAT1.N', 'tn24', BLACK, [
        [44, 45],
        [34.2, 45],
        [34.2, 0],
        [col('tn24') + 0.5, 0]
      ]);
    JOINTS.forEach(([i, pin, ana, color], k) => {
      const x = 42 + k * 9,
        g = 34.7 + k * 0.5,
        v = 36.9 + k * 0.5,
        plus = 'tp' + (22 - 2 * k),
        minus = 'tn' + (22 - 2 * k);
      b.at('servo', 'SERVO' + i, x, 20)
        .wire('SERVO' + i + '.GND', minus, BLACK, [
          [x, 21.4 + k * 0.4],
          [g, 21.4 + k * 0.4],
          [g, -1.5 - k * 0.5],
          [col(minus) + 0.5, -1.5 - k * 0.5]
        ])
        .wire('SERVO' + i + '.VCC', plus, RED, [
          [x + 1, 23 + k * 0.4],
          [v, 23 + k * 0.4],
          [v, -3.2 - k * 0.5],
          [col(plus), -3.2 - k * 0.5]
        ])
        .wire(pin, 'SERVO' + i + '.SIG', color, [
          [AS.geom.pinPos({ kind: 'uno', x: 2, y: 22, rot: 0 }, pin).x, 20.6 - k * 0.5],
          [32.4 + k * 0.5, 20.6 - k * 0.5],
          [32.4 + k * 0.5, 24.8 + k * 0.5],
          [x + 2, 24.8 + k * 0.5]
        ])
        .put('pot', 'POT' + i, 'e' + (1 + k * 6), { pos: 0.5 })
        .toGnd('a' + (1 + k * 6))
        .wire(ana, 'a' + (3 + k * 6), color)
        .to5V('a' + (5 + k * 6));
    });
    if (n > 1) button(b, 'BTN1', '2', 19);
    if (n > 2) button(b, 'BTN2', '3', 23);
    return b.done(code);
  };
  const ARM = C`
#include <Servo.h>

const int KNOB[3] = {A0, A1, A2};      // base, arm and hand
const int MOTOR[3] = {9, 10, 11};
Servo joint[3];
`;
  const armOk = h => {
    if (![9, 10, 11].every(pin => h.at('servo', pin, ['SIG'])))
      return h.fail('Add three servo motors for the pins 9, 10 and 11.');
    if (!['A0', 'A1', 'A2'].every(pin => h.at('pot', pin, ['W'])))
      return h.fail('Add three potentiometers for A0, A1 and A2.');
    if (!h.parts('battery').length) return h.fail('Three servos need more current than USB gives. Add a battery.');
    if (!h.at('battery', 'GND', ['N'])) return h.fail('Connect the − side of the battery to GND of the Uno.');
    return h.noErrors();
  };
  const angles = h => [9, 10, 11].map(pin => h.st(h.at('servo', pin, ['SIG'])).angle);
  const knobs = h => ['A0', 'A1', 'A2'].map(pin => +h.at('pot', pin, ['W']).props.pos * 180);
  const same = (a, b, tol = 6) => a.every((v, i) => Math.abs(v - b[i]) < tol);
  const isDown = (h, pin) => {
    const p = h.at('button', pin);
    return !!p && !!h.st(p).down;
  };
  // Two answers with the same parts share this code.
  const SMOOTH = C`

// Moves each joint by one degree to its goal. Gives true when all joints are there.
bool step() {
  bool done = true;
  for (int i = 0; i < 3; i++) {
    if (angle[i] < goal[i]) angle[i]++;
    if (angle[i] > goal[i]) angle[i]--;
    if (angle[i] != goal[i]) done = false;
    joint[i].write(angle[i]);
  }
  return done;
}

void readKnobs() {
  for (int i = 0; i < 3; i++) {
    int value = map(analogRead(KNOB[i]), 0, 1023, 0, 180);
    if (abs(value - goal[i]) > 1) goal[i] = value;   // Ignore the noise.
  }
}
`;
  const armSketch = ({ save, play, keep }) =>
    (keep ? ARM.replace('#include <Servo.h>\n', '#include <EEPROM.h>\n#include <Servo.h>\n') : ARM) +
    C`${save ? 'const int SAVE = 2;\n' : ''}${play ? 'const int PLAY = 3;\n' : ''}
int angle[3] = {90, 90, 90};   // where each joint is
int goal[3] = {90, 90, 90};    // where each joint must go
${save ? '\nconst int MAX = 8;\nint place[MAX][3];             // the saved positions\nint count = 0;\nbool lastSave = HIGH;\n' : ''}${play ? '\nbool playing = false;\nint now = 0;                   // the position that the arm goes to\nunsigned long arrived = 0;     // when the arm came to the position\nbool lastPlay = HIGH;\n' : ''}
void setup() {
  Serial.begin(9600);
${save ? '  pinMode(SAVE, INPUT_PULLUP);\n' : ''}${play ? '  pinMode(PLAY, INPUT_PULLUP);\n' : ''}  for (int i = 0; i < 3; i++) joint[i].attach(MOTOR[i]);
${keep ? '  load();\n' : ''}}

void loop() {
${
  play
    ? `  if (pressed(PLAY, lastPlay) && count > 0) {
    playing = !playing;
    now = 0;
    arrived = 0;
  }
  if (playing) playStep();
  else readKnobs();
  step();
  if (!playing && pressed(SAVE, lastSave) && count < MAX) savePlace();
`
    : save
      ? '  readKnobs();\n  step();\n  if (pressed(SAVE, lastSave) && count < MAX) savePlace();\n'
      : '  readKnobs();\n  step();\n'
}  delay(10);
}
${
  play
    ? `
// Goes to the next position, 500 ms after the arm came to this one.
void playStep() {
  for (int i = 0; i < 3; i++) goal[i] = place[now][i];
  if (!step()) return;
  if (arrived == 0) arrived = millis();
  if (millis() - arrived > 500) {
    now = (now + 1) % count;
    arrived = 0;
  }
}
`
    : ''
}${
      save
        ? `
void savePlace() {
  Serial.print("Saved ");
  Serial.print(count + 1);
  Serial.print(":");
  for (int i = 0; i < 3; i++) {
    place[count][i] = angle[i];
    Serial.print(" ");
    Serial.print(angle[i]);
${keep ? '    EEPROM.update(1 + count * 3 + i, angle[i]);\n' : ''}  }
  Serial.println();
  count++;
${keep ? '  EEPROM.update(0, count);   // Place 0 holds the number of positions.\n' : ''}}

// True one time for each press.
bool pressed(int pin, bool &last) {
  bool level = digitalRead(pin);
  bool start = level == LOW && last == HIGH;
  last = level;
  return start;
}
`
        : ''
    }${
      keep
        ? `
void load() {
  int saved = EEPROM.read(0);
  if (saved > MAX) return;   // An empty EEPROM gives 255.
  count = saved;
  for (int k = 0; k < count; k++) {
    for (int i = 0; i < 3; i++) place[k][i] = EEPROM.read(1 + k * 3 + i);
  }
  Serial.print("Positions: ");
  Serial.println(count);
}
`
        : ''
    }` +
    SMOOTH;
  // Which of the positions the arm visits, in order.
  const visits = (h, list) => {
    const a = angles(h),
      i = list.findIndex(q => same(q, a, 5));
    return h.seq('visits', h.stable('v', i, 250)).filter(q => q !== null && q >= 0);
  };
  const inOrder = (v, n) => {
    const t = v.join('');
    return t.includes(Array.from({ length: n }, (_, i) => i).join(''));
  };
  const turn = (t, a, b, c) => [
    [t, 'set', 'POT1', 'pos', a],
    [t, 'set', 'POT2', 'pos', b],
    [t, 'set', 'POT3', 'pos', c]
  ];
  const click = (t, id) => [
    [t, 'press', id],
    [t + 200, 'release', id]
  ];
  project({
    id: 'b-arm',
    level: 4,
    title: 'Robot arm that learns',
    make: 'You show the arm some positions with three knobs. Then it repeats the movement alone.',
    made: 'an arm that learns a movement',
    idea: 'Teach and repeat: save positions in an array, and play them back smoothly.',
    hours: 5,
    needs: ['L08', 'L13', 'L18', 'L22'],
    words: ['servo', 'array', 'current'],
    start: () =>
      mk().done(
        ARM +
          C`
// Stage 1: the servo motors on the pins 9, 10 and 11 are the base, the arm and the hand.
// The knobs on A0, A1 and A2 move them. A battery of 6 V gives the power for the servo motors.

void setup() {

}

void loop() {

}
`
      ),
    steps: [
      {
        id: 'joints',
        title: 'Three joints',
        text: [
          'Connect three servo motors, three potentiometers and a battery of 6 V.',
          'The battery gives the power for the servo motors. Connect its − side to GND of the Uno.',
          'Each knob moves one joint from 0 to 180 degrees.'
        ],
        see: 'Turn a knob. Its joint follows.',
        because: 'A moving servo uses 200 mA. Three of them use too much for USB, so they need a battery.',
        hint: 'for (int i = 0; i < 3; i++) {\n  joint[i].write(map(analogRead(KNOB[i]), 0, 1023, 0, 180));\n}',
        run: true,
        runMs: 7000,
        do: [...turn(800, 0.1, 0.5, 0.9), ...turn(3000, 0.8, 0.2, 0.4)],
        check: h => {
          if (!armOk(h)) return false;
          const k = knobs(h),
            a = angles(h);
          if (h.stable('k', k.join(), 1500) && same(k, a, 7)) h.seq('spots', k.map(v => Math.round(v / 30)).join());
          const S = h.data.spots || [];
          if (!S.length) return h.fail('Each joint must go to the angle of its knob.');
          return (
            [0, 1, 2].every(i => new Set(S.map(q => q.split(',')[i])).size > 1) ||
            h.fail('Turn each of the three knobs to a different place.')
          );
        },
        sol: () =>
          arm(
            1,
            ARM +
              C`
void setup() {
  for (int i = 0; i < 3; i++) joint[i].attach(MOTOR[i]);
}

void loop() {
  for (int i = 0; i < 3; i++) {
    joint[i].write(map(analogRead(KNOB[i]), 0, 1023, 0, 180));
  }
  delay(10);
}
`
          )
      },
      {
        id: 'smooth',
        title: 'Move smoothly',
        text: [
          'Keep two arrays: angle[3] is the present place, goal[3] is the target.',
          'Each 10 ms, move each joint by one degree to its goal.'
        ],
        see: 'Turn a knob quickly. The joint follows slowly and does not shake.',
        because: 'A fast stop shakes a real arm, and it can break. The limit of one degree is also a speed limit.',
        hint: 'if (angle[i] < goal[i]) angle[i]++;\nif (angle[i] > goal[i]) angle[i]--;\njoint[i].write(angle[i]);',
        run: true,
        runMs: 7000,
        do: [...turn(1000, 0.05, 0.95, 0.5)],
        check: h => {
          if (!armOk(h)) return false;
          const a = angles(h),
            d = h.data;
          if (h.t > 700) {
            if (d.a && a.some((v, i) => Math.abs(v - d.a[i]) > 6))
              return h.fail('A joint moves too fast. Click Run to start again.');
            d.a = a;
          }
          const k = knobs(h);
          if (k.some((v, i) => Math.abs(v - a[i]) > 40)) h.mark('jump');
          if (!h.has('jump')) return h.fail('Turn a knob quickly by a half turn.');
          return same(k, a, 6) || h.fail('Wait until each joint is at its goal.');
        },
        sol: () => arm(1, armSketch({}))
      },
      {
        id: 'save',
        title: 'Save positions',
        text: [
          'Add a button on pin 2. Each press saves the three angles in an array. Keep up to 8 positions.',
          'Send each saved position, for example "Saved 1: 20 90 160".'
        ],
        see: 'Move the arm and press the button. Do this three times. Three lines show the angles.',
        because: 'An array with two sizes is a table: one row for each position, one column for each joint.',
        hint: 'int place[8][3];   // above setup()\nint count = 0;\n\nfor (int i = 0; i < 3; i++) place[count][i] = angle[i];\ncount++;',
        run: true,
        runMs: 14000,
        do: [
          ...turn(500, 0.1, 0.5, 0.8),
          ...click(3000, 'BTN1'),
          ...turn(3500, 0.6, 0.2, 0.3),
          ...click(6000, 'BTN1'),
          ...turn(6500, 0.9, 0.7, 0.6),
          ...click(9000, 'BTN1')
        ],
        check: h => {
          if (!armOk(h)) return false;
          if (!h.at('button', 2)) return h.fail('Connect a push button to pin 2.');
          savedPlaces(h);
          const S = h.data.saved || [],
            L = h
              .lines()
              .map(t => /^Saved (\d+):\s*(\d+)\s+(\d+)\s+(\d+)/i.exec(t))
              .filter(Boolean)
              .map(m => [+m[1], [+m[2], +m[3], +m[4]]]);
          if (S.length < 3) return h.fail(`You saved ${S.length} positions. Save 3.`);
          if (L.length < S.length) return h.fail('Each press must send one line such as "Saved 1: 20 90 160".');
          return (
            L.every(([n, a], i) => n === i + 1 && (!S[i] || same(a, S[i], 5))) ||
            h.fail('The line must show the angles of the arm at the time of the press.')
          );
        },
        sol: () => arm(2, armSketch({ save: true }))
      },
      {
        id: 'play',
        title: 'Repeat the movement',
        text: [
          'Add a button on pin 3. It starts and stops the playback.',
          'In the playback, the arm goes to position 1, 2, 3 and so on. It waits 500 ms at each one.',
          'The knobs do nothing during the playback.'
        ],
        see: 'Save three positions and press the second button. The arm repeats your movement again and again.',
        because: 'Real factory robots learn in the same way. A person shows the positions one time.',
        hint: 'for (int i = 0; i < 3; i++) goal[i] = place[now][i];\nif (step()) {\n  // The arm is there. Wait 500 ms, then:\n  now = (now + 1) % count;\n}',
        run: true,
        runMs: 24000,
        do: [
          ...turn(500, 0.1, 0.5, 0.8),
          ...click(3000, 'BTN1'),
          ...turn(3500, 0.6, 0.2, 0.3),
          ...click(6000, 'BTN1'),
          ...turn(6500, 0.9, 0.7, 0.6),
          ...click(9000, 'BTN1'),
          ...click(9800, 'BTN2')
        ],
        check: h => {
          if (!armOk(h)) return false;
          if (!h.at('button', 3)) return h.fail('Connect a push button to pin 3.');
          savedPlaces(h);
          const S = h.data.saved || [];
          if (S.length < 3) return h.fail(`You saved ${S.length} positions. Save 3 that are different.`);
          if (isDown(h, 3)) h.mark('play');
          if (!h.has('play')) return h.fail('Now press the button on pin 3.');
          const v = visits(h, S);
          h.data.visits = v;
          return inOrder(v, S.length) || h.fail('The arm must go to each saved position in order.');
        },
        sol: () => arm(3, armSketch({ save: true, play: true }))
      },
      {
        id: 'keep',
        title: 'Remember without power',
        text: [
          'Save each position in the EEPROM too. Read all positions in setup().',
          'Save three positions. Then click Run again and press only the button on pin 3.'
        ],
        see: 'After the second Run, the arm repeats the movement that you showed before.',
        because: 'Place 0 of the EEPROM holds the number of positions. The angles follow, three for each position.',
        hint: 'EEPROM.update(1 + count * 3 + i, angle[i]);\nEEPROM.update(0, count);\n\n// in setup():\ncount = EEPROM.read(0);\nif (count > 8) count = 0;   // An empty EEPROM gives 255.',
        run: true,
        keeps: ['joints', 'smooth', 'save', 'play'],
        runMs: 14000,
        before: sim => {
          sim.eeprom.set([3, 18, 90, 144, 108, 36, 54, 162, 126, 108]);
        },
        do: [...click(800, 'BTN2')],
        check: h => {
          if (!armOk(h)) return false;
          if (!h.usesEeprom()) return h.fail('Save the positions in the EEPROM, and read them in setup().');
          if (isDown(h, 2)) h.mark('save');
          if (h.has('save')) return h.fail('The position is saved. After three positions, click Run again.');
          if (isDown(h, 3)) h.mark('play');
          if (!h.has('play')) return h.fail('Press the button on pin 3. The arm must know its positions.');
          const a = angles(h).map(v => Math.round(v));
          if (h.stable('rest', a.join(), 300) && h.t > 1500) {
            const d = h.data.places || (h.data.places = []);
            if (!d.some(q => same(q, a, 6)) && !same(a, knobs(h), 6)) d.push(a);
          }
          const n = (h.data.places || []).length;
          return n >= 3 || h.fail(`The arm visited ${n} positions. The goal is 3.`);
        },
        sol: () => arm(3, armSketch({ save: true, play: true, keep: true }))
      }
    ],
    better: [
      'Hold the first button for two seconds to delete all positions.',
      'Save the speed of each movement too.',
      'Move the three joints so that they all arrive at the same time.'
    ],
    wrap: [
      'Teach and repeat needs only an array and a smooth movement.',
      'Motors need their own power, with a common GND.'
    ],
    real: ['Build the arm from thick paper or wood sticks. Keep your fingers away while it moves.']
  });
  // The angles of the arm at each press of the save button.
  function savedPlaces(h) {
    const d = h.data,
      on = isDown(h, 2);
    if (!d.saved) d.saved = [];
    if (on && !d.on) d.saved.push(angles(h));
    d.on = on;
  }

  // ---------------------------------------------------------------- Warehouse robot
  const SHELF = [0.65, 1.05, 1.45];
  const LINE = C`const int LEFT = A0;
const int MID = A1;
const int RIGHT = A2;
const int TRIG = 12;
const int ECHO = 11;
`;
  const FOLLOW = C`

bool onLeft() {
  return digitalRead(LEFT);
}
bool onMid() {
  return digitalRead(MID);
}
bool onRight() {
  return digitalRead(RIGHT);
}

// All three sensors see black: a side path starts here.
bool crossing() {
  return onLeft() && onMid() && onRight();
}

// One small step along the line.
void follow() {
  if (onLeft() && !onRight()) drive(110, 150);
  else if (onRight() && !onLeft()) drive(150, 110);
  else drive(140, 143);
  delay(5);
}

void halt() {
  drive(0, 0);
  analogWrite(ENA, 255);
  analogWrite(ENB, 255);
  delay(300);
}

// Follows the line to crossing number n.
void toCrossing(int n) {
  int count = 0;
  while (true) {
    follow();
    if (!crossing()) continue;
    count++;
    Serial.print("Crossing ");
    Serial.println(count);
    if (count == n) break;
    while (crossing()) follow();   // Leave this crossing.
  }
}
`;
  const TURNS = C`

// The sensors are 80 mm in front of the wheels. So drive on until the wheels are at the crossing.
void toWheels() {
  drive(140, 143);
  delay(430);
  halt();
}

// Turns until the middle sensor finds the next line. side: 1 = right, -1 = left
void turnToLine(int side) {
  drive(115 * side, -115 * side);
  delay(350);                  // Leave the present line.
  while (!onMid()) {
    // Turn.
  }
  halt();
}

// Drives on the side path until the shelf is near.
void toShelf() {
  while (readDistance() > 12) {
    for (int i = 0; i < 5; i++) follow();
  }
  halt();
}
`;
  const BACK = C`

// From the shelf back to the start.
void goHome() {
  turnToLine(1);               // Half a turn: the same path, but back.
  while (!crossing()) follow();
  toWheels();
  turnToLine(1);               // To the main line.
  while (onLeft() || onMid() || onRight()) follow();   // The line ends at the start.
  halt();
  turnToLine(1);               // Look at the shelves again.
}
`;
  const store = (loop, { setup = '', vars = '', n = 1, extra = '' } = {}) =>
    car(
      'warehouse',
      DRIVE +
        LINE +
        vars +
        '\nvoid setup() {\n  Serial.begin(9600);\n' +
        MODES +
        '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n' +
        setup +
        '}\n\nvoid loop() {\n' +
        loop +
        '}\n' +
        extra +
        FOLLOW +
        (n > 1 ? TURNS : '') +
        (n > 2 ? BACK : '') +
        '\n' +
        PING +
        DRIVEF,
      true
    );
  const storeOk = h => {
    const s = bot(h);
    if (!s) return null;
    if (s.map !== 'warehouse') return h.fail('Click the robot. Select the area "Warehouse".') || null;
    if (s.bumps) return h.fail('The robot touched a shelf or a wall. Click Run to start again.') || null;
    if (AS.world.lineDist(AS.world.MAPS.warehouse.line, s.x, s.y) > 0.12)
      return h.fail('The robot lost the line. Click Run to start again.') || null;
    return s;
  };
  // The shelf (1 to 3) where the robot stands, 0 at the start place, or null.
  const where = (h, s) => {
    const rest = still(h, s, 250);
    if (!rest) return null;
    const i = SHELF.findIndex(x => Math.abs(s.x - x) < 0.06);
    if (i >= 0 && s.y < 0.4) return i + 1;
    return s.x < 0.36 && Math.abs(s.y - 1) < 0.08 ? 0 : null;
  };
  project({
    id: 'b-store',
    level: 4,
    title: 'Warehouse robot',
    make: 'You send an order. The robot drives to the correct shelf, comes back and reports.',
    made: 'a robot that works in a warehouse',
    idea: 'Build small functions that you can trust, and put them together to a large plan.',
    hours: 6,
    needs: ['L19', 'L24', 'L25', 'L26'],
    words: ['robot', 'state', 'serial'],
    start: () =>
      car(
        'warehouse',
        DRIVE +
          LINE +
          C`
void setup() {
  Serial.begin(9600);
` +
          MODES +
          C`  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}

void loop() {
  // Stage 1: follow the main line and count the side paths.
  // All three sensors see black at a side path. Stop at side path 3.

}
` +
          DRIVEF,
        true
      ),
    steps: [
      {
        id: 'count',
        title: 'Count the side paths',
        text: [
          'Follow the main line. All three line sensors see black where a side path starts.',
          'Send "Crossing 1", "Crossing 2" and "Crossing 3". Stop at the third side path and stay still.'
        ],
        see: 'The robot passes two side paths and stops at the third one.',
        because: 'The robot sees each crossing for many loops. So it must leave a crossing before it counts again.',
        hint: 'if (crossing()) {\n  count++;\n  while (crossing()) follow();   // Leave this crossing.\n}',
        run: true,
        runMs: 14000,
        check: h => {
          const s = storeOk(h);
          if (!s) return false;
          const n = h.lines().filter(t => /^Crossing \d/.test(t));
          if (s.x < 0.4 || !still(h, s, 700)) return h.fail('Follow the main line. Then stay still at side path 3.');
          if (Math.abs(s.x + 0.08 - 1.45) > 0.1)
            return h.fail('The robot stopped at a different place. The goal is side path 3.');
          return (
            (n.length === 3 && n[2] === 'Crossing 3') ||
            h.fail(`The robot counted ${n.length} side paths. The goal is 3.`)
          );
        },
        sol: () => store('', { setup: '\n  toCrossing(3);\n  halt();\n' })
      },
      {
        id: 'shelf',
        title: 'Go to shelf 2',
        text: [
          'At side path 2, drive on until the wheels are at the crossing. Then turn left until you find the line.',
          'Follow the side path. Stop when the shelf is nearer than 12 cm, and stay still.'
        ],
        see: 'The robot turns into the second side path and stops in front of the shelf.',
        because: 'The sensors are 80 mm in front of the wheels. The robot turns around its wheels, not its sensors.',
        hint: 'drive(115 * side, -115 * side);\ndelay(350);          // Leave the present line.\nwhile (!onMid()) {   // Turn to the next line.\n}\nhalt();',
        run: true,
        runMs: 18000,
        check: h => {
          const s = storeOk(h);
          if (!s) return false;
          const w = where(h, s);
          if (w === null || (w === 0 && s.path < 0.3)) return h.fail('Drive to shelf 2 and stay still there.');
          return w === 2 || h.fail(w ? `The robot is at shelf ${w}. The goal is shelf 2.` : 'Drive to shelf 2.');
        },
        sol: () =>
          store('', {
            n: 2,
            setup: '\n  toCrossing(2);\n  toWheels();\n  turnToLine(-1);\n  toShelf();\n'
          })
      },
      {
        id: 'home',
        title: 'Come back',
        text: [
          'Wait one second at the shelf. Then turn around and follow the side path back.',
          'At the main line, turn to the start. The line ends there. Stop and stay still.'
        ],
        see: 'The robot drives to the shelf and back to its start.',
        because:
          'Each way back uses the same small functions: follow, turn and stop. You write each one only one time.',
        hint: 'turnToLine(1);                     // Half a turn: the same path, but back.\nwhile (!crossing()) follow();\ntoWheels();\nturnToLine(1);                     // To the main line.\nwhile (onLeft() || onMid() || onRight()) follow();',
        run: true,
        runMs: 32000,
        check: h => {
          const s = storeOk(h);
          if (!s) return false;
          const w = where(h, s);
          if (w > 0) h.mark(w);
          if (!h.has(2)) return h.fail('First drive to shelf 2 and stop there.');
          return (w === 0 && still(h, s, 800)) || h.fail('Now drive back to the start and stay still.');
        },
        sol: () =>
          store('', {
            n: 3,
            setup:
              '\n  toCrossing(2);\n  toWheels();\n  turnToLine(-1);\n  toShelf();\n  delay(1000);   // A person takes the box.\n  goHome();\n'
          })
      },
      {
        id: 'order',
        title: 'Obey an order',
        text: [
          'Wait at the start for an order from Serial, for example "GO 3".',
          'Drive to this shelf, wait one second and come back. Then send "DONE 3".',
          'For a shelf that is not there, send "ERR" and stay at the start.'
        ],
        see: 'Send GO 3. The robot drives to shelf 3, comes back and reports.',
        because: 'One function with the number of the shelf does all orders. The number is its parameter.',
        hint: 'void deliver(int shelf) {\n  toCrossing(shelf);\n  toWheels();\n  turnToLine(-1);\n  toShelf();\n  delay(1000);\n  goHome();\n  Serial.print("DONE ");\n  Serial.println(shelf);\n}',
        run: true,
        runMs: 42000,
        do: [
          [500, 'send', 'GO 7\n'],
          [1500, 'send', 'GO 3\n']
        ],
        check: h => {
          const s = storeOk(h);
          if (!s) return false;
          const w = where(h, s),
            q = sent(h, /^GO [123]$/),
            T = h.lines();
          if (w > 0) h.mark(w);
          if (!q.length) return h.fail('Send GO 3.');
          const n = +q[0].text.trim().slice(3);
          if (!h.has(n)) return h.fail(`The robot must drive to shelf ${n} and stop there.`);
          if (!T.includes('DONE ' + n)) return h.fail(`Drive back to the start. Then send "DONE ${n}".`);
          if (w !== 0) return h.fail('The robot must stay at the start after the work.');
          if (!sent(h, /^GO [04-9]$/).length) return h.fail('Now send GO 7. There is no shelf 7.');
          return T.includes('ERR') || h.fail('GO 7 must give the answer ERR.');
        },
        sol: () =>
          store(
            C`  if (!readLine()) return;
  int shelf = line.substring(3).toInt();
  if (line.startsWith("GO ") && shelf >= 1 && shelf <= 3) deliver(shelf);
  else Serial.println("ERR");
  line = "";
`,
            { n: 3, vars: 'String line = "";\n', extra: DELIVER() + LREAD }
          )
      },
      {
        id: 'queue',
        title: 'Many orders',
        text: [
          'People send orders while the robot drives. Do them all in order. Do not lose one.',
          'After each order, send the shelf and the time, for example "DONE 1 in 14 s".'
        ],
        see: 'Send GO 1 and then GO 2 at once. The robot does the two orders and reports two times.',
        because: 'The Serial port keeps the text until the sketch reads it. So the orders wait in a queue.',
        hint: 'unsigned long start = millis();\n// drive to the shelf and back\nSerial.print(" in ");\nSerial.print((millis() - start) / 1000);\nSerial.println(" s");',
        run: true,
        runMs: 60000,
        do: [
          [500, 'send', 'GO 1\n'],
          [900, 'send', 'GO 2\n']
        ],
        check: h => {
          const s = storeOk(h);
          if (!s) return false;
          const w = where(h, s),
            q = sent(h, /^GO [123]$/).map(x => +x.text.trim().slice(3)),
            D = h
              .lines()
              .map(t => /^DONE ([123]) in (\d+) s$/.exec(t))
              .filter(Boolean)
              .map(m => [+m[1], +m[2]]);
          const V = h.seq('shelves', w).filter(Boolean);
          if (q.length < 2) return h.fail('Send GO 1 and GO 2 while the robot drives.');
          if (D.length < q.length) return h.fail(`The robot did ${D.length} of ${q.length} orders.`);
          if (D.map(d => d[0]).join() !== q.join() || V.join() !== q.join())
            return h.fail('The robot must do the orders in the order in which they came.');
          return D.every(d => d[1] >= 5 && d[1] < 60) || h.fail('The time of an order is not correct.');
        },
        sol: () =>
          store(
            C`  if (!readLine()) return;   // The next orders wait in the Serial port.
  int shelf = line.substring(3).toInt();
  if (line.startsWith("GO ") && shelf >= 1 && shelf <= 3) deliver(shelf);
  else Serial.println("ERR");
  line = "";
`,
            { n: 3, vars: 'String line = "";\n', extra: DELIVER(true) + LREAD }
          )
      }
    ],
    better: [
      'Stop when a person stands on the path. Go on when the path is free.',
      'Do the order with the shortest way first.',
      'Drive from one shelf to the next one, and do not go back to the start between two orders.'
    ],
    wrap: [
      'Small functions that you can trust make a large robot possible.',
      'A robot must always report what it did.'
    ],
    real: ['Use black tape of 20 mm for the lines. Bright sunlight can disturb the line sensors.']
  });
  function DELIVER(time) {
    return C`

// One full order: to the shelf and back.
void deliver(int shelf) {
${time ? '  unsigned long start = millis();\n' : ''}  toCrossing(shelf);
  toWheels();
  turnToLine(-1);
  toShelf();
  delay(1000);   // A person takes the box.
  goHome();
  Serial.print("DONE ");
${time ? '  Serial.print(shelf);\n  Serial.print(" in ");\n  Serial.print((millis() - start) / 1000);\n  Serial.println(" s");\n' : '  Serial.println(shelf);\n'}}
`;
  }
})();
