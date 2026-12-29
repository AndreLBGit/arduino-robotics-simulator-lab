// Level 5: Robots. Also the list of examples.
import AS from '../../as.js';

AS.examples = [];
(function () {
  const mk = AS.mk,
    lesson = AS.lesson,
    X = 36,
    BX = 43;
  const PINS = [
    ['ENA', '5'],
    ['IN1', '7'],
    ['IN2', '8'],
    ['IN3', '9'],
    ['IN4', '10'],
    ['ENB', '6'],
    ['TRIG', '12'],
    ['ECHO', '11']
  ];
  const LINE = [
    ['LEFT', 'A0'],
    ['MID', 'A1'],
    ['RIGHT', 'A2']
  ];
  const car = (map, code, line, enc) => {
    const b = mk();
    b.at('robot', 'BOT1', BX, 8, { map });
    // Each wire has its own lane, so the wires do not cover each other.
    const names = AS.parts.get('robot').pins.map(q => q.name);
    let lane = 0;
    const go = (pin, bot, color) => {
      const u = AS.geom.pinPos({ kind: 'uno', x: 2, y: 22, rot: 0 }, pin),
        bx = BX + names.indexOf(bot),
        up = u.y < 30,
        k = lane++ * 0.55;
      b.wire(
        pin,
        'BOT1.' + bot,
        color,
        up
          ? [
              [u.x, 21.4 - k],
              [34.6 - k, 21.4 - k],
              [34.6 - k, 6.4 - k],
              [bx, 6.4 - k]
            ]
          : [
              [u.x, 43.6 + k],
              [32.6 + k, 43.6 + k],
              [32.6 + k, 5.6 - k],
              [bx, 5.6 - k]
            ]
      );
    };
    PINS.slice()
      .reverse()
      .forEach(([bot, pin], i) => go(pin, bot, AS.WIRE_COLORS[i % 6]));
    if (line) LINE.forEach(([bot, pin], i) => go(pin, bot, AS.WIRE_COLORS[(i + 2) % 6]));
    if (enc) {
      go('2', 'ENCL', AS.WIRE_COLORS[4]);
      go('3', 'ENCR', AS.WIRE_COLORS[5]);
    }
    go('5V', '5V', '#d5342b');
    go('GND1', 'GND', '#2b2f33');
    return b.done(code);
  };
  const DRIVE = `const int ENA = 5;    // left motor speed\nconst int IN1 = 7;    // left motor forward\nconst int IN2 = 8;    // left motor back\nconst int IN3 = 9;    // right motor forward\nconst int IN4 = 10;   // right motor back\nconst int ENB = 6;    // right motor speed\n`;
  const DRIVEF = `\n// Speed: -255 (back) to 255 (forward)\nvoid drive(int left, int right) {\n  digitalWrite(IN1, left > 0);\n  digitalWrite(IN2, left < 0);\n  digitalWrite(IN3, right > 0);\n  digitalWrite(IN4, right < 0);\n  analogWrite(ENA, abs(left));\n  analogWrite(ENB, abs(right));\n}\n`;
  const MODES =
    '  pinMode(ENA, OUTPUT);\n  pinMode(IN1, OUTPUT);\n  pinMode(IN2, OUTPUT);\n  pinMode(IN3, OUTPUT);\n  pinMode(IN4, OUTPUT);\n  pinMode(ENB, OUTPUT);\n';
  const bot = h => h.first('robot');
  // A robot that uses only one motor drives in a circle and avoids nothing.
  const twoMotors = (h, s) => {
    if (s.vl > 0.05) h.mark('left motor');
    if (s.vr > 0.05) h.mark('right motor');
    return h.has('left motor', 'right motor') || h.fail('The two motors must turn forward.');
  };
  const deg = s => (Math.abs(s.turned) * 180) / Math.PI;

  lesson({
    id: 'L24',
    level: 5,
    title: 'Drive a robot',
    make: 'You drive a robot car forward and turn it.',
    made: 'a robot that drives and turns',
    minutes: 25,
    learn: ['Motor driver', 'Direction and speed', 'Test and adjust'],
    words: ['robot', 'function', 'pwm'],
    intro: [
      'The robot has two motors, one on each side.',
      'With the same speed on both sides, it drives straight. With different speeds, it turns.'
    ],
    start: () =>
      car(
        'empty',
        DRIVE +
          '\nvoid setup() {\n' +
          MODES +
          '\n  drive(180, 180);     // forward\n  delay(1000);\n  drive(0, 0);         // stop\n}\n\nvoid loop() {\n\n}\n' +
          DRIVEF
      ),
    steps: [
      {
        id: 'go',
        title: 'The first drive',
        text: ['Click Run.', 'Then look at the robot in the area.'],
        see: 'The robot drives forward and stops.',
        because: 'drive(180, 180) gives both motors the same speed. drive(0, 0) stops them.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => {
          const s = bot(h);
          return !!s && s.path > 0.12 && Math.abs(s.v) < 0.01;
        }
      },
      {
        id: 'turn',
        title: 'Turn right',
        text: [
          'In line 17, change 1000 to 2000.',
          'Type these two lines below line 17. Then click Run.',
          'drive(150, -150);\ndelay(500);',
          'The turn must be about 90 degrees. Change 500 and click Run again until it is correct.'
        ],
        see: 'The robot drives, turns right by about 90 degrees and stops.',
        because: 'The left wheel goes forward and the right wheel goes back. So the robot turns in its place.',
        hint: 'The robot turned too much? Use a smaller number. Too little? Use a larger number.',
        at: [
          { code: 'delay(1000);', mark: '1000' },
          { code: 'delay(2000);', until: 'drive\\s*\\(\\s*\\d+\\s*,\\s*-' },
          { ui: 'run' }
        ],
        run: true,
        runMs: 7000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          const still = h.held('v', Math.abs(s.vl) + Math.abs(s.vr) < 0.01 && h.t > 1500) > 400,
            d = deg(s);
          if (!still) return h.fail(`Path: ${s.path.toFixed(2)} m. Turn: ${Math.round(d)} degrees.`);
          return (
            (s.path > 0.35 && d > 75 && d < 105) ||
            h.fail(`The robot turned ${Math.round(d)} degrees. The goal is 75 to 105.`)
          );
        }
      }
    ],
    solution: () =>
      car(
        'empty',
        DRIVE +
          '\nvoid setup() {\n' +
          MODES +
          '\n  drive(180, 180);     // forward\n  delay(2000);\n  drive(0, 0);\n  delay(300);\n  drive(150, -150);    // turn right\n  delay(@T);\n  drive(0, 0);         // stop\n}\n\nvoid loop() {\n\n}\n'.replace(
            '@T',
            '360'
          ) +
          DRIVEF
      ),
    challenge: {
      title: 'Drive a square',
      text: [
        'Drive four sides and four turns. Then stop.',
        'The robot must stop less than 30 cm from its start point.'
      ],
      see: 'The path of the robot is a square.',
      hint: 'Use a for loop from 0 to 3. Use 1200 ms or more for each side.',
      run: true,
      runMs: 20000,
      check: h => {
        const s = bot(h);
        if (!s) return false;
        const st = AS.world.MAPS[s.map].start,
          d = Math.hypot(s.x - st.x, s.y - st.y),
          still = h.held('v', Math.abs(s.vl) + Math.abs(s.vr) < 0.01) > 900;
        return (
          (still && s.path > 1.1 && deg(s) > 270 && d < 0.3 && !s.bumps) ||
          h.fail(
            `Path: ${s.path.toFixed(2)} m. Turn: ${Math.round(deg(s))} degrees. Distance to start: ${Math.round(d * 100)} cm.`
          )
        );
      },
      sol: () =>
        car(
          'empty',
          DRIVE +
            '\nvoid setup() {\n' +
            MODES +
            '\n  for (int side = 0; side < 4; side++) {\n    drive(180, 180);\n    delay(1400);\n    drive(0, 0);\n    delay(300);\n    drive(150, -150);\n    delay(360);\n    drive(0, 0);\n    delay(300);\n  }\n}\n\nvoid loop() {\n\n}\n' +
            DRIVEF
        )
    },
    wrap: [
      'The same speed on both sides: the robot drives straight. Different speeds: it turns.',
      'Test, measure and correct. You do this with each robot.'
    ],
    more: [
      'IN1 and IN2 set the direction of the left motor. ENA sets its speed with PWM.',
      'IN3, IN4 and ENB do the same for the right motor.',
      'Below a PWM value of about 75 the motors do not turn. They need a minimum voltage.',
      'The two motors are never equal. A robot without sensors drifts to one side.'
    ],
    real: [
      'Test the robot on a box first, with the wheels in the air.',
      'If a wheel turns the wrong way, exchange its two motor wires.'
    ]
  });

  const PING =
    'long readDistance() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n  unsigned long time = pulseIn(ECHO, HIGH, 30000);\n  if (time == 0) return 400;   // no echo: free way\n  return time / 58;\n}\n';
  const AV = turn =>
    DRIVE +
    'const int TRIG = 12;\nconst int ECHO = 11;\n\nenum State { FORWARD, BACK, TURN };\nState state = FORWARD;\nunsigned long since = 0;\n' +
    (turn ? 'int side = 1;          // 1 = right, -1 = left\n' : '') +
    '\nvoid setup() {\n' +
    MODES +
    '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  long distance = readDistance();\n  unsigned long t = millis() - since;\n\n  switch (state) {\n    case FORWARD:\n      drive(170, 175);\n      if (distance < 25) change(BACK);\n      break;\n    case BACK:\n      drive(-150, -150);\n      if (t > 250) change(TURN);\n      break;\n    case TURN:\n' +
    (turn
      ? '      drive(150 * side, -150 * side);\n      if (t > 250 && distance > 45) {\n        side = -side;   // Next time: the other side.\n        change(FORWARD);\n      }\n'
      : '      drive(150, -150);\n      if (t > 300 && distance > 45) change(FORWARD);\n') +
    '      break;\n  }\n  delay(20);\n}\n\nvoid change(State next) {\n  state = next;\n  since = millis();\n}\n\n' +
    PING +
    DRIVEF;
  lesson({
    id: 'L25',
    level: 5,
    title: 'Avoid obstacles',
    make: 'Your robot sees a wall and turns away from it.',
    made: 'a robot that finds its way',
    minutes: 35,
    learn: ['Sensor and motors together', 'Robot states'],
    words: ['robot', 'sensor'],
    intro: [
      'A robot does three things again and again. It measures, it decides and it moves.',
      'The distance sensor at the front measures how far away the next object is.'
    ],
    start: () =>
      car(
        'obstacles',
        DRIVE +
          'const int TRIG = 12;\nconst int ECHO = 11;\n\nvoid setup() {\n  Serial.begin(9600);\n' +
          MODES +
          '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n}\n\nvoid loop() {\n  long distance = readDistance();\n  Serial.println(distance);\n\n  drive(170, 170);\n  // If the distance is too small: go back and turn.\n\n  delay(20);\n}\n\n' +
          PING +
          DRIVEF
      ),
    steps: [
      {
        id: 'hit',
        title: 'See the problem',
        text: ['Click Run.', 'Then look at the robot in the area.'],
        see: 'The robot drives against the wall.',
        because: 'The sketch measures the distance, but it does not use the number.',
        at: [{ ui: 'run' }],
        run: true,
        runMs: 9000,
        check: h => {
          const s = bot(h);
          return !!s && s.bumps > 0;
        },
        sol: () =>
          car(
            'obstacles',
            DRIVE +
              'void setup() { ' +
              MODES.replace(/\n/g, ' ') +
              ' }\nvoid loop() { drive(170, 170); delay(20); }\n' +
              DRIVEF
          )
      },
      {
        id: 'avoid',
        title: 'Turn before the wall',
        text: [
          'Write these rules at the marked place in loop(). Then click Run.',
          'The distance is less than 25 cm: drive back for 250 ms. Then turn right.',
          'Turn until the distance is more than 45 cm.',
          'The goal is a path of 3 meters with no contact.'
        ],
        see: 'The robot goes back before a wall, turns and drives on.',
        because: 'The robot now uses its sensor to decide. It measures, decides and moves many times each second.',
        hint: 'if (distance < 25) {\n  drive(-150, -150);\n  delay(250);\n  drive(150, -150);\n  delay(300);\n  while (readDistance() < 45) {\n    delay(20);\n  }\n}',
        at: [{ code: '// If the distance is too small: go back and turn.', until: 'distance\\s*<' }, { ui: 'run' }],
        run: true,
        runMs: 60000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.bumps) return h.fail('The robot touched something. Click Run to start again.');
          if (!twoMotors(h, s)) return false;
          return s.path >= 3 || h.fail(`Path: ${s.path.toFixed(1)} of 3 m.`);
        }
      }
    ],
    solution: () => car('obstacles', AV(false)),
    challenge: {
      title: 'Left and right',
      text: ['Drive 8 meters with no contact.', 'Change the direction of the turn each time: first right, then left.'],
      see: 'The robot drives through the full area.',
      hint: 'Keep a variable side that is 1 or -1. Multiply the motor speeds by it.',
      run: true,
      runMs: 120000,
      check: h => {
        const s = bot(h);
        if (!s) return false;
        if (s.bumps) return h.fail('The robot touched something. Click Run to start again.');
        const w = s.vl - s.vr;
        if (w > 0.25) h.mark('r');
        if (w < -0.25) h.mark('l');
        if (s.path >= 8) return h.has('r', 'l') || h.fail('The robot must turn right and left.');
        return h.fail(`Path: ${s.path.toFixed(1)} of 8 m.`);
      },
      sol: () => car('obstacles', AV(true))
    },
    wrap: [
      'A robot repeats one cycle: measure, decide, move.',
      'A sensor does not see everything. A thin chair leg or a soft curtain gives no echo.'
    ],
    more: [
      'You can also write this with the states of lesson 19: FORWARD, BACK and TURN.',
      'With states the robot can also do other tasks while it turns.'
    ],
    real: ['Mount the sensor straight. If it looks down, it measures the floor.']
  });

  const LF = p =>
    DRIVE +
    'const int LEFT = A0;\nconst int MID = A1;\nconst int RIGHT = A2;\n' +
    (p ? 'const int TRIG = 12;\nconst int ECHO = 11;\n' : '') +
    '\nint lastSide = 0;   // line was: -1 left, 1 right\n\nvoid setup() {\n' +
    MODES +
    (p ? '  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n' : '') +
    '}\n\nvoid loop() {\n' +
    (p
      ? '  long distance = readDistance();\n  if (distance < 15) {   // The line is not free.\n    drive(0, 0);\n    return;\n  }\n\n'
      : '') +
    '  bool left = digitalRead(LEFT);     // HIGH = black\n  bool mid = digitalRead(MID);\n  bool right = digitalRead(RIGHT);\n\n  if (left && !right) lastSide = -1;\n  if (right && !left) lastSide = 1;\n\n  if (mid && !left && !right) {\n    drive(150, 155);                 // on the line\n  } else if (lastSide < 0) {\n    drive(90, 165);                  // turn left\n  } else {\n    drive(165, 90);                  // turn right\n  }\n}\n' +
    (p ? '\n' + PING : '') +
    DRIVEF;
  lesson({
    id: 'L26',
    level: 5,
    title: 'Follow a line',
    make: 'Your robot follows a black line on the floor.',
    made: 'a robot that follows a line',
    minutes: 35,
    learn: ['Three sensors', 'Feedback control'],
    words: ['robot', 'sensor', 'high-low'],
    intro: [
      'Three sensors look at the floor. A sensor gives HIGH when it sees the black line.',
      'The robot uses the three sensors to stay on the line.'
    ],
    start: () =>
      car(
        'line',
        DRIVE +
          'const int LEFT = A0;\nconst int MID = A1;\nconst int RIGHT = A2;\n\nvoid setup() {\n' +
          MODES +
          '}\n\nvoid loop() {\n  bool left = digitalRead(LEFT);     // HIGH = black\n  bool mid = digitalRead(MID);\n  bool right = digitalRead(RIGHT);\n\n  drive(150, 150);\n  // left is true: turn left. right is true: turn right.\n}\n' +
          DRIVEF,
        true
      ),
    steps: [
      {
        id: 'lost',
        title: 'See the problem',
        text: ['Click Run.', 'Then look at the robot in the area.'],
        see: 'The robot drives straight. It leaves the line at the curve.',
        because: 'The sketch reads the three sensors, but it does not use them.',
        at: [{ ui: 'run' }],
        run: true,
        runMs: 9000,
        check: h => {
          const s = bot(h);
          return !!s && s.off > 300;
        },
        sol: () =>
          car(
            'line',
            DRIVE + 'void setup() { ' + MODES.replace(/\n/g, ' ') + ' }\nvoid loop() { drive(150, 150); }\n' + DRIVEF,
            true
          )
      },
      {
        id: 'follow',
        title: 'Stay on the line',
        text: [
          'Replace drive(150, 150) with code that uses the sensors. Then click Run.',
          'Only the middle sensor sees the line: drive straight.',
          'The left sensor sees the line: turn left. The right sensor sees the line: turn right.',
          'No sensor sees the line: turn to the side where the line was last.',
          'The goal is one full lap in 60 seconds.'
        ],
        see: 'The robot drives one full lap on the line.',
        because: 'The robot measures its error and corrects it many times each second. This is called feedback.',
        hint: 'int lastSide = 0;   // above setup()\n\n// in loop():\nif (left) lastSide = -1;\nif (right) lastSide = 1;\n\nif (mid && !left && !right) {\n  drive(150, 150);\n} else if (lastSide < 0) {\n  drive(90, 165);\n} else {\n  drive(165, 90);\n}',
        at: [{ code: 'drive(150, 150);', until: 'if\\s*\\(' }, { ui: 'run' }],
        run: true,
        runMs: 60000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.off > 2000) return h.fail('The robot was off the line too long. Click Run to start again.');
          if (h.t > 60000) return h.fail('The lap took more than 60 seconds.');
          return (
            s.lap >= 1 ||
            h.fail(
              `Lap: ${Math.round((Math.abs(s.prog) / (2 * Math.PI)) * 100)} %. Off the line: ${(s.off / 1000).toFixed(1)} s.`
            )
          );
        }
      }
    ],
    solution: () => car('line', LF(false), true),
    challenge: {
      title: 'Stop before the box',
      text: [
        'Click the robot and select the area "Line track with a box".',
        'The robot must stop on the line before it touches the box.'
      ],
      see: 'The robot follows the line and stops in front of the box.',
      hint: 'Measure the distance first. Stop when it is less than 15 cm.',
      run: true,
      runMs: 40000,
      check: h => {
        const s = bot(h);
        if (!s) return false;
        if (s.map !== 'lineBox') return h.fail('Select the area "Line track with a box".');
        if (s.bumps) return h.fail('The robot touched the box. Click Run to start again.');
        const P = h.sim.part(h.parts('robot')[0].id);
        return (
          (h.held('v', Math.abs(s.v) < 0.01 && s.path > 0.5) > 800 && P.def.dist(P) < 30) ||
          h.fail(`Path: ${s.path.toFixed(1)} m.`)
        );
      },
      sol: () => car('lineBox', LF(true), true)
    },
    wrap: [
      'A robot with feedback corrects its own errors.',
      'You finished the path. You can now plan a project, build it, find errors and improve it.'
    ],
    more: [
      'The left sensor sees the line when the robot is too far to the right. So it turns left.',
      'Next idea: calculate the turn speed from the size of the error. This is called proportional control.'
    ],
    real: [
      'Use black tape with a width of 2 cm on a light floor.',
      'Some sensors give LOW on black. Test them with Serial and add a ! if you need it.'
    ]
  });

  // The challenges use the same robot and the same functions.
  AS.robotKit = { car, DRIVE, DRIVEF, MODES, PING, follow: LF };

  // ---------------------------------------------------------------- Examples
  const ex = (id, title, about, make) => AS.listPut(AS.examples, { id, title, about, make });
  ex('rainbow', 'NeoPixel rainbow', 'Moving colors on a strip of 8 pixels.', () =>
    mk()
      .at('neopixel', 'NEO1', X, 30)
      .wire('GND1', 'NEO1.GND', '#2b2f33', [
        [18, 45.6],
        [X, 45.6]
      ])
      .wire('6', 'NEO1.DIN', '#3c9a45', [
        [22, 20.4],
        [32.6, 20.4],
        [32.6, 33],
        [X + 1, 33]
      ])
      .wire('5V', 'NEO1.VCC', '#d5342b', [
        [17, 44.4],
        [X + 2, 44.4]
      ])
      .done(
        '#include <Adafruit_NeoPixel.h>\n\nAdafruit_NeoPixel strip(8, 6, NEO_GRB + NEO_KHZ800);\nunsigned int hue = 0;\n\nvoid setup() {\n  strip.begin();\n  strip.setBrightness(80);\n}\n\nvoid loop() {\n  for (int i = 0; i < strip.numPixels(); i++) {\n    strip.setPixelColor(i, strip.ColorHSV(hue + i * 8192));\n  }\n  strip.show();\n  hue += 400;\n  delay(20);\n}\n'
      )
  );
  ex('alarm', 'Motion alarm', 'A motion sensor starts a light and a sound.', () =>
    mk()
      .power()
      .put('pir', 'PIR1', 'e5')
      .to5V('a5')
      .wire('2', 'a6')
      .toGnd('a7')
      .led('LED1', '8', 13, 'red')
      .put('buzzer', 'BZ1', 'e22')
      .wire('7', 'a22')
      .toGnd('a25')
      .done(
        'void setup() {\n  pinMode(2, INPUT);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  if (digitalRead(2) == HIGH) {\n    digitalWrite(8, HIGH);\n    tone(7, 900);\n    delay(150);\n    digitalWrite(8, LOW);\n    tone(7, 600);\n    delay(150);\n  } else {\n    noTone(7);\n  }\n}\n'
      )
  );
  ex('weather', 'Weather station', 'Temperature and humidity on an LCD. The Plotter tab draws the two values.', () =>
    mk()
      .power()
      .put('dht11', 'DHT1', 'e8', { temp: 23, hum: 48 })
      .wire('4', 'a8')
      .to5V('a9')
      .toGnd('a10')
      .at('lcd', 'LCD1', X, 6)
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
      ])
      .done(
        '#include <DHT.h>\n#include <LiquidCrystal_I2C.h>\n\nDHT sensor(4, DHT11);\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\nvoid setup() {\n  Serial.begin(9600);\n  sensor.begin();\n  lcd.init();\n  lcd.backlight();\n}\n\nvoid loop() {\n  float temperature = sensor.readTemperature();\n  float humidity = sensor.readHumidity();\n\n  if (isnan(temperature)) {\n    lcd.setCursor(0, 0);\n    lcd.print("Sensor error    ");\n  } else {\n    lcd.setCursor(0, 0);\n    lcd.print("Temp: ");\n    lcd.print(temperature, 0);\n    lcd.print(" C   ");\n    lcd.setCursor(0, 1);\n    lcd.print("Humidity: ");\n    lcd.print(humidity, 0);\n    lcd.print(" %  ");\n\n    Serial.print("temperature:");\n    Serial.print(temperature);\n    Serial.print(",humidity:");\n    Serial.println(humidity);\n  }\n  delay(1000);\n}\n'
      )
  );
  ex('reaction', 'Reaction game', 'How fast can you press the button? The Serial tab shows the time.', () =>
    mk()
      .gnd()
      .led('LED1', '8', 13, 'green')
      .put('button', 'BTN1', 'f27')
      .wire('2', 'a27')
      .toGnd('a29')
      .done(
        'unsigned long best = 9999;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n  pinMode(2, INPUT_PULLUP);\n  randomSeed(analogRead(A3));\n  Serial.println("Press the button when the LED turns on.");\n}\n\nvoid loop() {\n  delay(random(1500, 4000));\n  digitalWrite(8, HIGH);\n  unsigned long start = millis();\n\n  while (digitalRead(2) == HIGH) {\n    // Wait for the button.\n  }\n\n  unsigned long time = millis() - start;\n  digitalWrite(8, LOW);\n  if (time < 60) {\n    Serial.println("Too early!");\n  } else {\n    if (time < best) best = time;\n    Serial.print("Time: ");\n    Serial.print(time);\n    Serial.print(" ms. Best: ");\n    Serial.println(best);\n  }\n  delay(1000);\n}\n'
      )
  );
  ex('charge', 'Charge a capacitor', 'Open the Plotter tab. You see the charge curve of a capacitor.', () =>
    mk()
      .gnd()
      .wire('8', 'a14')
      .put('resistor', 'R1', 'c14', { ohms: 10000 })
      .put('capacitor', 'C1', 'e18', { uf: 47 })
      .wire('A0', 'a18')
      .toGnd('a19')
      .done(
        'void setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  // Charge for 3 s, then discharge for 3 s.\n  digitalWrite(8, (millis() / 3000) % 2 == 0);\n  Serial.println(analogRead(A0) * 5.0 / 1024);\n  delay(30);\n}\n'
      )
  );
  ex('scanner', 'I2C scanner', 'Finds the address of each I2C device.', () =>
    mk()
      .at('lcd', 'LCD1', X, 6, { addr: '0x3F' })
      .power()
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
      ])
      .done(
        '#include <Wire.h>\n\nvoid setup() {\n  Serial.begin(9600);\n  Wire.begin();\n  Serial.println("Scan starts");\n\n  for (byte address = 1; address < 127; address++) {\n    Wire.beginTransmission(address);\n    if (Wire.endTransmission() == 0) {\n      Serial.print("Device at 0x");\n      Serial.println(address, HEX);\n    }\n  }\n  Serial.println("Scan complete");\n}\n\nvoid loop() {\n\n}\n'
      )
  );
  ex('hbridge', 'Two directions with an L293D', 'A motor driver chip turns a motor left and right.', () =>
    mk()
      .power()
      .put('l293d', 'IC1', 'f8')
      .wire('5', 'a8')
      .wire('4', 'a9')
      .wire('3', 'a14')
      .toGnd('a11')
      .wire('j8', 'tp6', '#d5342b')
      .wire('bp2', 'tp2', '#d5342b', [
        [-0.8, 16],
        [-0.8, 0]
      ])
      .at('motor', 'M1', X, 14)
      .at('battery', 'BAT1', X, 32)
      .wire('b10', 'M1.A', '#8a55c4', [
        [10, 18.8],
        [33.4, 18.8],
        [33.4, 16],
        [X, 16]
      ])
      .wire('b13', 'M1.B', '#1796a0', [
        [13, 19.5],
        [34.2, 19.5],
        [34.2, 17],
        [X + 1, 17]
      ])
      .wire('b15', 'BAT1.P', '#d5342b', [
        [15, 20.2],
        [33, 20.2],
        [33, 34.5],
        [X, 34.5]
      ])
      .wire('bn23', 'BAT1.N', '#2b2f33', [
        [31.8, 20.9],
        [31.8, 35.5],
        [X + 1, 35.5]
      ])
      .done(
        'const int SPEED = 5;   // EN12\nconst int IN1 = 4;\nconst int IN2 = 3;\n\nvoid setup() {\n  pinMode(SPEED, OUTPUT);\n  pinMode(IN1, OUTPUT);\n  pinMode(IN2, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(IN1, HIGH);   // one direction\n  digitalWrite(IN2, LOW);\n  analogWrite(SPEED, 200);\n  delay(2000);\n\n  analogWrite(SPEED, 0);     // stop\n  delay(1000);\n\n  digitalWrite(IN1, LOW);    // the other direction\n  digitalWrite(IN2, HIGH);\n  analogWrite(SPEED, 200);\n  delay(2000);\n\n  analogWrite(SPEED, 0);\n  delay(1000);\n}\n'
      )
  );
  ex('remote', 'Robot with remote control', 'Type F, B, L, R or S in the Serial tab to drive the robot.', () =>
    car(
      'obstacles',
      DRIVE +
        '\nvoid setup() {\n  Serial.begin(9600);\n' +
        MODES +
        "  Serial.println(\"F = forward, B = back, L = left, R = right, S = stop\");\n}\n\nvoid loop() {\n  if (Serial.available() > 0) {\n    char command = Serial.read();\n    switch (command) {\n      case 'F': drive(180, 180); break;\n      case 'B': drive(-180, -180); break;\n      case 'L': drive(-130, 130); break;\n      case 'R': drive(130, -130); break;\n      case 'S': drive(0, 0); break;\n    }\n  }\n}\n" +
        DRIVEF
    )
  );
  ex(
    'parking-sensor',
    'Parking distance sensor',
    'Change the ultrasonic distance: the closer the obstacle, the faster the buzzer beeps.',
    () =>
      mk()
        .power()
        .put('sonar', 'SONAR1', 'j12', { cm: 60 })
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
        .toGnd('a15')
        .put('buzzer', 'BZ1', 'e22')
        .wire('7', 'a22')
        .toGnd('a25')
        .done(
          'const int TRIG = 12;\nconst int ECHO = 11;\nconst int BUZZER = 7;\n\nvoid setup() {\n  pinMode(TRIG, OUTPUT);\n  pinMode(ECHO, INPUT);\n  pinMode(BUZZER, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(TRIG, LOW);\n  delayMicroseconds(2);\n  digitalWrite(TRIG, HIGH);\n  delayMicroseconds(10);\n  digitalWrite(TRIG, LOW);\n\n  unsigned long duration = pulseIn(ECHO, HIGH, 30000UL);\n  long distance = duration / 58;\n  // No echo or beyond the warning range: stay quiet.\n  if (duration == 0 || distance > 100) {\n    noTone(BUZZER);\n    delay(100);\n    return;\n  }\n\n  // The closer the obstacle, the shorter the pause between beeps.\n  tone(BUZZER, 900);\n  delay(80);\n  noTone(BUZZER);\n  if (distance <= 20) {\n    delay(120);\n  } else if (distance <= 50) {\n    delay(320);\n  } else {\n    delay(720);\n  }\n}\n'
        )
  );
  ex(
    'joystick',
    'Joystick and servo arm',
    'Drag the stick. The arm follows it. Tap the stick to turn on the light.',
    () =>
      mk()
        .power()
        .led('LED1', '8', 13, 'red')
        .at('joystick', 'JOY1', 38, 12)
        .wire('bn24', 'JOY1.GND', '#2b2f33', [[38, 17]])
        .wire('bp24', 'JOY1.VCC', '#d5342b', [[39, 16]])
        .wire('A0', 'JOY1.VRX', '#e8a200', [
          [22, 45.5],
          [46, 45.5],
          [46, 14],
          [40, 14]
        ])
        .wire('A1', 'JOY1.VRY', '#2f7fd6', [
          [23, 44.7],
          [47, 44.7],
          [47, 15],
          [41, 15]
        ])
        .wire('2', 'JOY1.SW', '#3c9a45', [
          [26, 20.4],
          [42, 20.4]
        ])
        .at('servo', 'SERVO1', 39, 38)
        .wire('bn25', 'SERVO1.GND', '#2b2f33', [
          [30, 18.6],
          [33, 18.6],
          [33, 40],
          [39, 40]
        ])
        .wire('bp22', 'SERVO1.VCC', '#d5342b', [
          [27, 19.4],
          [34, 19.4],
          [34, 41],
          [40, 41]
        ])
        .wire('9', 'SERVO1.SIG', '#e06a1b', [
          [18, 21.4],
          [35, 21.4],
          [35, 42],
          [41, 42]
        ])
        .done(
          '#include <Servo.h>\n\nconst int STICK_X = A0;\nconst int STICK_Y = A1;\nconst int STICK_SWITCH = 2;\nconst int LED = 8;\nServo arm;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(STICK_SWITCH, INPUT_PULLUP);\n  pinMode(LED, OUTPUT);\n  arm.attach(9);\n}\n\nvoid loop() {\n  int x = analogRead(STICK_X);   // 0 = left, 1023 = right\n  int y = analogRead(STICK_Y);   // 0 = up, 1023 = down\n  arm.write(map(x, 0, 1023, 180, 0));\n\n  // The switch gives LOW when you push the stick.\n  if (digitalRead(STICK_SWITCH) == LOW) {\n    digitalWrite(LED, HIGH);\n  } else {\n    digitalWrite(LED, LOW);\n  }\n\n  Serial.print("x:");\n  Serial.print(x);\n  Serial.print(",y:");\n  Serial.println(y);\n  delay(20);\n}\n'
        )
  );
  ex(
    'relay-fan',
    'Fan with a relay',
    'Make the sensor warm. At 28 °C the relay turns on the fan, which has its own battery.',
    () =>
      mk()
        .power()
        .put('tmp36', 'TMP1', 'e5', { temp: 24 })
        .to5V('a5')
        .wire('A0', 'a6', '#8a55c4', [
          [22, 44],
          [-1, 44],
          [-1, 19],
          [6, 19]
        ])
        .toGnd('a7')
        .at('relay-module', 'RELAY1', 37, 12)
        .wire('bp24', 'RELAY1.VCC', '#d5342b', [[37, 16]])
        .wire('bn24', 'RELAY1.GND', '#2b2f33', [[38, 17]])
        .wire('7', 'RELAY1.IN', '#e8a200', [
          [21, 20.4],
          [39, 20.4]
        ])
        .at('motor', 'M1', 37, 32)
        .at('battery', 'BAT1', 47, 34)
        .wire('RELAY1.COM', 'BAT1.P', '#d5342b', [
          [43, 14],
          [52, 14],
          [52, 37],
          [47, 37]
        ])
        .wire('RELAY1.NO', 'M1.A', '#e06a1b', [
          [44, 19],
          [42, 19],
          [42, 34],
          [37, 34]
        ])
        .wire('M1.B', 'BAT1.N', '#2b2f33', [
          [38, 36],
          [48, 36]
        ])
        .done(
          'const int SENSOR = A0;\nconst int RELAY = 7;\nconst float FAN_ON = 28.0;\nconst float FAN_OFF = 26.0;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(RELAY, OUTPUT);\n}\n\nvoid loop() {\n  float volts = analogRead(SENSOR) * 5.0 / 1024;\n  float temperature = (volts - 0.5) * 100;\n\n  // Two limits stop the relay from clicking on and off all the time.\n  if (temperature > FAN_ON) {\n    digitalWrite(RELAY, HIGH);\n  }\n  if (temperature < FAN_OFF) {\n    digitalWrite(RELAY, LOW);\n  }\n\n  Serial.print("temperature:");\n  Serial.println(temperature);\n  delay(200);\n}\n'
        )
  );
  ex(
    'keypad',
    'Door lock with a code',
    'Type 2580 on the keypad. Then press #. The servo opens the lock. Press * to close it.',
    () =>
      mk()
        .power()
        .led('LED1', '12', 6, 'green')
        .at('keypad', 'KEYPAD1', 37, 16)
        .wire('9', 'KEYPAD1.R1', '#d5342b', [
          [16, 18.74],
          [37, 18.74]
        ])
        .wire('8', 'KEYPAD1.R2', '#e8781b', [
          [17, 19.12],
          [38, 19.12]
        ])
        .wire('7', 'KEYPAD1.R3', '#e8c21b', [
          [19, 19.5],
          [39, 19.5]
        ])
        .wire('6', 'KEYPAD1.R4', '#3c9a45', [
          [20, 19.88],
          [40, 19.88]
        ])
        .wire('5', 'KEYPAD1.C1', '#2f7fd6', [
          [21, 20.26],
          [41, 20.26]
        ])
        .wire('4', 'KEYPAD1.C2', '#8a55c4', [
          [22, 20.64],
          [42, 20.64]
        ])
        .wire('3', 'KEYPAD1.C3', '#7d878b', [
          [23, 21.02],
          [43, 21.02]
        ])
        .wire('2', 'KEYPAD1.C4', '#8a5a33', [
          [24, 21.4],
          [44, 21.4]
        ])
        .at('servo', 'SERVO1', 39, 38)
        .wire('bn25', 'SERVO1.GND', '#2b2f33', [
          [30, 17.6],
          [33, 17.6],
          [33, 40],
          [39, 40]
        ])
        .wire('bp24', 'SERVO1.VCC', '#d5342b', [
          [34, 16.4],
          [34, 41],
          [40, 41]
        ])
        .wire('10', 'SERVO1.SIG', '#e06a1b', [
          [15, 21.9],
          [35, 21.9],
          [35, 42],
          [41, 42]
        ])
        .done(
          "#include <Keypad.h>\n#include <Servo.h>\n\nconst byte ROWS = 4;\nconst byte COLS = 4;\nchar keys[ROWS][COLS] = {\n  {'1', '2', '3', 'A'},\n  {'4', '5', '6', 'B'},\n  {'7', '8', '9', 'C'},\n  {'*', '0', '#', 'D'}\n};\nbyte rowPins[ROWS] = {9, 8, 7, 6};\nbyte colPins[COLS] = {5, 4, 3, 2};\nKeypad pad = Keypad(makeKeymap(keys), rowPins, colPins, ROWS, COLS);\n\nconst String CODE = \"2580\";\nconst int LED = 12;\nServo lock;\nString typed = \"\";\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(LED, OUTPUT);\n  lock.attach(10);\n  lock.write(0);\n  Serial.println(\"Type the code. Then press #.\");\n}\n\nvoid loop() {\n  char key = pad.getKey();\n  if (key == NO_KEY) return;\n\n  if (key == '#') {\n    if (typed == CODE) {\n      Serial.println(\"Open\");\n      digitalWrite(LED, HIGH);\n      lock.write(90);\n    } else {\n      Serial.println(\"Wrong code\");\n    }\n    typed = \"\";\n  } else if (key == '*') {\n    Serial.println(\"Closed\");\n    digitalWrite(LED, LOW);\n    lock.write(0);\n    typed = \"\";\n  } else {\n    typed += key;\n    Serial.println(key);\n  }\n}\n"
        )
  );
  ex(
    'stepper',
    'Stepper motor pointer',
    'Turn the knob. The motor moves its pointer to the same angle, step by step.',
    () =>
      mk()
        .power()
        .put('pot', 'POT1', 'e8', { pos: 0.25 })
        .toGnd('a8')
        .wire('A0', 'a10', '#8a55c4', [
          [22, 44],
          [-1, 44],
          [-1, 19],
          [10, 19]
        ])
        .to5V('a12')
        .at('stepper', 'STEP1', 38, 18)
        .wire('8', 'STEP1.IN1', '#2f7fd6', [
          [17, 19.6],
          [38, 19.6]
        ])
        .wire('9', 'STEP1.IN2', '#d977a8', [
          [16, 20.2],
          [39, 20.2]
        ])
        .wire('10', 'STEP1.IN3', '#e8a200', [
          [15, 20.8],
          [40, 20.8]
        ])
        .wire('11', 'STEP1.IN4', '#e06a1b', [
          [14, 21.4],
          [41, 21.4]
        ])
        .wire('bn25', 'STEP1.GND', '#2b2f33', [
          [30, 19],
          [43, 19]
        ])
        .wire('bp24', 'STEP1.VCC', '#d5342b', [
          [31, 16.4],
          [35, 16.4],
          [35, 18.4],
          [44, 18.4]
        ])
        .done(
          '#include <Stepper.h>\n\nconst int STEPS = 2048;   // steps for one full turn\nconst int KNOB = A0;\n\n// The order of the pins is IN1, IN3, IN2, IN4.\nStepper motor(STEPS, 8, 10, 9, 11);\nint position = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n  motor.setSpeed(12);     // turns per minute\n}\n\nvoid loop() {\n  // The knob gives the new position, from 0 to one full turn.\n  int target = map(analogRead(KNOB), 0, 1023, 0, STEPS);\n  int way = target - position;\n\n  // Small changes are only noise from the knob.\n  if (abs(way) > 8) {\n    motor.step(way);\n    position = target;\n    Serial.print("angle:");\n    Serial.println(position * 360L / STEPS);\n  }\n}\n'
        )
  );
  ex(
    'clock',
    'Clock with an alarm',
    'The clock keeps the time with its battery. The alarm sounds at 7:30. Click the clock to set its time.',
    () =>
      mk()
        .power()
        .put('buzzer', 'BZ1', 'e8')
        .wire('7', 'a8')
        .toGnd('a11')
        .at('lcd', 'LCD1', X, 6)
        .wire('bn24', 'LCD1.GND', '#2b2f33', [
          [32.4, 17],
          [32.4, 6]
        ])
        .wire('bp24', 'LCD1.VCC', '#d5342b', [
          [33.1, 16],
          [33.1, 7]
        ])
        .wire('A4', 'a26', '#3c9a45')
        .wire('A5', 'a29', '#e8a200')
        .wire('b26', 'LCD1.SDA', '#3c9a45', [
          [26, 13.4],
          [33.8, 13.4],
          [33.8, 8]
        ])
        .wire('b29', 'LCD1.SCL', '#e8a200', [
          [29, 12.7],
          [34.5, 12.7],
          [34.5, 9]
        ])
        .at('ds3231', 'RTC1', 44, 36, { time: '2026-12-28T07:29:50' })
        .wire('bn25', 'RTC1.GND', '#2b2f33', [
          [33, 17],
          [33, 38.4],
          [44, 38.4]
        ])
        .wire('bp23', 'RTC1.VCC', '#d5342b', [
          [33.8, 16],
          [33.8, 39.1],
          [45, 39.1]
        ])
        .wire('c26', 'RTC1.SDA', '#3c9a45', [
          [34.6, 12],
          [34.6, 39.8],
          [46, 39.8]
        ])
        .wire('c29', 'RTC1.SCL', '#e8a200', [
          [35.4, 12],
          [35.4, 40.5],
          [47, 40.5]
        ])
        .done(
          '#include <LiquidCrystal_I2C.h>\n#include <RTClib.h>\n\nconst int BUZZER = 7;\nconst int ALARM_HOUR = 7;\nconst int ALARM_MINUTE = 30;\nRTC_DS3231 rtc;\nLiquidCrystal_I2C lcd(0x27, 16, 2);\n\n// Prints a number with two digits, for example 07.\nvoid twoDigits(int number) {\n  if (number < 10) lcd.print("0");\n  lcd.print(number);\n}\n\nvoid setup() {\n  pinMode(BUZZER, OUTPUT);\n  lcd.init();\n  lcd.backlight();\n  if (!rtc.begin()) {\n    lcd.print("No clock found");\n    while (true) delay(100);\n  }\n  // A clock with no battery gets the time of your computer.\n  if (rtc.lostPower()) {\n    rtc.adjust(DateTime(F(__DATE__), F(__TIME__)));\n  }\n}\n\nvoid loop() {\n  DateTime now = rtc.now();\n\n  lcd.setCursor(0, 0);\n  twoDigits(now.hour());\n  lcd.print(":");\n  twoDigits(now.minute());\n  lcd.print(":");\n  twoDigits(now.second());\n\n  lcd.setCursor(0, 1);\n  twoDigits(now.day());\n  lcd.print(".");\n  twoDigits(now.month());\n  lcd.print(".");\n  lcd.print(now.year());\n\n  // The alarm sounds for ten seconds.\n  bool alarm = now.hour() == ALARM_HOUR && now.minute() == ALARM_MINUTE && now.second() < 10;\n  if (alarm && now.second() % 2 == 0) {\n    tone(BUZZER, 880);\n  } else {\n    noTone(BUZZER);\n  }\n  delay(100);\n}\n'
        )
  );
  ex(
    'oled',
    'Graph on a small screen',
    'Turn the knob. The OLED display shows the voltage as a number and as a moving line.',
    () =>
      mk()
        .power()
        .put('pot', 'POT1', 'e3', { pos: 0.5 })
        .toGnd('a3')
        .wire('A0', 'a5')
        .to5V('a7')
        .at('oled', 'OLED1', 42, 24)
        .wire('bn24', 'OLED1.GND', '#2b2f33', [[42, 17]])
        .wire('bp24', 'OLED1.VCC', '#d5342b', [[43, 16]])
        .wire('A5', 'OLED1.SCL', '#e8a200', [
          [27, 44.7],
          [51.9, 44.7],
          [51.9, 21],
          [44, 21]
        ])
        .wire('A4', 'OLED1.SDA', '#3c9a45', [
          [26, 45.5],
          [51.2, 45.5],
          [51.2, 22],
          [45, 22]
        ])
        .done(
          '#include <Wire.h>\n#include <Adafruit_GFX.h>\n#include <Adafruit_SSD1306.h>\n\nconst int KNOB = A0;\nconst int TOP = 18;       // the first row of the graph\nconst int BOTTOM = 62;    // the last row of the graph\nconst int COUNT = 124;    // the number of values in the graph\n\n// 128 x 64 pixels. The -1 says that the screen has no reset pin.\nAdafruit_SSD1306 display(128, 64, &Wire, -1);\nbyte rows[COUNT];         // the row of each point\n\nvoid setup() {\n  Serial.begin(9600);\n  if (!display.begin(SSD1306_SWITCHCAPVCC, 0x3C)) {\n    Serial.println(F("There is too little RAM for the screen."));\n    while (true) {\n    }\n  }\n  display.setTextColor(SSD1306_WHITE);\n  for (int i = 0; i < COUNT; i++) rows[i] = BOTTOM;\n}\n\nvoid loop() {\n  int value = analogRead(KNOB);\n\n  // Move all points one place to the left. The new point is on the right.\n  for (int i = 0; i < COUNT - 1; i++) rows[i] = rows[i + 1];\n  rows[COUNT - 1] = map(value, 0, 1023, BOTTOM, TOP);\n\n  display.clearDisplay();\n  display.setTextSize(2);\n  display.setCursor(0, 0);\n  display.print(value * 5.0 / 1024);\n  display.print(" V");\n  display.fillCircle(118, 7, map(value, 0, 1023, 0, 7), SSD1306_WHITE);\n\n  display.drawRect(0, TOP - 2, 128, BOTTOM - TOP + 4, SSD1306_WHITE);\n  for (int i = 1; i < COUNT; i++) {\n    display.drawLine(i + 1, rows[i - 1], i + 2, rows[i], SSD1306_WHITE);\n  }\n\n  // The screen shows nothing new before this line.\n  display.display();\n}\n'
        )
  );
  ex(
    'ir-remote',
    'Robot arm with a remote control',
    'Press the left or right arrow of the remote control and hold it. The arm moves. OK turns on the light.',
    () =>
      mk()
        .power()
        .led('LED1', '8', 13, 'red')
        .put('ir-receiver', 'IR1', 'e5')
        .wire('11', 'a5')
        .toGnd('a6')
        .to5V('a7')
        .at('remote', 'REMOTE1', 37, 1)
        .at('servo', 'SERVO1', 39, 42)
        .wire('bn25', 'SERVO1.GND', '#2b2f33', [
          [30, 18.6],
          [33, 18.6],
          [33, 44],
          [39, 44]
        ])
        .wire('bp24', 'SERVO1.VCC', '#d5342b', [
          [29, 19.4],
          [34, 19.4],
          [34, 45],
          [40, 45]
        ])
        .wire('9', 'SERVO1.SIG', '#e06a1b', [
          [18, 21.4],
          [35, 21.4],
          [35, 46],
          [41, 46]
        ])
        .done(
          '#include <IRremote.hpp>\n#include <Servo.h>\n\nconst int RECEIVER = 11;\nconst int LED = 8;\n\n// The numbers of the keys. Your own remote control can have different numbers.\nconst int KEY_OK = 0x1C;\nconst int KEY_LEFT = 0x08;\nconst int KEY_RIGHT = 0x5A;\n\nServo arm;\nint angle = 90;\nbool light = false;\n\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(LED, OUTPUT);\n  arm.attach(9);\n  arm.write(angle);\n  IrReceiver.begin(RECEIVER);\n}\n\nvoid loop() {\n  if (!IrReceiver.decode()) return;\n\n  int key = IrReceiver.decodedIRData.command;\n  // A key that stays down sends the repeat code.\n  bool again = IrReceiver.decodedIRData.flags & IRDATA_FLAGS_IS_REPEAT;\n  IrReceiver.resume();   // Wait for the next key.\n\n  if (key == KEY_LEFT) angle = min(angle + 5, 180);\n  if (key == KEY_RIGHT) angle = max(angle - 5, 0);\n  arm.write(angle);\n\n  if (key == KEY_OK && !again) {\n    light = !light;\n    digitalWrite(LED, light);\n  }\n\n  if (!again) {\n    Serial.print("Key 0x");\n    Serial.println(key, HEX);\n  }\n}\n'
        )
  );
})();
