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
  const car = (map, code, line) => {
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
    go('5V', '5V', '#d5342b');
    go('GND1', 'GND', '#2b2f33');
    return b.done(code);
  };
  const DRIVE = `const int ENA = 5;    // left motor speed\nconst int IN1 = 7;    // left motor forward\nconst int IN2 = 8;    // left motor back\nconst int IN3 = 9;    // right motor forward\nconst int IN4 = 10;   // right motor back\nconst int ENB = 6;    // right motor speed\n`;
  const DRIVEF = `\n// Speed: -255 (back) to 255 (forward)\nvoid drive(int left, int right) {\n  digitalWrite(IN1, left > 0);\n  digitalWrite(IN2, left < 0);\n  digitalWrite(IN3, right > 0);\n  digitalWrite(IN4, right < 0);\n  analogWrite(ENA, abs(left));\n  analogWrite(ENB, abs(right));\n}\n`;
  const MODES =
    '  pinMode(ENA, OUTPUT);\n  pinMode(IN1, OUTPUT);\n  pinMode(IN2, OUTPUT);\n  pinMode(IN3, OUTPUT);\n  pinMode(IN4, OUTPUT);\n  pinMode(ENB, OUTPUT);\n';
  const bot = h => h.first('robot');
  const deg = s => (Math.abs(s.turned) * 180) / Math.PI;

  lesson({
    id: 'L24',
    level: 5,
    title: 'Drive a robot',
    minutes: 25,
    learn: ['Motor driver', 'Direction and speed', 'Test and adjust'],
    intro: [
      'The robot has two motors and a motor driver. The driver supplies the motor current.',
      'IN1 and IN2 set the direction of the left motor. ENA sets its speed with PWM.',
      'IN3, IN4 and ENB do the same for the right motor.',
      'If one motor is faster, or turns the other way, the robot turns.'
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
        text: [
          'Click Run. Look at the robot in the area. It drives forward and stops.',
          'Read the function drive(). It hides the six pins from the rest of the sketch.'
        ],
        run: true,
        check: h => {
          const s = bot(h);
          return !!s && s.path > 0.12 && Math.abs(s.v) < 0.01;
        }
      },
      {
        id: 'turn',
        text: [
          'Drive forward for 2 seconds. Then turn right by about 90 degrees and stop.',
          'To turn on the spot, use drive(150, -150). Find the correct time by experiment.'
        ],
        hint: 'Start with delay(500) for the turn. Then change it.',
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
      text: [
        'Drive a square: four sides and four turns. Then stop near the start point.',
        'The distance to the start must be less than 30 cm.'
      ],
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
    minutes: 35,
    learn: ['Sensor and motors together', 'Robot states'],
    intro: [
      'Now you join three things: the distance sensor, the motors and a state machine.',
      'The robot has three states. FORWARD: drive. BACK: go back a little. TURN: turn until the way is free.',
      'A robot always repeats the same cycle: measure, decide, move.'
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
        text: ['Click Run. The robot measures the distance, but it does not stop. It hits the wall.'],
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
        text: [
          'When the distance is less than 25 cm, drive back for 250 ms. Then turn right.',
          'Turn until the distance is more than 45 cm. Then drive forward again.',
          'Goal: 3 meters with no contact.'
        ],
        hint: 'Use enum and switch from lesson 19. Use Show me the answer if you need the full code.',
        run: true,
        runMs: 60000,
        check: h => {
          const s = bot(h);
          if (!s) return false;
          if (s.bumps) return h.fail('The robot touched something. Click Run to start again.');
          return s.path >= 3 || h.fail(`Path: ${s.path.toFixed(1)} of 3 m.`);
        }
      }
    ],
    solution: () => car('obstacles', AV(false)),
    challenge: {
      text: [
        'Now drive 8 meters with no contact.',
        'Also change the direction of the turn each time: first right, then left.'
      ],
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
    wrap: ['The sensor does not see everything. A thin chair leg or a soft curtain gives no echo.'],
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
    minutes: 35,
    learn: ['Three sensors', 'Feedback control'],
    intro: [
      'Three sensors look at the floor. A sensor gives HIGH when it sees the black line.',
      'If the left sensor sees the line, the robot is too far to the right. So it must turn left.',
      'This is feedback: the robot measures its error and corrects it many times each second.'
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
        text: ['Click Run. The robot drives straight and leaves the line at the curve.'],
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
        text: [
          'Turn left when the left sensor sees the line: the left motor is slow, the right motor is fast.',
          'Do the opposite for the right sensor.',
          'If no sensor sees the line, turn to the side where the line was last.',
          'Goal: one full lap in 60 seconds. The robot must be off the line for less than 2 seconds in total.'
        ],
        hint: 'Save the last side in a variable:\nif (left) lastSide = -1;\nif (right) lastSide = 1;',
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
      text: [
        'Select the area "Line track with a box" in the settings of the robot.',
        'The robot must stop on the line before it touches the box.'
      ],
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
      'You finished the path. You can now plan a project, build it, find errors and improve it.',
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
})();
