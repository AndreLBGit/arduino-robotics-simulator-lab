// Level 3: Motion and display. Level 4: Intermediate code.
import AS from '../../as.js';

(function () {
  const mk = AS.mk,
    lesson = AS.lesson;
  const X = 36; // place for parts at the right side of the Uno

  // ---------------------------------------------------------------- Level 3
  const servo = b => b.at('servo', 'SERVO1', X, 34);
  const servoW = (b, rail) =>
    servo(b)
      .wire('GND1', 'SERVO1.GND', '#6b4a2f', [
        [18, 46.6],
        [X, 46.6]
      ])
      .wire(
        rail ? 'bp24' : '5V',
        'SERVO1.VCC',
        '#d5342b',
        rail
          ? [
              [33, 18.4],
              [33, 36],
              [X + 1, 36]
            ]
          : [
              [17, 45.6],
              [X + 1, 45.6]
            ]
      )
      .wire('9', 'SERVO1.SIG', '#e06a1b', [
        [20, 19.8],
        [32, 19.8],
        [X + 2, 38]
      ]);
  const SV = '#include <Servo.h>\n\nServo arm;\n\nvoid setup() {\n  arm.attach(9);\n}\n\n';
  lesson({
    id: 'L13',
    level: 3,
    title: 'Move a servo',
    make: 'You move a motor arm to exact angles.',
    made: 'an arm that moves from one side to the other',
    minutes: 15,
    learn: ['Libraries', 'Objects', 'while'],
    words: ['servo', 'library', 'gnd'],
    intro: [
      'A servo motor turns its arm to the angle that you write, from 0 to 180 degrees.',
      'The code for this motor is in a library. A library is code that other people wrote for you.'
    ],
    start: () =>
      mk().done(SV + 'void loop() {\n  arm.write(20);\n  delay(1000);\n  arm.write(160);\n  delay(1000);\n}\n'),
    steps: [
      {
        id: 'put',
        title: 'Add the servo motor',
        place: ['servo'],
        text: ['Drag the servo motor to the yellow mark on the right.'],
        see: 'The servo motor stays on the right side.',
        because: 'A servo motor has three wires: power, GND and signal.',
        check: h => !!h.seated('servo')
      },
      {
        id: 'wire',
        title: 'Connect three wires',
        text: [
          'Make the three wires in the list below.',
          'Brown goes to GND, red goes to 5V and orange goes to pin 9.'
        ],
        see: 'Each wire in the list gets a tick.',
        because: 'The red and the brown wire supply the motor. The orange wire tells it the angle.',
        hint: 'Point at the pins of the servo motor to see their names.',
        check: h => {
          const s = h.powered('servo');
          return s ? h.same(s.id + '.SIG', '9') || h.fail('The orange wire does not reach pin 9.') : false;
        }
      },
      {
        id: 'run',
        title: 'Move the arm',
        text: ['Click Run.', 'Then look at the arm of the servo motor.'],
        see: 'The arm goes to 20 degrees. After 1 second it goes to 160 degrees.',
        because: 'arm is the name of your motor. arm.write(20) sends it to 20 degrees.',
        at: [{ ui: 'run' }, { part: 'SERVO1', when: 'running' }],
        run: true,
        runMs: 4000,
        check: h => {
          const s = h.first('servo');
          if (s && s.angle < 25) h.mark('a');
          if (s && s.angle > 155) h.mark('b');
          return h.has('a', 'b');
        },
        sol: () => servoW(mk()).done(SV + 'void loop() { arm.write(20); delay(1000); arm.write(160); delay(1000); }')
      },
      {
        id: 'sweep',
        title: 'Move it slowly',
        text: [
          'Replace the lines in loop() with the lines below. Then click Run.',
          'int angle = 0;\nwhile (angle <= 180) {\n  arm.write(angle);\n  delay(10);\n  angle++;\n}'
        ],
        see: 'The arm moves slowly from 0 to 180 degrees.',
        because: 'while repeats its lines as long as its condition is true. angle++ adds 1 to angle.',
        hint: 'Delete the four old lines in loop() first. Then type the new lines between the { and the } of loop().',
        at: [{ code: 'arm.write(20);', until: 'while|for' }, { ui: 'run' }],
        run: true,
        runMs: 6000,
        check: h => {
          const s = h.first('servo');
          if (!s) return false;
          const q = h.seq('a', Math.floor(s.angle / 15));
          let up = 0,
            best = 0;
          for (let i = 1; i < q.length; i++) {
            up = q[i] === q[i - 1] + 1 ? up + 1 : 0;
            best = Math.max(best, up);
          }
          h.held('x', true);
          const slow = h.data.t0 || (h.data.t0 = h.t);
          if (best < 10) return h.fail('The arm must go from 0 to 180 degrees.');
          if (!h.uses('while') && !h.uses('for')) return h.fail('Use a while loop.');
          return h.t - slow > 900;
        }
      }
    ],
    solution: () =>
      servoW(mk()).done(
        SV +
          'void loop() {\n  int angle = 0;\n  while (angle <= 180) {\n    arm.write(angle);\n    delay(10);\n    angle++;\n  }\n  delay(500);\n}\n'
      ),
    challenge: {
      title: 'Follow a knob',
      text: ['Add a knob on A0. The arm must follow the knob.'],
      see: 'You turn the knob, and the arm turns with it.',
      hint: 'Use map() from 0 to 1023, to 0 to 180.',
      run: true,
      do: [
        [200, 'set', 'POT1', 'pos', 0.05],
        [1200, 'set', 'POT1', 'pos', 0.95]
      ],
      runMs: 3000,
      check: h => {
        const s = h.first('servo'),
          p = h.parts('pot')[0];
        if (!s || !p) return h.fail('You need a servo and a knob.');
        const x = p.props.pos * 180,
          near = Math.abs(s.angle - x) < 8 || Math.abs(180 - s.angle - x) < 8;
        if (h.held('a', near && x < 40) > 200) h.mark('lo');
        if (h.held('b', near && x > 140) > 200) h.mark('hi');
        return h.has('lo', 'hi') || h.fail('Turn the knob to the left and to the right.');
      },
      sol: () =>
        servoW(mk().power(), true)
          .put('pot', 'POT1', 'e4', { pos: 0.5 })
          .toGnd('a4')
          .to5V('a8')
          .wire('A0', 'a6')
          .done(
            SV +
              'void loop() {\n  int value = analogRead(A0);\n  int angle = map(value, 0, 1023, 0, 180);\n  arm.write(angle);\n  delay(20);\n}\n'
          )
    },
    wrap: [
      'A servo motor goes to the angle that you write.',
      'A library gives you new commands. #include adds it to your sketch.'
    ],
    more: [
      'Servo arm; makes an object with the name arm.',
      'An object holds data and functions. Write a point between them, as in arm.write(90).'
    ],
    real: ['A servo pulls a high current when it moves. Use a separate 5 V supply for more than one servo.']
  });

  // Motor, transistor, base resistor, diode and battery. The first version has the motor on the pin.
  const mot = () =>
    mk()
      .gnd()
      .put('npn', 'Q1', 'e10')
      .put('resistor', 'R1', 'c7', { ohms: 1000 })
      .put('diode', 'D1', 'b12')
      .at('motor', 'M1', X, 14)
      .at('battery', 'BAT1', X, 32);
  const motBad = () =>
    mot()
      .wire('5', 'M1.A', '#8a55c4', [
        [25, 20],
        [33, 20],
        [33, 16]
      ])
      .wire('M1.B', 'GND2', '#2b2f33', [
        [37, 17],
        [34.5, 17],
        [34.5, 45],
        [19, 45]
      ]);
  // Column 10 = emitter, 11 = base, 12 = collector. The resistor goes from column 7 to 11. The diode goes from 12 to 16.
  const motOk = code =>
    mot()
      .wire('5', 'a7', '#8a55c4')
      .toGnd('a10')
      .wire('a16', 'BAT1.P', '#d5342b', [
        [16, 19.2],
        [33, 19.2],
        [33, 34],
        [X, 34]
      ])
      .toGnd('a20')
      .wire('b20', 'BAT1.N', '#2b2f33', [
        [20, 18.6],
        [33.8, 18.6],
        [33.8, 35],
        [X + 1, 35]
      ])
      .wire('e16', 'M1.A', '#d5342b', [
        [33, 10],
        [33, 16],
        [X, 16]
      ])
      .wire('d12', 'M1.B', '#3c9a45', [
        [12, 8.5],
        [34, 8.5],
        [34, 17],
        [X + 1, 17]
      ])
      .done(code);
  lesson({
    id: 'L14',
    level: 3,
    title: 'A motor and a transistor',
    make: 'You drive a motor that is too strong for a pin.',
    made: 'a motor with two speeds',
    minutes: 25,
    learn: ['Current limits', 'Transistor as a switch', 'Protection diode', 'Common GND'],
    words: ['current', 'transistor', 'diode', 'pin'],
    intro: [
      'A motor needs much more current than a pin can give.',
      'A transistor helps. It is a switch. A small current from the pin controls the large current of a battery.'
    ],
    start: () =>
      motBad().done('void setup() {\n  pinMode(5, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(5, HIGH);\n}\n'),
    steps: [
      {
        id: 'bad',
        title: 'See the problem',
        text: ['Click Run. The motor is connected directly to pin 5.', 'Then open the Problems tab.'],
        see: 'The Problems tab shows an error for pin 5.',
        because: 'A pin can supply 20 mA safely. The motor takes much more. A real pin breaks.',
        at: [{ ui: 'run' }, { ui: 'tab:prob' }],
        run: true,
        badOk: true,
        check: h => h.sim.problems().some(p => p.code === 'P_PIN_OVER'),
        sol: () => motBad().done('void setup() { pinMode(5, OUTPUT); digitalWrite(5, HIGH); }\nvoid loop() { }')
      },
      {
        id: 'wire',
        title: 'Build the motor circuit',
        text: [
          'Do the actions in the list below, one after the other.',
          'First you remove the two old wires. Then you connect the transistor, the battery and the diode.'
        ],
        see: 'Each action in the list gets a tick.',
        because: 'Pin 5 now controls only the transistor. The motor current comes from the battery.',
        hint: 'Point at the legs of the transistor to see their names. Column 10 is the emitter, 11 the base and 12 the collector.',
        check: h => {
          const nl = h.nl,
            q = h.parts('npn')[0],
            m = h.parts('motor')[0],
            b = h.parts('battery')[0];
          if (!q || !m || !b) return h.fail('You need the transistor, the motor and the battery.');
          const N = (p, x) => nl.netOf(p.id, x),
            c = N(q, 'C'),
            plus = N(b, 'P');
          if (N(q, 'E') !== nl.gnd) return h.fail('The emitter does not reach GND.');
          if (N(b, 'N') !== nl.gnd) return h.fail('The − side of the battery does not reach GND.');
          if (!h.reach('5').has(N(q, 'B')) || h.net('5', nl) === N(q, 'B'))
            return h.fail('Pin 5 must reach the base through the 1 kΩ resistor.');
          const mm = [N(m, 'A'), N(m, 'B')];
          if (!mm.includes(c)) return h.fail('The motor does not reach the collector.');
          if (!mm.includes(plus)) return h.fail('The motor does not reach battery +.');
          return (
            h.parts('diode').some(d => N(d, 'A') === c && N(d, 'K') === plus) ||
            h.fail('The stripe side of the diode does not reach battery +.')
          );
        }
      },
      {
        id: 'run',
        title: 'Start the motor',
        text: ['Click Run.', 'Then look at the motor.'],
        see: 'The motor turns, and there is no error for pin 5.',
        because: 'Pin 5 gives only 4 mA to the transistor. The battery gives the large current.',
        at: [{ ui: 'run' }, { part: 'M1', when: 'running' }],
        run: true,
        check: h => {
          const m = h.first('motor');
          return !!m && Math.abs(m.rpm) > 3000 && Math.abs(h.sim.circuit.pins[5].ma) < 20;
        }
      },
      {
        id: 'speed',
        title: 'Slow and fast',
        text: [
          'Replace the line in loop() with the lines below. Then click Run.',
          'analogWrite(5, 100);\ndelay(2000);\nanalogWrite(5, 255);\ndelay(2000);'
        ],
        see: 'The motor turns slowly for 2 seconds. Then it turns fast for 2 seconds.',
        because: 'analogWrite() switches the transistor on and off very fast. More time on gives more speed.',
        hint: 'First, delete the line with digitalWrite(5, HIGH).',
        at: [{ code: 'digitalWrite(5, HIGH);', until: 'analogWrite' }, { ui: 'run' }],
        run: true,
        runMs: 6000,
        check: h => {
          const m = h.first('motor');
          if (!m) return false;
          const r = Math.abs(m.rpm);
          const stable = h.held('s' + Math.round(r / 900), true);
          if (stable > 500 && r > 500 && r < 6500) h.mark('slow');
          if (r > 7000) h.mark('fast');
          return h.has('slow', 'fast') || h.fail(`The motor turns at ${Math.round(r)} rpm.`);
        },
        sol: () =>
          motOk(
            'void setup() { pinMode(5, OUTPUT); }\nvoid loop() { analogWrite(5, 100); delay(2000); analogWrite(5, 255); delay(2000); }'
          )
      }
    ],
    solution: () => motOk('void setup() {\n  pinMode(5, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(5, HIGH);\n}\n'),
    challenge: {
      title: 'A soft start',
      text: ['Increase the speed from 0 to 255 in about 3 seconds.', 'Then stop the motor for 1 second.'],
      see: 'The motor starts slowly, gets faster and then stops.',
      hint: 'Use a for loop with analogWrite and delay(12).',
      run: true,
      runMs: 9000,
      check: h => {
        if (h.ramp(5, 1)) h.mark('ramp');
        if (h.has('ramp') && h.held('z', h.duty(5, 30) < 0.02) > 700) h.mark('stop');
        return h.has('ramp', 'stop');
      },
      sol: () =>
        motOk(
          'void setup() {\n  pinMode(5, OUTPUT);\n}\n\nvoid loop() {\n  for (int speed = 0; speed <= 255; speed++) {\n    analogWrite(5, speed);\n    delay(12);\n  }\n  analogWrite(5, 0);\n  delay(1000);\n}\n'
        )
    },
    wrap: ['Never connect a motor to a pin. Use a transistor.', 'The battery and the Uno need a common GND.'],
    more: [
      'Current goes into the collector (C) and comes out at the emitter (E). The base (B) controls it.',
      'A motor makes a high voltage when it stops. The diode protects the transistor from it.',
      'Without a common GND, no current flows through the base.'
    ],
    real: ['Look at the datasheet of your transistor. The order of the three legs can be different.']
  });

  const sonar = (b, cm = 60) => b.put('sonar', 'SONAR1', 'j12', { cm });
  const sonarW = b =>
    sonar(b)
      .wire('f12', 'e12', '#d5342b')
      .to5V('a12')
      .wire('12', 'f13', '#e8a200', [
        [15, 19.5],
        [13, 15]
      ])
      .wire('11', 'f14', '#2f7fd6', [
        [16, 19.5],
        [14.4, 15]
      ])
      .wire('f15', 'e15', '#2b2f33')
      .toGnd('a15');
  const setCm = (...v) => v.map((x, i) => [200 + i * 700, 'set', 'SONAR1', 'cm', x]);
  const PING =
    'long readDistance() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  unsigned long time = pulseIn(ECHO, HIGH);\n  return time / 58;\n}\n';
  lesson({
    id: 'L15',
    level: 3,
    title: 'Measure a distance',
    make: 'You measure how far away an object is.',
    made: 'a distance meter',
    minutes: 20,
    learn: ['pulseIn', 'unsigned long', 'return'],
    words: ['sensor', 'row', 'gnd'],
    intro: [
      'The sensor sends a sound that you cannot hear. The sound comes back from an object.',
      'Your sketch measures the time of the sound. From the time it calculates the distance.'
    ],
    start: () =>
      mk()
        .power()
        .done(
          'const int TRIG = 12;\nconst int ECHO = 11;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n\n  unsigned long time = pulseIn(ECHO, HIGH);\n  Serial.println(time);\n  delay(200);\n}\n'
        ),
    steps: [
      {
        id: 'put',
        title: 'Add the distance sensor',
        place: ['sonar'],
        text: ['Drag the distance sensor to the yellow mark.', 'Each of its four pins goes into a different row.'],
        see: 'The sensor stays on the breadboard.',
        because: 'The sensor has two round parts. One part sends the sound. The other part receives it.',
        check: h => !!h.seated('sonar')
      },
      {
        id: 'wire',
        title: 'Connect the sensor',
        text: ['Make the wires in the list below.', 'VCC goes to 5V, TRIG to pin 12, ECHO to pin 11 and GND to GND.'],
        see: 'Each wire in the list gets a tick.',
        because: 'A short signal on TRIG starts a measurement. ECHO is HIGH as long as the sound travels.',
        hint: 'Point at the pins of the sensor to see their names.',
        check: h => {
          const s = h.powered('sonar');
          if (!s) return false;
          if (!h.same(s.id + '.TRIG', '12')) return h.fail('TRIG does not reach pin 12.');
          return h.same(s.id + '.ECHO', '11') || h.fail('ECHO does not reach pin 11.');
        }
      },
      {
        id: 'cm',
        title: 'Print centimeters',
        text: [
          'In line 16, change time to time / 58. Then click Run.',
          'Click the sensor and set its distance. Test with 10 cm, 50 cm and 150 cm.'
        ],
        see: 'The Serial tab shows the same distance as the sensor.',
        because:
          'Sound needs about 58 microseconds for 1 centimeter and back. So time / 58 is the distance in centimeters.',
        hint: 'Serial.println(time / 58);',
        at: [{ code: 'Serial.println(time)', mark: 'time' }, { ui: 'run' }, { part: 'SONAR1', when: 'running' }],
        run: true,
        do: setCm(10, 50, 150),
        runMs: 3000,
        check: h => {
          const v = h.lastNum(),
            c = h.parts('sonar')[0].props.cm,
            ok = Math.abs(v - c) < 1.5 + c * 0.02;
          if (h.held('k' + Math.round(c), ok) > 150) h.mark(c < 20 ? 'near' : c < 100 ? 'mid' : 'far');
          return (
            h.has('near', 'mid', 'far') ||
            h.fail(
              ok
                ? 'Correct. Test a short, a medium and a long distance.'
                : `The sketch prints ${v}, but the distance is ${Math.round(c)} cm.`
            )
          );
        }
      }
    ],
    solution: () =>
      sonarW(mk().power()).done(
        'const int TRIG = 12;\nconst int ECHO = 11;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  long distance = readDistance();\n  Serial.println(distance);\n  delay(100);\n}\n\n// A function can give a value back with return.\n' +
          PING
      ),
    challenge: {
      title: 'A parking alarm',
      text: ['Add a buzzer on pin 7.', 'It makes a sound when an object is nearer than 20 cm.'],
      see: 'At 10 cm you hear the sound. At 100 cm it is quiet.',
      hint: 'Use tone() and noTone(). Write a function that returns the distance.',
      run: true,
      do: setCm(100, 10, 100),
      runMs: 3000,
      check: h => {
        const b = h.first('buzzer'),
          c = h.parts('sonar')[0].props.cm;
        if (!b) return h.fail('There is no buzzer.');
        if (h.held('a', c > 30 && !b.f) > 400) h.mark('quiet');
        if (c < 18 && b.f > 100) h.mark('loud');
        return h.has('quiet', 'loud') || h.fail('Test below 20 cm and above 30 cm.');
      },
      sol: () =>
        sonarW(mk().power())
          .put('buzzer', 'BZ1', 'e22')
          .wire('7', 'a22')
          .toGnd('a25')
          .done(
            'const int TRIG = 12;\nconst int ECHO = 11;\n\nvoid setup() {\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  long distance = readDistance();\n  if (distance > 0 && distance < 20) {\n    tone(7, 880);\n  } else {\n    noTone(7);\n  }\n  delay(60);\n}\n\n' +
              PING
          )
    },
    wrap: [
      'The sensor measures the time of a sound. The sketch calculates the distance.',
      'pulseIn() waits for a signal and measures its length.'
    ],
    more: [
      'unsigned long holds large whole numbers, up to 4294967295.',
      'A function can give a value back with return.'
    ],
    real: ['Soft and round objects send little sound back. The sensor then gives 0 or a very large value.']
  });

  const tmp = b => b.put('tmp36', 'TMP1', 'e6', { temp: 24 }).to5V('a6').wire('A2', 'a7', '#8a55c4').toGnd('a8'),
    lcd = b => tmp(b).at('lcd', 'LCD1', X, 6);
  const lcdW = b =>
    lcd(b)
      .wire('a28', 'LCD1.GND', '#2b2f33', [
        [32.4, 14],
        [33, 6]
      ])
      .toGnd('b28')
      .wire('a30', 'LCD1.VCC', '#d5342b', [
        [33.4, 14],
        [34, 7]
      ])
      .to5V('b30')
      .wire('A4', 'LCD1.SDA', '#3c9a45', [
        [26, 45.5],
        [34, 45.5],
        [34, 14],
        [35, 8]
      ])
      .wire('A5', 'LCD1.SCL', '#e8a200', [
        [27, 44.7],
        [35, 44.7],
        [35, 14],
        [35.6, 9]
      ]);
  const LH =
    '#include <LiquidCrystal_I2C.h>\n\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nvoid setup() {\n  lcd.init();\n  lcd.backlight();\n';
  lesson({
    id: 'L16',
    level: 3,
    title: 'Show text on an LCD',
    make: 'You show the temperature on a small display.',
    made: 'a thermometer with its own display',
    minutes: 20,
    learn: ['I2C', 'Address', 'setCursor'],
    words: ['i2c', 'address'],
    intro: [
      'This display has two lines with 16 characters. It is called an LCD.',
      'It needs only four connections: two for the power and two for the text.'
    ],
    start: () => tmp(mk().power()).done(LH + '  lcd.print("Hello");\n}\n\nvoid loop() {\n\n}\n'),
    steps: [
      {
        id: 'put',
        title: 'Add the display',
        place: ['lcd'],
        text: ['Drag the LCD to the yellow mark on the right.'],
        see: 'The LCD stays on the right side.',
        because: 'A small board on the back of the LCD receives the text. It needs only two signal wires.',
        check: h => !!h.seated('lcd')
      },
      {
        id: 'wire',
        title: 'Connect the display',
        text: ['Make the wires in the list below.', 'SDA goes to A4. SCL goes to A5.'],
        see: 'Each wire in the list gets a tick.',
        because: 'This connection is called I2C. SDA carries the data, and SCL carries the clock.',
        hint: 'Point at the pins of the LCD to see their names.',
        check: h => {
          const s = h.powered('lcd');
          if (!s) return false;
          if (!h.same(s.id + '.SDA', 'A4')) return h.fail('SDA does not reach A4.');
          return h.same(s.id + '.SCL', 'A5') || h.fail('SCL does not reach A5.');
        }
      },
      {
        id: 'hello',
        title: 'Show the first text',
        text: ['Click Run.', 'Then look at the LCD.'],
        see: 'The LCD shows Hello.',
        because: 'lcd.print("Hello") writes the text. 0x27 is the address of this display.',
        at: [{ ui: 'run' }, { part: 'LCD1', when: 'running' }],
        run: true,
        check: h => h.lcdRow(0).trim().length > 0
      },
      {
        id: 'temp',
        title: 'Show the temperature',
        text: [
          'Type these lines in loop(). Then click Run.',
          'float temperature = (analogRead(A2) * 5.0 / 1024 - 0.5) * 100;\nlcd.setCursor(0, 0);\nlcd.print("Temp: ");\nlcd.print(temperature, 1);\ndelay(300);',
          'Click the temperature sensor and change its temperature.'
        ],
        see: 'The first line shows Temp: and a number. The number follows the sensor.',
        because: 'lcd.setCursor(0, 0) goes back to the start of the first line. So the new text replaces the old text.',
        hint: 'The sensor is on A2 already. The new lines go between the { and the } of loop().',
        at: [{ code: 'void loop() {', until: 'setCursor' }, { ui: 'run' }, { part: 'TMP1', when: 'running' }],
        run: true,
        do: [
          [300, 'set', 'TMP1', 'temp', 12],
          [1500, 'set', 'TMP1', 'temp', 33]
        ],
        runMs: 3500,
        check: h => {
          const r = h.lcdRow(0),
            m = /-?\d+(\.\d+)?/.exec(r),
            t = h.parts('tmp36')[0].props.temp,
            ok = m && Math.abs(+m[0] - t) < 1.8 && /[a-z]/i.test(r);
          if (h.held('k' + t, ok) > 100) h.seq('t', t);
          return (
            (h.data.t && Math.max(...h.data.t) - Math.min(...h.data.t) > 5) ||
            h.fail(
              ok
                ? 'Correct. Now change the temperature.'
                : 'The first line must show a name and the correct temperature.'
            )
          );
        }
      }
    ],
    solution: () =>
      lcdW(mk().power()).done(
        LH +
          '}\n\nvoid loop() {\n  float temperature = (analogRead(A2) * 5.0 / 1024 - 0.5) * 100;\n  lcd.setCursor(0, 0);\n  lcd.print("Temp: ");\n  lcd.print(temperature, 1);\n  lcd.print(" C ");\n  delay(300);\n}\n'
      ),
    challenge: {
      title: 'Count the seconds',
      text: ['Show the seconds since the start on the second line.'],
      see: 'The second line counts 1, 2, 3 and more.',
      hint: 'millis() / 1000 gives the seconds. Set the cursor to (0, 1).',
      run: true,
      keeps: ['temp'],
      runMs: 5000,
      check: h => {
        const m = /\d+/.exec(h.lcdRow(1)),
          ok = m && Math.abs(+m[0] - h.t / 1000) < 1.5;
        if (ok) h.seq('s', +m[0]);
        return (h.data.s || []).length >= 3 || h.fail('The second line must show the seconds.');
      },
      sol: () =>
        lcdW(mk().power()).done(
          LH +
            '}\n\nvoid loop() {\n  float temperature = (analogRead(A2) * 5.0 / 1024 - 0.5) * 100;\n  lcd.setCursor(0, 0);\n  lcd.print("Temp: ");\n  lcd.print(temperature, 1);\n  lcd.setCursor(0, 1);\n  lcd.print("Time: ");\n  lcd.print(millis() / 1000);\n  delay(300);\n}\n'
        )
    },
    wrap: [
      'lcd.setCursor() selects the column and the line. Both numbers start at 0.',
      'Old text stays on the LCD. Print spaces after a number, because the next number can be shorter.'
    ],
    more: [
      'I2C is a connection with two wires. Each device has its own address.',
      '0x27 is a hexadecimal number. The characters 0x show this.'
    ],
    real: ['If the LCD stays empty, turn the small blue screw on its back.', 'If nothing works, try the address 0x3F.']
  });

  // ---------------------------------------------------------------- Level 4
  const L17 = code =>
    mk()
      .gnd()
      .led('LED1', '8', 13, 'red')
      .led('LED2', '9', 6, 'green')
      .led('LED3', '10', 20, 'blue')
      .put('button', 'BTN1', 'f27')
      .wire('2', 'a27')
      .toGnd('a29')
      .done(code);
  const T17 = extra =>
    `unsigned long lastRed = 0;\nunsigned long lastGreen = 0;\nbool red = false;\nbool green = false;\n${extra ? 'unsigned long lastBoard = 0;\nbool board = false;\n' : ''}\nvoid setup() {\n  pinMode(8, OUTPUT);\n  pinMode(9, OUTPUT);\n  pinMode(10, OUTPUT);\n${extra ? '  pinMode(13, OUTPUT);\n' : ''}  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  unsigned long now = millis();\n\n  if (now - lastRed >= 500) {\n    lastRed = now;\n    red = !red;\n    digitalWrite(8, red);\n  }\n\n  if (now - lastGreen >= 150) {\n    lastGreen = now;\n    green = !green;\n    digitalWrite(9, green);\n  }\n${extra}\n  digitalWrite(10, !digitalRead(2));\n}\n`;
  const noDelay = h => !h.count('delay') || h.fail('The sketch still uses delay().');
  const per = (h, pin, want) => {
    if (pin !== 13 && !h.ledOn(pin)) return false;
    const p = h.period(pin, 4000);
    return (
      Math.abs(p - want) < want * 0.08 ||
      h.fail(`Pin ${pin} has a period of ${Math.round(p)} ms. The goal is ${want} ms.`)
    );
  };
  const lagTest = h => {
    const b = h.first('button'),
      l = h.ledOn(10);
    if (!b || !l) return false;
    const on = h.lit(l, 0.25);
    if (b.down) {
      if (h.data.t0 == null) h.data.t0 = h.t;
      if (on && h.t - h.data.t0 < 90) h.mark('quick');
    } else h.data.t0 = null;
    return h.has('quick') || h.fail('Press the button. The blue LED must react immediately.');
  };
  lesson({
    id: 'L17',
    level: 4,
    title: 'Many tasks at the same time',
    make: 'Two LEDs blink at different speeds. A button works at the same time.',
    made: 'a board that does three things at the same time',
    minutes: 25,
    learn: ['millis', 'Time without delay', 'bool'],
    words: ['variable', 'button', 'ms'],
    intro: [
      'delay() stops everything. The Uno cannot read a button while it waits.',
      'A clock is better. millis() gives the time since the start, in milliseconds.'
    ],
    start: () =>
      L17(
        'void setup() {\n  pinMode(8, OUTPUT);\n  pinMode(10, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  digitalWrite(8, HIGH);\n  delay(500);\n  digitalWrite(8, LOW);\n  delay(500);\n\n  // The blue LED must follow the button.\n  digitalWrite(10, !digitalRead(2));\n}\n'
      ),
    steps: [
      {
        id: 'slow',
        title: 'See the problem',
        text: [
          'Click Run. Then press the button for a short time.',
          'Look at the blue LED. It must be on while you hold the button.'
        ],
        see: 'The blue LED reacts late, or not at all.',
        because: 'The sketch waits in delay(). It reads the button only 1 time each second.',
        at: [{ ui: 'run' }],
        run: true,
        do: [
          [300, 'press', 'BTN1'],
          [700, 'release', 'BTN1']
        ],
        check: h => {
          const b = h.first('button'),
            l = h.ledOn(10);
          return !!b && !!l && h.held('d', b.down && !h.lit(l, 0.2)) > 150;
        },
        sol: () =>
          L17(
            'void setup() { pinMode(8, OUTPUT); pinMode(10, OUTPUT); pinMode(2, INPUT_PULLUP); }\nvoid loop() { digitalWrite(8, HIGH); delay(500); digitalWrite(8, LOW); delay(500); digitalWrite(10, !digitalRead(2)); }'
          )
      },
      {
        id: 'one',
        title: 'Blink with a clock',
        text: [
          'Type these two lines above setup().',
          'unsigned long last = 0;\nbool on = false;',
          'Replace the first four lines in loop() with the lines below. Then click Run.',
          'if (millis() - last >= 500) {\n  last = millis();\n  on = !on;\n  digitalWrite(8, on);\n}'
        ],
        see: 'The red LED blinks as before. The blue LED follows the button immediately.',
        because: 'The sketch looks at the clock. When 500 ms are gone, it switches the LED and saves the new time.',
        hint: 'The four old lines are two digitalWrite lines and two delay lines. The line for the blue LED stays.',
        at: [{ code: 'void setup()', until: 'unsigned long' }, { code: 'delay(500);', all: true }, { ui: 'run' }],
        run: true,
        runMs: 5000,
        check: h => noDelay(h) && per(h, 8, 1000)
      },
      {
        id: 'two',
        title: 'Add a second clock',
        text: [
          'Make the green LED on pin 9 change each 150 ms. Then click Run.',
          'Copy the lines of the red LED. Use new names, pin 9 and 150.',
          'Set pin 9 to OUTPUT in setup().',
          'Press the button. The blue LED must react immediately.'
        ],
        see: 'Red blinks slowly and green blinks fast. Blue follows the button.',
        because: 'No line of the sketch waits. So loop() runs very often and does all three tasks.',
        hint: 'unsigned long lastGreen = 0;   // above setup()\nbool green = false;\n\n// in setup():\npinMode(9, OUTPUT);\n\n// in loop():\nif (millis() - lastGreen >= 150) {\n  lastGreen = millis();\n  green = !green;\n  digitalWrite(9, green);\n}',
        at: [
          { code: 'void setup()', until: 'bool[^;]*;[\\s\\S]*bool[^;]*;' },
          { code: 'pinMode(10, OUTPUT);', until: 'pinMode\\s*\\(\\s*9' },
          { code: 'void loop() {', until: '150' },
          { ui: 'run' }
        ],
        run: true,
        do: [
          [2500, 'press', 'BTN1'],
          [2900, 'release', 'BTN1']
        ],
        runMs: 5000,
        check: h => {
          const q = lagTest(h),
            w = h.why;
          if (!noDelay(h) || !per(h, 8, 1000) || !per(h, 9, 300)) return false;
          h.why = w;
          return q;
        }
      }
    ],
    solution: () => L17(T17('')),
    challenge: {
      title: 'A third clock',
      text: ['Make the LED on the board, pin 13, change each 70 ms.', 'All other LEDs must keep their times.'],
      see: 'Three LEDs blink at three speeds.',
      hint: 'Copy the lines again. Each LED needs its own two variables.',
      run: true,
      keeps: ['two'],
      runMs: 5000,
      check: h => noDelay(h) && per(h, 8, 1000) && per(h, 9, 300) && per(h, 13, 140),
      sol: () =>
        L17(
          T17(
            '\n  if (now - lastBoard >= 70) {\n    lastBoard = now;\n    board = !board;\n    digitalWrite(13, board);\n  }\n'
          )
        )
    },
    wrap: [
      'delay() stops the sketch. millis() does not.',
      'Save the time of the last action. Compare it with millis().'
    ],
    more: [
      'Always write millis() - last >= time. This also works when millis() starts again at 0 after 50 days.',
      'Use unsigned long for times.'
    ],
    real: []
  });

  const L18 = code =>
    mk().gnd().led('LED1', '8', 13, 'yellow').put('button', 'BTN1', 'f27').wire('2', 'a27').toGnd('a29').done(code);
  const presses = (n, t0 = 300, on = 100, gap = 300) => {
    const a = [];
    for (let i = 0; i < n; i++) a.push([t0 + i * gap, 'press', 'BTN1'], [t0 + i * gap + on, 'release', 'BTN1']);
    return a;
  };
  const NAIVE =
    'const int BUTTON = 2;\nconst int LED = 8;\n\nint count = 0;\nbool on = false;\nint lastState = HIGH;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(BUTTON, INPUT_PULLUP);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  int state = digitalRead(BUTTON);\n  if (state != lastState) {    // The button changed.\n    lastState = state;\n    if (state == LOW) {          // It is down now.\n      count++;\n      on = !on;\n      digitalWrite(LED, on);\n      Serial.println(count);\n    }\n  }\n}\n';
  const DEB =
    'const int BUTTON = 2;\nconst int LED = 8;\n\nint count = 0;\nbool on = false;\nint lastState = HIGH;\nunsigned long lastChange = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(BUTTON, INPUT_PULLUP);\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  int state = digitalRead(BUTTON);\n  if (state != lastState && millis() - lastChange > 30) {\n    lastState = state;\n    lastChange = millis();\n    if (state == LOW) {\n      count++;\n      on = !on;\n      digitalWrite(LED, on);\n      Serial.println(count);\n    }\n  }\n';
  lesson({
    id: 'L18',
    level: 4,
    title: 'Count button presses',
    make: 'Your board counts how many times you press a button.',
    made: 'a counter that is always correct',
    minutes: 20,
    learn: ['State change', 'Bounce', 'Debounce'],
    words: ['button', 'variable'],
    intro: [
      'This looks easy, but a button does something that you do not expect.',
      'First you find the problem. Then you repair the sketch.'
    ],
    start: () => L18(NAIVE),
    steps: [
      {
        id: 'see',
        title: 'Find the problem',
        text: [
          'Click Run. Then press the button three times.',
          'Compare the number in the Serial tab with your presses.'
        ],
        see: 'The number is larger than the number of your presses.',
        because: 'The metal in the button bounces. One press makes some very fast changes. This is called bounce.',
        try: 'Open the Scope tab and select pin 2. Press the button. You see the bounce.',
        at: [{ ui: 'run' }, { ui: 'tab:serial' }],
        run: true,
        do: presses(3),
        runMs: 2500,
        check: h => {
          const b = h.first('button'),
            n = h.lastNum();
          return !!b && b.n > 0 && n > b.n;
        },
        sol: () => L18(NAIVE)
      },
      {
        id: 'fix',
        title: 'Ignore the bounce',
        text: [
          'Type this line above setup().',
          'unsigned long lastChange = 0;',
          'Replace line 16 with the two lines below. Then click Run.',
          'if (state != lastState && millis() - lastChange > 30) {\n  lastChange = millis();',
          'Press the button five times.'
        ],
        see: 'The number is the same as the number of your presses: 5.',
        because: 'After a change the sketch ignores the button for 30 ms. The bounce is shorter than that.',
        hint: 'The old line starts with if (state != lastState). All lines below it stay.',
        at: [
          { code: 'void setup()', until: 'long\\s+lastChange' },
          { code: 'if (state != lastState)', until: 'millis' },
          { ui: 'run' }
        ],
        run: true,
        do: presses(5),
        runMs: 3000,
        check: h => {
          const b = h.first('button'),
            n = h.lastNum();
          if (!b) return false;
          if (b.n && !b.down && n > b.n) h.data.bad = true;
          if (h.data.bad)
            return h.fail(
              `You pressed ${b.n} times, but the sketch counted ${n}. Change the code and click Run again.`
            );
          return (b.n >= 5 && n === b.n && h.held('ok', !b.down) > 100) || h.fail(`Presses: ${b.n} of 5.`);
        }
      }
    ],
    solution: () => L18(DEB + '}\n'),
    challenge: {
      title: 'A long press',
      text: ['Hold the button for more than 1 second to set the count to 0.', 'Then print the count.'],
      see: 'You hold the button, and the Serial tab shows 0.',
      hint: 'When the button is down and millis() - lastChange > 1000, it is a long press.',
      run: true,
      keeps: ['fix'],
      do: [...presses(3), [1500, 'press', 'BTN1'], [2800, 'release', 'BTN1']],
      runMs: 4000,
      check: h => {
        const b = h.first('button');
        if (!b) return false;
        const n = h.lastNum();
        if (n >= 2) h.mark('n');
        return (
          (h.has('n') && h.held('l', b.down) > 1000 && n === 0) ||
          h.fail('Press two times or more. Then hold the button for more than one second.')
        );
      },
      sol: () =>
        L18(
          DEB +
            '\n  if (state == LOW && count != 0 && millis() - lastChange > 1000) {\n    count = 0;\n    Serial.println(count);\n  }\n}\n'
        )
    },
    wrap: [
      'Look for a change of the button. Then one press counts one time.',
      'A button bounces. Ignore all changes for about 30 ms.'
    ],
    more: [
      'To ignore the bounce is called debounce.',
      'You need it for each button that counts or switches something.'
    ],
    real: ['Old buttons bounce longer. Use 50 ms if 30 ms is not enough.']
  });

  const three = code =>
    mk()
      .gnd()
      .put('resistor', 'R1', 'c1')
      .put('led', 'LED1', 'e5', { color: 'red' })
      .toGnd('a6')
      .put('resistor', 'R2', 'c9')
      .put('led', 'LED2', 'e13', { color: 'yellow' })
      .toGnd('a14')
      .put('resistor', 'R3', 'c17')
      .put('led', 'LED3', 'e21', { color: 'green' })
      .toGnd('a22')
      .wire('10', 'a1', '#d5342b')
      .wire('9', 'a9', '#e8a200')
      .wire('8', 'a17', '#3c9a45')
      .put('button', 'BTN1', 'f27')
      .wire('2', 'a27')
      .toGnd('a29')
      .done(code);
  const RYG = { red: 10, yellow: 9, green: 8 };
  const FSM = ry =>
    `enum State { GREEN, YELLOW, RED${ry ? ', RED_YELLOW' : ''} };\n\nState state = GREEN;\nunsigned long since = 0;   // time of the last change\nbool request = false;      // the button was down\n\nvoid setup() {\n  pinMode(10, OUTPUT);\n  pinMode(9, OUTPUT);\n  pinMode(8, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW) request = true;\n  unsigned long t = millis() - since;\n\n  switch (state) {\n    case GREEN:\n      lights(false, false, true);\n      if (request && t > 2000) change(YELLOW);\n      break;\n    case YELLOW:\n      lights(false, true, false);\n      if (t > 1000) change(RED);\n      break;\n    case RED:\n      lights(true, false, false);\n      request = false;\n      if (t > 3000) change(${ry ? 'RED_YELLOW' : 'GREEN'});\n      break;\n${ry ? '    case RED_YELLOW:\n      lights(true, true, false);\n      if (t > 1000) change(GREEN);\n      break;\n' : ''}  }\n}\n\nvoid change(State next) {\n  state = next;\n  since = millis();\n}\n\nvoid lights(bool red, bool yellow, bool green) {\n  digitalWrite(10, red);\n  digitalWrite(9, yellow);\n  digitalWrite(8, green);\n}\n`;
  // A change before the first press is wrong for the full run.
  const staysGreen = (h, lights, button) => {
    if (!button) return h.fail('There is no button.');
    if (!button.n && lights.some(x => x !== 'green')) h.data.early = true;
    return !h.data.early || h.fail('The light must stay green until you press the button. Click Run again.');
  };
  lesson({
    id: 'L19',
    level: 4,
    title: 'State machine',
    make: 'You build a traffic light with a button for people on foot.',
    made: 'a traffic light that reacts to a button',
    minutes: 30,
    learn: ['enum', 'switch', 'States and changes'],
    words: ['state', 'button'],
    intro: [
      'A traffic light is always in one state: green, yellow or red.',
      'A rule changes the state, for example a press on the button. This is called a state machine.'
    ],
    start: () =>
      three(
        'enum State { GREEN, YELLOW, RED };\n\nState state = GREEN;\nunsigned long since = 0;   // time of the last change\n\nvoid setup() {\n  pinMode(10, OUTPUT);       // red\n  pinMode(9, OUTPUT);        // yellow\n  pinMode(8, OUTPUT);        // green\n  pinMode(2, INPUT_PULLUP);  // button\n}\n\nvoid loop() {\n  unsigned long t = millis() - since;\n\n  switch (state) {\n    case GREEN:\n      digitalWrite(8, HIGH);\n      // If the button is down: change to YELLOW.\n      break;\n    case YELLOW:\n      // Yellow light. After 1 second: change to RED.\n      break;\n    case RED:\n      // Red light. After 3 seconds: change to GREEN.\n      break;\n  }\n}\n'
      ),
    steps: [
      {
        id: 'green',
        title: 'Look at the first state',
        text: ['Click Run.', 'Press the button. Then read the lines below the word switch.'],
        see: 'The light stays green. The button does nothing.',
        because: 'The sketch has a place for each state, but it has no rules. So the state never changes.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => h.held('g', AS.lightsOf(h, RYG) === 'green') > 1000,
        sol: () =>
          three(
            'void setup() { pinMode(8, OUTPUT); pinMode(9, OUTPUT); pinMode(10, OUTPUT); pinMode(2, INPUT_PULLUP); }\nvoid loop() { digitalWrite(8, HIGH); }'
          )
      },
      {
        id: 'fsm',
        title: 'Write the rules',
        text: [
          'Write the code at the three marked places. Then click Run and press the button.',
          'GREEN: a press on the button changes the state to YELLOW.',
          'YELLOW: after 1 second, change to RED.',
          'RED: after 3 seconds, change to GREEN.',
          'Do not use delay(). The variable t is the time in this state.'
        ],
        see: 'The light is green until you press the button. Then it goes yellow, red and green.',
        because: 'Each case has two tasks. It sets the lights, and it looks at the rule for the next state.',
        hint: 'case GREEN:\n  digitalWrite(10, LOW);\n  digitalWrite(8, HIGH);\n  if (digitalRead(2) == LOW) {\n    state = YELLOW;\n    since = millis();\n  }\n  break;\ncase YELLOW:\n  digitalWrite(8, LOW);\n  digitalWrite(9, HIGH);\n  if (t > 1000) {\n    state = RED;\n    since = millis();\n  }\n  break;',
        at: [
          { code: '// If the button is down: change to YELLOW.', until: 'state\\s*=\\s*YELLOW|change\\s*\\(YELLOW' },
          { code: '// Yellow light. After 1 second: change to RED.', until: 'state\\s*=\\s*RED|change\\s*\\(RED' },
          {
            code: '// Red light. After 3 seconds: change to GREEN.',
            until: 'state\\s*=\\s*GREEN[\\s\\S]*state\\s*=\\s*GREEN|change\\s*\\(GREEN'
          },
          { ui: 'run' }
        ],
        run: true,
        do: [
          [2600, 'press', 'BTN1'],
          [2800, 'release', 'BTN1']
        ],
        runMs: 9000,
        check: h => {
          if (!noDelay(h)) return false;
          if (!h.uses('switch')) return h.fail('The sketch has no switch.');
          const l = AS.lightsOf(h, RYG),
            q = h.seq('l', l || null),
            b = h.first('button');
          if (!staysGreen(h, q, b)) return false;
          return (
            AS.lightsInOrder(q, ['green', 'yellow', 'red', 'green']) ||
            h.fail(
              b.n ? 'The order must be: green, yellow, red, green. Now: ' + q.slice(-4).join(', ') : 'Press the button.'
            )
          );
        }
      }
    ],
    solution: () => three(FSM(false)),
    challenge: {
      title: 'Red and yellow together',
      text: ['Add a fourth state between red and green.', 'Red and yellow are on together for 1 second.'],
      see: 'The order is: yellow, red, red with yellow, green.',
      hint: 'Add the name RED_YELLOW to the enum. Then add one more case.',
      run: true,
      do: [
        [2600, 'press', 'BTN1'],
        [2800, 'release', 'BTN1']
      ],
      runMs: 10000,
      check: h => {
        if (!noDelay(h) || !h.uses('switch')) return false;
        const q = h.seq('l', AS.lightsOf(h, RYG) || null);
        return staysGreen(h, q, h.first('button')) && AS.lightsInOrder(q, ['yellow', 'red', 'red+yellow', 'green']);
      },
      sol: () => three(FSM(true))
    },
    wrap: [
      'A state machine is always in one state. A rule changes it.',
      'Draw the states on paper first. Draw an arrow for each rule.'
    ],
    more: [
      'enum makes a type from a list of names. switch selects the code for one state.',
      'Robots, washing machines and games all use state machines.'
    ],
    real: []
  });

  const L20 = code => mk().gnd().put('button', 'BTN1', 'f27').wire('2', 'a27').toGnd('a29').done(code);
  lesson({
    id: 'L20',
    level: 4,
    title: 'Interrupts',
    make: 'Your board counts each press, also when the sketch waits.',
    made: 'a counter that misses no press',
    minutes: 20,
    learn: ['attachInterrupt', 'volatile', 'Short functions'],
    words: ['interrupt', 'button', 'function'],
    intro: [
      'A sketch can miss a press while it does something else.',
      'An interrupt helps. It stops the sketch for a moment and calls a function. Then the sketch continues.'
    ],
    start: () =>
      L20(
        'int count = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW) {\n    count++;\n  }\n  Serial.println(count);\n  delay(1000);               // slow work\n}\n'
      ),
    steps: [
      {
        id: 'miss',
        title: 'See the problem',
        text: [
          'Click Run. Then press the button three times, fast.',
          'Wait 2 seconds. Read the number in the Serial tab.'
        ],
        see: 'The number is too small.',
        because: 'The sketch waits in delay(1000). It cannot see a press during this time.',
        at: [{ ui: 'run' }, { ui: 'tab:serial' }],
        run: true,
        do: presses(4, 1200, 80, 200),
        runMs: 5000,
        check: h => {
          const b = h.first('button');
          return !!b && b.n >= 3 && h.held('q', !b.down) > 1050 && h.lastNum() < b.n;
        },
        sol: () =>
          L20(
            'int count = 0;\nvoid setup() { Serial.begin(9600); pinMode(2, INPUT_PULLUP); }\nvoid loop() { if (digitalRead(2) == LOW) count++; Serial.println(count); delay(1000); }'
          )
      },
      {
        id: 'isr',
        title: 'Catch each press',
        text: [
          'Replace line 1 with these two lines.',
          'volatile int count = 0;\nvolatile unsigned long last = 0;',
          'Type this line at the end of setup().',
          'attachInterrupt(digitalPinToInterrupt(2), onPress, FALLING);',
          'In loop(), delete the three lines of the if. Then type this function at the end of the sketch.',
          'void onPress() {\n  if (millis() - last > 150) {\n    last = millis();\n    count++;\n  }\n}',
          'Click Run. Press the button three times, fast. Then wait 1 second.'
        ],
        see: 'The number is the same as the number of your presses.',
        because: 'A press calls onPress() immediately. The Uno does not wait for loop().',
        hint: 'FALLING means a change from HIGH to LOW. The 150 ms remove the bounce of the button.',
        at: [
          { code: 'int count = 0;', until: 'volatile' },
          { code: 'pinMode(2, INPUT_PULLUP);', until: 'attachInterrupt' },
          { code: 'if (digitalRead(2) == LOW) {' },
          { ui: 'run' }
        ],
        run: true,
        do: presses(4, 1200, 80, 250),
        runMs: 5000,
        check: h => {
          const m = h.meta;
          if (!m.isrs.length) return h.fail('The sketch has no attachInterrupt().');
          if (!h.uses('volatile')) return h.fail('The variable count is not volatile.');
          const b = h.first('button');
          return (
            (b.n >= 3 && h.held('q', !b.down) > 1050 && h.lastNum() === b.n) ||
            h.fail(`Presses: ${b.n}. Count: ${h.lastNum() || 0}. Press three times or more, then wait one second.`)
          );
        }
      }
    ],
    solution: () =>
      L20(
        'volatile int count = 0;\nvolatile unsigned long last = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(2, INPUT_PULLUP);\n  attachInterrupt(digitalPinToInterrupt(2), onPress, FALLING);\n}\n\nvoid loop() {\n  Serial.println(count);\n  delay(1000);\n}\n\nvoid onPress() {\n  if (millis() - last > 150) {   // Ignore the bounce.\n    last = millis();\n    count++;\n  }\n}\n'
      ),
    challenge: {
      title: 'Measure the pulses',
      text: [
        'Connect pin 5 to pin 3 with a wire. Use analogWrite(5, 128).',
        'Count the pulses on pin 3 with an interrupt. Print the count each second.'
      ],
      see: 'The Serial tab shows a number near 976 each second.',
      hint: 'Each second: noInterrupts(); copy the count, set it to 0, then interrupts();',
      run: true,
      runMs: 5000,
      check: h => {
        const n = h.nums().slice(-2);
        return (
          (h.same('5', '3') && n.length === 2 && n.every(x => x > 955 && x < 995)) ||
          h.fail('The sketch must print two values near 976.')
        );
      },
      sol: () =>
        mk()
          .wire('5', '3', '#8a55c4', [
            [23, 20.6],
            [25, 20.6]
          ])
          .done(
            'volatile unsigned int pulses = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(3, INPUT);\n  attachInterrupt(digitalPinToInterrupt(3), onPulse, RISING);\n  analogWrite(5, 128);\n}\n\nvoid loop() {\n  noInterrupts();\n  pulses = 0;\n  interrupts();\n  delay(1000);\n  noInterrupts();\n  unsigned int result = pulses;\n  interrupts();\n  Serial.println(result);\n}\n\nvoid onPulse() {\n  pulses++;\n}\n'
          )
    },
    wrap: [
      'An interrupt calls a function immediately.',
      'Keep this function very short. Do not use delay() or Serial in it.'
    ],
    more: [
      'The Uno has interrupts on pin 2 and pin 3.',
      'Write volatile before each variable that the function changes.',
      'Use interrupts for short, fast signals. For a normal button, millis() is enough.'
    ],
    real: [
      'An int needs two steps to read on the Uno. noInterrupts() makes sure that the value does not change between them.'
    ]
  });

  // 74HC595 with 8 LEDs: Q1 to Q7 at row e, Q0 at row f.
  const sr = () => {
    const b = mk()
      .power()
      .wire('bp1', 'tp1', '#d5342b', [
        [-0.8, 16],
        [-0.8, 0]
      ])
      .wire('bn1', 'tn1', '#2b2f33', [
        [-0.2, 17],
        [-0.2, 1]
      ])
      .put('74hc595', 'IC1', 'f3')
      .wire('j3', 'tp2', '#d5342b')
      .wire('j6', 'tn4', '#2b2f33')
      .wire('j9', 'tp7', '#d5342b')
      .toGnd('a10');
    for (let i = 0; i < 8; i++) {
      const c = 14 + i * 2;
      b.put('led', 'LED' + (i + 1), 'i' + c, { color: 'red' })
        .put('resistor', 'R' + (i + 1), 'f' + (c + 1), {}, 90)
        .toGnd('a' + (c + 1));
    }
    b.wire('j4', 'j14', AS.WIRE_COLORS[1]);
    for (let i = 1; i < 8; i++)
      b.wire('b' + (2 + i), 'g' + (14 + i * 2), AS.WIRE_COLORS[(i + 1) % 6], [
        [2 + i + 6, 13 - i * 0.45],
        [13 + i * 2, 8.6]
      ]);
    return b;
  };
  const srW = code =>
    sr()
      .wire('11', 'g5', '#e8a200', [
        [16, 19.6],
        [11.6, 15],
        [11, 6]
      ])
      .wire('13', 'g8', '#2f7fd6', [
        [14, 19.8],
        [11.8, 16],
        [11.4, 6.6]
      ])
      .wire('12', 'g7', '#3c9a45', [
        [15, 19.4],
        [12.2, 15],
        [12, 5.6]
      ])
      .done(code);
  const SH =
    'const int DATA = 11;    // SER\nconst int LATCH = 12;   // RCLK\nconst int CLOCK = 13;   // SRCLK\n\nvoid setup() {\n  pinMode(DATA, OUTPUT);\n  pinMode(LATCH, OUTPUT);\n  pinMode(CLOCK, OUTPUT);\n}\n\nvoid show(byte pattern) {\n  digitalWrite(LATCH, LOW);\n  shiftOut(DATA, CLOCK, MSBFIRST, pattern);\n  digitalWrite(LATCH, HIGH);\n}\n\n';
  const OUTS = Array.from({ length: 8 }, (_, i) => 'Q' + i);
  const icOut = h => {
    const c = h.parts('74hc595')[0],
      P = c && h.sim.part(c.id);
    return P ? OUTS.reduce((n, q, i) => n + (P.net[q].v > 2.5 ? 1 << i : 0), 0) : 0;
  };
  const eightLeds = h => {
    const c = h.parts('74hc595')[0];
    return !!c && OUTS.every(q => h.ledOn(`${c.id}.${q}`));
  };
  lesson({
    id: 'L21',
    level: 4,
    title: 'Eight LEDs with three pins',
    make: 'You control eight LEDs with only three pins.',
    made: 'eight LEDs that need only three pins',
    minutes: 25,
    learn: ['Shift register', 'Bits and bytes', '<< and |'],
    words: ['pin', 'output'],
    intro: [
      'Eight LEDs need eight pins. The chip 74HC595 needs only three pins and has eight outputs.',
      'The Uno sends it eight values, one after the other. Each value is 1 (on) or 0 (off).'
    ],
    start: () =>
      sr().done(SH + 'void loop() {\n  show(B10101010);\n  delay(300);\n  show(B01010101);\n  delay(300);\n}\n'),
    steps: [
      {
        id: 'wire',
        title: 'Connect three wires',
        text: ['Make the three wires in the list below.', 'The chip, the LEDs and the power are ready.'],
        see: 'Each wire in the list gets a tick.',
        because: 'Pin 11 sends the values. Pin 13 is the clock. Pin 12 shows all eight values at the same time.',
        hint: 'Point at the pins of the chip to see their names. The columns are: 5 SER, 7 RCLK, 8 SRCLK.',
        check: h => {
          const c = h.parts('74hc595')[0];
          if (!c) return h.fail('There is no 74HC595.');
          for (const [p, u] of [
            ['SER', '11'],
            ['RCLK', '12'],
            ['SRCLK', '13']
          ])
            if (!h.same(c.id + '.' + p, u)) return h.fail(`${p} does not reach pin ${u}.`);
          return true;
        }
      },
      {
        id: 'run',
        title: 'See a pattern',
        text: ['Click Run.', 'Then look at the eight LEDs.'],
        see: 'The LEDs change between two patterns.',
        because: 'B10101010 is a byte. It has 8 bits, one for each LED. 1 is on and 0 is off.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => {
          h.mark('p' + icOut(h));
          return h.has('p170', 'p85') && eightLeds(h);
        },
        sol: () => srW(SH + 'void loop() { show(B10101010); delay(300); show(B01010101); delay(300); }')
      },
      {
        id: 'count',
        title: 'Count with lights',
        text: [
          'Replace the lines in loop() with the lines below. Then click Run.',
          'for (int i = 0; i <= 255; i++) {\n  show(i);\n  delay(60);\n}'
        ],
        see: 'The LED at one end blinks very fast. The next LED is half as fast.',
        because: 'The LEDs show the number i in bits. The Uno counts in this way.',
        hint: 'Delete the four old lines in loop() first. Then type the new lines between the { and the } of loop().',
        at: [{ code: 'show(B10101010);', until: 'for\\s*\\(' }, { ui: 'run' }],
        run: true,
        runMs: 3000,
        check: h => {
          const s = h.seq('n', icOut(h));
          let k = 0;
          for (let i = 1; i < s.length; i++) k = s[i] === s[i - 1] + 1 ? k + 1 : 0;
          if (k < 14) return h.fail('The LEDs must count up in steps of 1.');
          return eightLeds(h);
        }
      }
    ],
    solution: () =>
      srW(SH + 'void loop() {\n  for (int i = 0; i <= 255; i++) {\n    show(i);\n    delay(60);\n  }\n}\n'),
    challenge: {
      title: 'A running light',
      text: ['One light runs from right to left and back again.', 'Use the operator <<.'],
      see: 'Only one LED is on at a time.',
      hint: 'Use show(1 << i) with i from 0 to 7, then from 6 to 1.',
      run: true,
      runMs: 5000,
      check: h => {
        const s = h.seq('n', icOut(h)).join(',');
        return s.includes('1,2,4,8,16,32,64,128,64,32,16,8,4,2,1') && eightLeds(h);
      },
      sol: () =>
        srW(
          SH +
            'void loop() {\n  for (int i = 0; i < 7; i++) {\n    show(1 << i);\n    delay(80);\n  }\n  for (int i = 7; i > 0; i--) {\n    show(1 << i);\n    delay(80);\n  }\n}\n'
        )
    },
    wrap: ['A shift register gives you eight outputs from three pins.', 'A byte has 8 bits. Each bit is 1 or 0.'],
    more: [
      '1 << 3 moves the 1 three places to the left. The result is B00001000.',
      'The operator | joins the bits of two numbers.',
      'You can connect a second 74HC595 to the first one. Then you get 16 outputs from the same three pins.'
    ],
    real: ['Connect OE to GND and MR to 5V. If you forget this, the LEDs stay dark or change at random.']
  });

  // 7-segment display on the 74HC595. Q0 = a ... Q6 = g, Q7 = dp.
  const dg = () => {
    const b = mk()
      .power()
      .wire('bp1', 'tp1', '#d5342b', [
        [-0.8, 16],
        [-0.8, 0]
      ])
      .wire('bn1', 'tn1', '#2b2f33', [
        [-0.2, 17],
        [-0.2, 1]
      ])
      .put('74hc595', 'IC1', 'f2')
      .wire('j2', 'tp2', '#d5342b')
      .wire('j5', 'tn4', '#2b2f33')
      .wire('j8', 'tp7', '#d5342b')
      .toGnd('a9')
      .put('seg7', 'DISP1', 'g23')
      .toGnd('a25');
    const seg = { a: 'j26', b: 'j27', c: 'a26', d: 'a24', e: 'a23', f: 'j24', g: 'j23' };
    'abcdefg'.split('').forEach((s, i) => {
      const c = 13 + i;
      b.put('resistor', 'R' + (i + 1), 'f' + c, {}, 90);
      if (i === 0)
        b.wire('g3', 'j' + c, AS.WIRE_COLORS[1], [
          [4, 2.4],
          [12, 2.4]
        ]);
      else
        b.wire('b' + (1 + i), 'a' + c, AS.WIRE_COLORS[(i + 1) % 6], [
          [3 + i, 14.6 + i * 0.12],
          [11 + i, 14.6 + i * 0.12]
        ]);
      b.wire((i === 0 ? 'a' : 'h') + c, seg[s], AS.WIRE_COLORS[(i + 1) % 6]);
    });
    return b
      .wire('11', 'g4', '#e8a200', [
        [16, 19.6],
        [10.6, 15],
        [10, 6]
      ])
      .wire('13', 'g7', '#2f7fd6', [
        [14, 19.8],
        [10.8, 16],
        [10.4, 6.6]
      ])
      .wire('12', 'g6', '#3c9a45', [
        [15, 19.4],
        [11.2, 15],
        [11, 5.6]
      ]);
  };
  const DIG = [0x3f, 0x06, 0x5b, 0x4f, 0x66, 0x6d, 0x7d, 0x07, 0x7f, 0x6f];
  const DH =
    '// One bit for each segment. Bit 0 is a, bit 6 is g.\nconst byte DIGITS[10] = {\n  B00111111, B00000110, B01011011, B01001111, B01100110,\n  B01101101, B01111101, B00000111, B01111111, B01101111\n};\n\n' +
    SH;
  const digit = h => {
    const s = h.first('seg7');
    if (!s) return null;
    let b = 0;
    'abcdefg'.split('').forEach((k, i) => {
      if (s[k].b > 0.2) b |= 1 << i;
    });
    const d = DIG.indexOf(b);
    return h.stable('digit', d < 0 ? null : d);
  };
  lesson({
    id: 'L22',
    level: 4,
    title: 'Show numbers',
    make: 'Your board shows the digits 0 to 9 on a display.',
    made: 'a display that counts from 0 to 9',
    minutes: 20,
    learn: ['Tables of patterns', '% operator'],
    words: ['array', 'led'],
    intro: ['This display has 7 LEDs in the form of the digit 8.', 'You turn some of them on, and you see a digit.'],
    start: () =>
      dg().done(
        'const byte ONE = B00000110;   // segments b and c\n\n' + SH + 'void loop() {\n  show(ONE);\n  delay(500);\n}\n'
      ),
    steps: [
      {
        id: 'one',
        title: 'Show the digit 1',
        text: ['Click Run. The circuit is ready.', 'Then look at the display.'],
        see: 'The display shows 1.',
        because: 'Each bit is one LED of the display. B00000110 turns on the two LEDs on the right side.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => digit(h) === 1,
        sol: () => dg().done(SH + 'void loop() { show(B00000110); delay(500); }')
      },
      {
        id: 'all',
        title: 'Count from 0 to 9',
        text: [
          'Type this list above setup().',
          'const byte DIGITS[10] = {\n  B00111111, B00000110, B01011011, B01001111, B01100110,\n  B01101101, B01111101, B00000111, B01111111, B01101111\n};',
          'Replace the lines in loop() with the lines below. Then click Run.',
          'for (int i = 0; i < 10; i++) {\n  show(DIGITS[i]);\n  delay(300);\n}'
        ],
        see: 'The display counts from 0 to 9. Then it starts again.',
        because: 'The list has one pattern for each digit. DIGITS[7] is the pattern for 7.',
        hint: 'You can also copy the list from this card. Select it, copy it and paste it into the sketch.',
        at: [
          { code: 'void setup()', until: 'DIGITS\\s*\\[' },
          { code: 'show(ONE);', until: 'show\\s*\\(DIGITS' },
          { ui: 'run' }
        ],
        run: true,
        runMs: 7000,
        check: h => {
          const s = h.seq('d', digit(h)).join('');
          return s.includes('0123456789') || h.fail('Digits so far: ' + s.slice(-10));
        }
      }
    ],
    solution: () =>
      dg().done(
        DH + 'void loop() {\n  for (int i = 0; i < 10; i++) {\n    show(DIGITS[i]);\n    delay(300);\n  }\n}\n'
      ),
    challenge: {
      title: 'A counter with a button',
      text: [
        'Add a button on pin 2. The display starts at 0.',
        'Each press adds 1. After 9 comes 0.',
        'Ignore the bounce of the button, as in lesson 18.'
      ],
      see: 'The display shows the number of your presses.',
      hint: 'number = (number + 1) % 10;',
      run: true,
      do: presses(11, 400, 100, 300),
      runMs: 5000,
      check: h => {
        const b = h.first('button'),
          d = digit(h);
        if (!b) return h.fail('There is no button.');
        if (h.held('w' + b.n, !b.down) > 150 && d !== null) {
          if (d !== b.n % 10) h.data.bad = `After ${b.n} presses the display showed ${d}. Click Run again.`;
          h.mark('n' + b.n);
        }
        if (h.data.bad) return h.fail(h.data.bad);
        return (
          (h.has('n0') && b.n >= 10 && h.has('n' + b.n)) ||
          h.fail(b.n < 10 ? `Presses: ${b.n} of 10.` : 'Release the button and wait.')
        );
      },
      sol: () =>
        dg()
          .put('button', 'BTN1', 'f28')
          .wire('2', 'a28', '#e06a1b')
          .wire('g30', 'tn25')
          .done(
            DH.replace(
              'void setup() {',
              'int number = 0;\nint lastState = HIGH;\nunsigned long lastChange = 0;\n\nvoid setup() {\n  pinMode(2, INPUT_PULLUP);'
            ) +
              'void loop() {\n  int state = digitalRead(2);\n  if (state != lastState && millis() - lastChange > 30) {\n    lastState = state;\n    lastChange = millis();\n    if (state == LOW) {\n      number = (number + 1) % 10;\n    }\n  }\n  show(DIGITS[number]);\n}\n'
          )
    },
    wrap: [
      'An array can hold a pattern for each digit.',
      'A list is shorter than ten if lines. It is also easier to change.'
    ],
    more: ['x % 10 gives the last digit of x. For 47 it gives 7.', 'The seven LEDs have the names a to g.'],
    real: ['A display with a common anode needs the opposite bits: show(~DIGITS[i]);']
  });

  const BL =
    'class Blinker {\n  public:\n    Blinker(int p, unsigned long t) {\n      pin = p;\n      interval = t;\n    }\n\n    void begin() {\n      pinMode(pin, OUTPUT);\n    }\n\n    void update() {\n      if (millis() - last >= interval) {\n        last = millis();\n        on = !on;\n        digitalWrite(pin, on);\n      }\n    }\n';
  const BLp =
    '\n  private:\n    int pin;\n    unsigned long interval;\n    unsigned long last = 0;\n    bool on = false;\n};\n\n';
  lesson({
    id: 'L23',
    level: 4,
    title: 'Write your own class',
    make: 'Three LEDs blink at three speeds, and your sketch stays short.',
    made: 'three objects from one class',
    minutes: 30,
    learn: ['class', 'Constructor', 'Array of objects'],
    words: ['variable', 'function'],
    intro: [
      'In lesson 17 each LED needed its own variables. With ten LEDs this is hard to read.',
      'A class is a plan with variables and functions. You make many objects from one plan.'
    ],
    start: () =>
      three(
        BL + BLp + 'Blinker red(10, 200);\n\nvoid setup() {\n  red.begin();\n}\n\nvoid loop() {\n  red.update();\n}\n'
      ),
    steps: [
      {
        id: 'one',
        title: 'Use a class',
        text: ['Click Run.', 'Then look at the red LED. Read the class Blinker in the sketch.'],
        see: 'The red LED changes each 200 ms.',
        because: 'Blinker red(10, 200) makes an object with the name red. It has its own pin and its own time.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => per(h, 10, 400),
        sol: () =>
          three(BL + BLp + 'Blinker red(10, 200);\nvoid setup() { red.begin(); }\nvoid loop() { red.update(); }')
      },
      {
        id: 'three',
        title: 'Add two objects',
        text: [
          'Type these two lines below the line of red.',
          'Blinker yellow(9, 350);\nBlinker green(8, 500);',
          'Call begin() in setup() and update() in loop() for each object. Then click Run.'
        ],
        see: 'The three LEDs blink at three speeds.',
        because: 'You wrote no new code to blink. Each object does its own work with the same functions.',
        hint: '// in setup():\nyellow.begin();\ngreen.begin();\n\n// in loop():\nyellow.update();\ngreen.update();',
        at: [
          { code: 'Blinker red(10, 200);', until: 'Blinker\\s*(green)?\\(\\s*8' },
          { code: 'red.begin();', until: 'green\\.begin|\\]\\.begin' },
          { code: 'red.update();', until: 'green\\.update|\\]\\.update' },
          { ui: 'run' }
        ],
        run: true,
        runMs: 6000,
        check: h => {
          if (!h.declares('class').length) return h.fail('The sketch has no class.');
          return noDelay(h) && per(h, 10, 400) && per(h, 9, 700) && per(h, 8, 1000);
        }
      }
    ],
    solution: () =>
      three(
        BL +
          BLp +
          '// An array of objects. A loop can use all of them.\nBlinker leds[] = { Blinker(10, 200), Blinker(9, 350), Blinker(8, 500) };\n\nvoid setup() {\n  for (int i = 0; i < 3; i++) {\n    leds[i].begin();\n  }\n}\n\nvoid loop() {\n  for (int i = 0; i < 3; i++) {\n    leds[i].update();\n  }\n}\n'
      ),
    challenge: {
      title: 'A class for a button',
      text: [
        'Write a class Button for pin 2. Its function wasPressed() is true one time for each press.',
        'A press stops all LEDs and turns them off. The next press starts them again.'
      ],
      see: 'One press: all LEDs go off. The next press: they blink again.',
      hint: 'Move the debounce code of lesson 18 into the class.',
      run: true,
      keeps: ['three'],
      do: [
        [1500, 'press', 'BTN1'],
        [1650, 'release', 'BTN1'],
        [3200, 'press', 'BTN1'],
        [3350, 'release', 'BTN1']
      ],
      runMs: 6000,
      check: h => {
        if (h.declares('class').length < 2) return h.fail('The sketch needs two classes.');
        const b = h.first('button'),
          l = AS.lightsOf(h, RYG);
        if (l) h.data.lt = h.t;
        if (b.n % 2 === 1 && !b.down && h.held('off', l === '') > 700) h.mark('off');
        if (h.has('off') && b.n % 2 === 0 && l) h.mark('on');
        return h.has('off', 'on') || h.fail('Press the button. All LEDs must stay off. Then press again.');
      },
      sol: () =>
        three(
          BL +
            '\n    void stop() {\n      on = false;\n      digitalWrite(pin, LOW);\n    }\n' +
            BLp +
            'class Button {\n  public:\n    Button(int p) {\n      pin = p;\n    }\n\n    void begin() {\n      pinMode(pin, INPUT_PULLUP);\n    }\n\n    bool wasPressed() {\n      int state = digitalRead(pin);\n      if (state != lastState && millis() - lastChange > 30) {\n        lastState = state;\n        lastChange = millis();\n        return state == LOW;\n      }\n      return false;\n    }\n\n  private:\n    int pin;\n    int lastState = HIGH;\n    unsigned long lastChange = 0;\n};\n\nBlinker leds[] = { Blinker(10, 200), Blinker(9, 350), Blinker(8, 500) };\nButton button(2);\nbool active = true;\n\nvoid setup() {\n  button.begin();\n  for (int i = 0; i < 3; i++) {\n    leds[i].begin();\n  }\n}\n\nvoid loop() {\n  if (button.wasPressed()) {\n    active = !active;\n  }\n  for (int i = 0; i < 3; i++) {\n    if (active) {\n      leds[i].update();\n    } else {\n      leds[i].stop();\n    }\n  }\n}\n'
        )
    },
    wrap: ['A class is a plan. You make objects from it.', 'Classes keep a large sketch easy to read.'],
    more: [
      'The constructor has the name of the class. It sets the start values of an object.',
      'Only the class can use its private variables.',
      'All Arduino libraries use classes.'
    ],
    real: []
  });
})();
