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
    minutes: 15,
    learn: ['Libraries', 'Objects', 'while'],
    intro: [
      'A servo motor turns its arm to an exact angle.',
      'A library is code that other people wrote. #include adds a library to your sketch.',
      'Servo arm; makes an object with the name arm. The object has functions: arm.write(90);'
    ],
    start: () =>
      mk().done(SV + 'void loop() {\n  arm.write(20);\n  delay(1000);\n  arm.write(160);\n  delay(1000);\n}\n'),
    steps: [
      {
        id: 'put',
        place: ['servo'],
        text: ['Drag the servo motor to the free area on the right.'],
        check: h => !!h.seated('servo')
      },
      {
        id: 'wire',
        text: [
          'Connect the brown wire of the servo to GND.',
          'Connect the red wire to 5V and the orange wire to pin 9.'
        ],
        check: h => {
          const s = h.powered('servo');
          return s ? h.same(s.id + '.SIG', '9') || h.fail('The orange wire does not reach pin 9.') : false;
        }
      },
      {
        id: 'run',
        text: ['Click Run. The arm turns to 20 degrees and then to 160 degrees.'],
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
        text: [
          'Now move the arm slowly from 0 to 180 degrees.',
          'Use a while loop. while repeats its code as long as its condition is true.'
        ],
        hint: 'int angle = 0;\nwhile (angle <= 180) {\n  arm.write(angle);\n  delay(10);\n  angle++;\n}',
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
      text: ['Add a knob on A0. The arm must follow the knob.'],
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
    wrap: ['An object groups data and functions. You use a point between them: arm.write(90);'],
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
    minutes: 25,
    learn: ['Current limits', 'Transistor as a switch', 'Protection diode', 'Common GND'],
    intro: [
      'A pin of the Uno supplies 20 mA safely. A motor needs much more.',
      'A transistor is a switch that a small current controls. The motor current comes from a battery.',
      'Current goes into the collector (C) and comes out at the emitter (E). The base (B) controls it.',
      'A motor makes a high voltage when it stops. A diode across the motor protects the transistor.'
    ],
    start: () =>
      motBad().done('void setup() {\n  pinMode(5, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(5, HIGH);\n}\n'),
    steps: [
      {
        id: 'bad',
        text: [
          'The motor is connected directly to pin 5. Click Run.',
          'Open the Problems tab. A real pin would break now.'
        ],
        run: true,
        badOk: true,
        check: h => h.sim.problems().some(p => p.code === 'P_PIN_OVER'),
        sol: () => motBad().done('void setup() { pinMode(5, OUTPUT); digitalWrite(5, HIGH); }\nvoid loop() { }')
      },
      {
        id: 'wire',
        text: [
          'Delete the two motor wires. Then make these connections:',
          'Pin 5 to the free leg of the 1 kΩ resistor. The resistor is on the base already.',
          'Emitter to GND. Battery − to GND.',
          'Collector to one motor wire. The other motor wire to battery +.',
          'The diode is at the collector. Connect its stripe side to battery +.'
        ],
        hint: 'Point at the legs of the transistor to see their names. The columns are: 10 emitter, 11 base, 12 collector, 16 diode stripe.',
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
        text: ['Click Run. The motor turns, and pin 5 supplies only 4 mA.'],
        run: true,
        check: h => {
          const m = h.first('motor');
          return !!m && Math.abs(m.rpm) > 3000 && Math.abs(h.sim.circuit.pins[5].ma) < 20;
        }
      },
      {
        id: 'speed',
        text: [
          'Use analogWrite(5, 100) for a slow speed. Wait 2 seconds.',
          'Then use analogWrite(5, 255) for full speed. Wait 2 seconds.'
        ],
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
      text: [
        'Start the motor softly: increase the speed from 0 to 255 in about 3 seconds.',
        'Then stop the motor for one second.'
      ],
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
    wrap: [
      'Never connect a motor to a pin.',
      'The battery and the Uno need a common GND. Without it, no current flows through the base.'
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
    minutes: 20,
    learn: ['pulseIn', 'unsigned long', 'return'],
    intro: [
      'The HC-SR04 sends a sound that you cannot hear. The sound comes back from an object.',
      'A short pulse on TRIG starts the measurement. Then ECHO is HIGH as long as the sound travels.',
      'Sound needs about 58 microseconds for one centimeter and back.',
      'unsigned long holds large whole numbers up to 4294967295.'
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
        place: ['sonar'],
        text: ['Drag the distance sensor to the breadboard.', 'Each of its four pins needs its own row.'],
        check: h => !!h.seated('sonar')
      },
      {
        id: 'wire',
        text: ['Connect VCC to 5V and GND to GND.', 'Connect TRIG to pin 12 and ECHO to pin 11.'],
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
        text: [
          'Click Run. The sketch prints a time in microseconds.',
          'Divide the time by 58 and print the distance in centimeters.',
          'Test with 10 cm, 50 cm and 150 cm.'
        ],
        hint: 'Serial.println(time / 58);',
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
      text: [
        'Make a parking alarm. Add a buzzer on pin 7.',
        'It makes a sound when an object is nearer than 20 cm. It is quiet above 20 cm.'
      ],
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
      'pulseIn() waits for a pulse and measures its length.',
      'return gives a value back to the line that called the function.'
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
    minutes: 20,
    learn: ['I2C', 'Address', 'setCursor'],
    intro: [
      'The LCD shows two lines with 16 characters.',
      'I2C is a connection with two wires: SDA for data and SCL for the clock. On the Uno, SDA is A4 and SCL is A5.',
      'Each I2C device has an address. The address of this LCD is 0x27. 0x means a hexadecimal number.'
    ],
    start: () => tmp(mk().power()).done(LH + '  lcd.print("Hello");\n}\n\nvoid loop() {\n\n}\n'),
    steps: [
      {
        id: 'put',
        place: ['lcd'],
        text: ['Drag the LCD to the free area on the right.'],
        check: h => !!h.seated('lcd')
      },
      {
        id: 'wire',
        text: ['Connect GND and VCC of the LCD to GND and 5V.', 'Connect SDA to A4 and SCL to A5.'],
        check: h => {
          const s = h.powered('lcd');
          if (!s) return false;
          if (!h.same(s.id + '.SDA', 'A4')) return h.fail('SDA does not reach A4.');
          return h.same(s.id + '.SCL', 'A5') || h.fail('SCL does not reach A5.');
        }
      },
      { id: 'hello', text: ['Click Run. The LCD shows Hello.'], run: true, check: h => h.lcdRow(0).trim().length > 0 },
      {
        id: 'temp',
        text: [
          'A temperature sensor is on A2 already. Show its value on the first line, for example: Temp: 24.5',
          'Use lcd.setCursor(0, 0) before you print. The first number is the column. The second number is the line.'
        ],
        hint: 'float temperature = (analogRead(A2) * 5.0 / 1024 - 0.5) * 100;\nlcd.setCursor(0, 0);\nlcd.print("Temp: ");\nlcd.print(temperature, 1);\ndelay(300);',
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
      text: ['Show the seconds since the start on the second line.'],
      hint: 'millis() / 1000 gives the seconds. Set the cursor to (0, 1).',
      run: true,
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
    wrap: ['Old text stays on the LCD. Print spaces after a number, because the next number can be shorter.'],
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
    minutes: 25,
    learn: ['millis', 'Time without delay', 'bool'],
    intro: [
      'delay() stops everything. The Uno cannot read a button during a delay.',
      'millis() gives the time since the start. Compare it with the time of the last action.',
      'If enough time is gone, do the action and save the new time. loop() never waits.'
    ],
    start: () =>
      L17(
        'void setup() {\n  pinMode(8, OUTPUT);\n  pinMode(10, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  digitalWrite(8, HIGH);\n  delay(500);\n  digitalWrite(8, LOW);\n  delay(500);\n\n  // The blue LED must follow the button.\n  digitalWrite(10, !digitalRead(2));\n}\n'
      ),
    steps: [
      {
        id: 'slow',
        text: [
          'Click Run. Press the button for a short time. The blue LED reacts late or not at all.',
          'The cause is delay().'
        ],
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
        text: ['Remove both delay() lines. Use millis() for the red LED on pin 8.', 'It changes each 500 ms.'],
        hint: 'unsigned long last = 0;   // above setup()\nbool on = false;\n\n// in loop():\nif (millis() - last >= 500) {\n  last = millis();\n  on = !on;\n  digitalWrite(8, on);\n}',
        run: true,
        runMs: 5000,
        check: h => noDelay(h) && per(h, 8, 1000)
      },
      {
        id: 'two',
        text: [
          'Add a second timer for the green LED on pin 9. It changes each 150 ms.',
          'Press the button. The blue LED now reacts immediately.'
        ],
        hint: 'Each LED needs its own variable for the time and its own variable for the state.',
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
      text: [
        'Add a third timer for the LED on the board, pin 13. It changes each 70 ms.',
        'All other LEDs must keep their times.'
      ],
      run: true,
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
    minutes: 20,
    learn: ['State change', 'Bounce', 'Debounce'],
    intro: [
      'To count presses, look for the change from HIGH to LOW. Save the last state and compare.',
      'The metal in a button bounces. One press makes a few fast changes. This is called bounce.',
      'To debounce a button, ignore all changes for about 30 ms after a change.'
    ],
    start: () => L18(NAIVE),
    steps: [
      {
        id: 'see',
        text: [
          'Click Run. Press the button a few times.',
          'The count is too high. Open the Scope tab and select pin 2 to see the bounce.'
        ],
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
        text: [
          'Save the time of each change with millis().',
          'Accept a new change only when the last change is more than 30 ms ago.',
          'Press the button five times. The count must be exactly 5.'
        ],
        hint: 'unsigned long lastChange = 0;   // above setup()\n\nif (state != lastState && millis() - lastChange > 30) {\n  lastChange = millis();',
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
      text: [
        'A long press sets the count to 0.',
        'When the button is down for more than one second, set count to 0 and print it.'
      ],
      hint: 'When the button is down and millis() - lastChange > 1000, it is a long press.',
      run: true,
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
    wrap: ['Look for a change, not only for a level. Then one press does one action.'],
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
  lesson({
    id: 'L19',
    level: 4,
    title: 'State machine',
    minutes: 30,
    learn: ['enum', 'switch', 'States and changes'],
    intro: [
      'Many machines are always in one state: green, yellow or red. A rule changes the state.',
      'enum makes a type from a list of names. switch selects the code for one state.',
      'With millis() and states, the sketch can wait and also read a button.'
    ],
    start: () =>
      three(
        'enum State { GREEN, YELLOW, RED };\n\nState state = GREEN;\nunsigned long since = 0;   // time of the last change\n\nvoid setup() {\n  pinMode(10, OUTPUT);       // red\n  pinMode(9, OUTPUT);        // yellow\n  pinMode(8, OUTPUT);        // green\n  pinMode(2, INPUT_PULLUP);  // button\n}\n\nvoid loop() {\n  unsigned long t = millis() - since;\n\n  switch (state) {\n    case GREEN:\n      digitalWrite(8, HIGH);\n      // If the button is down: change to YELLOW.\n      break;\n    case YELLOW:\n      // Yellow light. After 1 second: change to RED.\n      break;\n    case RED:\n      // Red light. After 3 seconds: change to GREEN.\n      break;\n  }\n}\n'
      ),
    steps: [
      {
        id: 'green',
        text: [
          'Click Run. The light stays green. The state never changes.',
          'Read the switch. Each case is one state.'
        ],
        run: true,
        check: h => h.held('g', AS.lightsOf(h, RYG) === 'green') > 1000,
        sol: () =>
          three(
            'void setup() { pinMode(8, OUTPUT); pinMode(9, OUTPUT); pinMode(10, OUTPUT); pinMode(2, INPUT_PULLUP); }\nvoid loop() { digitalWrite(8, HIGH); }'
          )
      },
      {
        id: 'fsm',
        text: [
          'Write the code for the three states. Do not use delay().',
          'A press changes green to yellow. After 1 second it is red. After 3 seconds it is green again.',
          'Click Run. Wait, then press the button.'
        ],
        hint: 'To change the state, use two lines:\nstate = YELLOW;\nsince = millis();\nTurn the old light off and the new light on.',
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
          if (!b.n && q.some(x => x !== 'green'))
            return h.fail('The light must stay green until you press the button.');
          return (
            q.join().includes('green,yellow,red,green') ||
            h.fail(
              b.n ? 'The order must be: green, yellow, red, green. Now: ' + q.slice(-4).join(', ') : 'Press the button.'
            )
          );
        }
      }
    ],
    solution: () => three(FSM(false)),
    challenge: {
      text: ['Add a fourth state between red and green. Red and yellow are on together for 1 second.'],
      hint: 'Add the name RED_YELLOW to the enum. Then add one more case.',
      run: true,
      do: [
        [2600, 'press', 'BTN1'],
        [2800, 'release', 'BTN1']
      ],
      runMs: 10000,
      check: h => {
        if (!noDelay(h) || !h.uses('switch')) return false;
        return h
          .seq('l', AS.lightsOf(h, RYG) || null)
          .join()
          .includes('yellow,red,red+yellow,green');
      },
      sol: () => three(FSM(true))
    },
    wrap: [
      'Draw your states on paper first. Draw an arrow for each change and write its rule.',
      'Robots, washing machines and games all use state machines.'
    ],
    real: []
  });

  const L20 = code => mk().gnd().put('button', 'BTN1', 'f27').wire('2', 'a27').toGnd('a29').done(code);
  lesson({
    id: 'L20',
    level: 4,
    title: 'Interrupts',
    minutes: 20,
    learn: ['attachInterrupt', 'volatile', 'Short functions'],
    intro: [
      'An interrupt stops the sketch for a moment and calls a function. Then the sketch continues.',
      'The Uno has interrupts on pin 2 and pin 3. FALLING means a change from HIGH to LOW.',
      'Keep an interrupt function very short. Do not use delay() or Serial in it.',
      'Write volatile before each variable that the function changes.'
    ],
    start: () =>
      L20(
        'int count = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW) {\n    count++;\n  }\n  Serial.println(count);\n  delay(1000);               // slow work\n}\n'
      ),
    steps: [
      {
        id: 'miss',
        text: [
          'Click Run. Press the button three times, fast.',
          'The sketch does not see all presses, because it waits in delay().'
        ],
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
        text: [
          'Write a function onPress() that adds 1 to count.',
          'In setup(), connect it: attachInterrupt(digitalPinToInterrupt(2), onPress, FALLING);',
          'Make count volatile. Remove the old if.',
          'The button bounces. Ignore a press that comes less than 150 ms after the last one.'
        ],
        hint: 'volatile int count = 0;\nvolatile unsigned long last = 0;\n\nvoid onPress() {\n  if (millis() - last > 150) {\n    last = millis();\n    count++;\n  }\n}',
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
      text: [
        'Measure the frequency of PWM. Connect pin 5 to pin 3 with a wire. Use analogWrite(5, 128).',
        'Count the pulses on pin 3 with an interrupt. Print the count each second. It is near 976.'
      ],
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
    wrap: ['Use interrupts for short, fast signals. For a normal button, millis() is enough.'],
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
  const icOut = h => {
    const s = h.first('74hc595');
    return s ? s.out : 0;
  };
  lesson({
    id: 'L21',
    level: 4,
    title: 'Eight LEDs with three pins',
    minutes: 25,
    learn: ['Shift register', 'Bits and bytes', '<< and |'],
    intro: [
      'A byte has 8 bits. Each bit is 0 or 1. B00000101 is the number 5.',
      'The 74HC595 receives 8 bits, one after the other, on one data pin. It then sets 8 outputs.',
      '1 << 3 moves the 1 three places to the left. The result is B00001000.',
      'The operator | joins the bits of two numbers.'
    ],
    start: () =>
      sr().done(SH + 'void loop() {\n  show(B10101010);\n  delay(300);\n  show(B01010101);\n  delay(300);\n}\n'),
    steps: [
      {
        id: 'wire',
        text: [
          'The chip, the LEDs and the power are ready. Add three wires.',
          'Connect pin 11 to SER, pin 12 to RCLK and pin 13 to SRCLK.'
        ],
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
        text: ['Click Run. The LEDs change between two patterns.'],
        run: true,
        check: h => {
          h.mark('p' + icOut(h));
          return h.has('p170', 'p85');
        },
        sol: () => srW(SH + 'void loop() { show(B10101010); delay(300); show(B01010101); delay(300); }')
      },
      {
        id: 'count',
        text: [
          'Use a for loop from 0 to 255. Show each number on the LEDs. Wait 60 ms.',
          'You see how the Uno counts with bits.'
        ],
        run: true,
        runMs: 3000,
        check: h => {
          const s = h.seq('n', icOut(h));
          let k = 0;
          for (let i = 1; i < s.length; i++) k = s[i] === s[i - 1] + 1 ? k + 1 : 0;
          return k >= 14 || h.fail('The LEDs must count up in steps of 1.');
        }
      }
    ],
    solution: () =>
      srW(SH + 'void loop() {\n  for (int i = 0; i <= 255; i++) {\n    show(i);\n    delay(60);\n  }\n}\n'),
    challenge: {
      text: ['One light runs from right to left and back again.', 'Use the operator <<.'],
      hint: 'Use show(1 << i) with i from 0 to 7, then from 6 to 1.',
      run: true,
      runMs: 5000,
      check: h => {
        const s = h.seq('n', icOut(h)).join(',');
        return s.includes('1,2,4,8,16,32,64,128,64,32,16,8,4,2,1');
      },
      sol: () =>
        srW(
          SH +
            'void loop() {\n  for (int i = 0; i < 7; i++) {\n    show(1 << i);\n    delay(80);\n  }\n  for (int i = 7; i > 0; i--) {\n    show(1 << i);\n    delay(80);\n  }\n}\n'
        )
    },
    wrap: ['You can connect a second 74HC595 to the first one. You then get 16 outputs from the same three pins.'],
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
    minutes: 20,
    learn: ['Tables of patterns', '% operator'],
    intro: [
      'A 7-segment display has 7 LEDs with the names a to g. They make the digits 0 to 9.',
      'Store the pattern of each digit in an array. The index is the digit.',
      'x % 10 gives the last digit of x. For 47 it gives 7.'
    ],
    start: () =>
      dg().done(
        'const byte ONE = B00000110;   // segments b and c\n\n' + SH + 'void loop() {\n  show(ONE);\n  delay(500);\n}\n'
      ),
    steps: [
      {
        id: 'one',
        text: ['The circuit is ready. Click Run. The display shows 1.'],
        run: true,
        check: h => digit(h) === 1,
        sol: () => dg().done(SH + 'void loop() { show(B00000110); delay(500); }')
      },
      {
        id: 'all',
        text: [
          'Make an array with 10 patterns, one for each digit from 0 to 9.',
          'Count from 0 to 9. Wait 300 ms after each digit.'
        ],
        hint: 'const byte DIGITS[10] = {\n  B00111111, B00000110, B01011011, B01001111, B01100110,\n  B01101101, B01111101, B00000111, B01111111, B01101111\n};',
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
      text: [
        'Add a button on pin 2. The display starts at 0.',
        'Each press adds 1. After 9 comes 0. Debounce the button.'
      ],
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
    wrap: ['A table is shorter than ten if statements. It is also easier to change.'],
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
    minutes: 30,
    learn: ['class', 'Constructor', 'Array of objects'],
    intro: [
      'In lesson 17 each LED needed its own variables. With ten LEDs this is hard to read.',
      'A class puts variables and functions together. You make many objects from one class.',
      'The constructor has the name of the class. It sets the start values of an object.',
      'Only the class can use its private variables.'
    ],
    start: () =>
      three(
        BL + BLp + 'Blinker red(10, 200);\n\nvoid setup() {\n  red.begin();\n}\n\nvoid loop() {\n  red.update();\n}\n'
      ),
    steps: [
      {
        id: 'one',
        text: ['Read the class Blinker. Then click Run. The red LED changes each 200 ms.'],
        run: true,
        check: h => per(h, 10, 400),
        sol: () =>
          three(BL + BLp + 'Blinker red(10, 200);\nvoid setup() { red.begin(); }\nvoid loop() { red.update(); }')
      },
      {
        id: 'three',
        text: [
          'Make two more objects. Yellow is on pin 9 and changes each 350 ms.',
          'Green is on pin 8 and changes each 500 ms.',
          'Call begin() and update() for each object.'
        ],
        hint: 'Blinker yellow(9, 350);\nBlinker green(8, 500);',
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
      text: [
        'Write a class Button for pin 2. Its function wasPressed() is true one time for each press.',
        'A press stops all LEDs and turns them off. The next press starts them again.'
      ],
      hint: 'Move the debounce code of lesson 18 into the class.',
      run: true,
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
    wrap: ['Now you can write code that stays clear when a project grows.', 'All Arduino libraries use classes.'],
    real: []
  });
})();
