// The large projects of level 2 (Builder).
import AS from '../../as.js';

(function () {
  const { mk, project } = AS,
    { C, X, BLACK, RED, rises, lcd, button, num, row } = AS.projectKit;
  const LCD = '#include <LiquidCrystal_I2C.h>\n',
    LCDOBJ = 'LiquidCrystal_I2C lcd(0x27, 16, 2);\n';
  const NEWPRESS = C`

// True one time for each press of a button.
bool newPress(int i) {
  bool now = digitalRead(BUTTON[i]);
  bool start = now == LOW && last[i] == HIGH;
  if (now != last[i]) delay(20);   // The button bounces. Wait a short time.
  last[i] = now;
  return start;
}
`;

  // ---------------------------------------------------------------- Parking sensor
  const park = (n, code) => {
    const b = mk().power().put('sonar', 'SONAR1', 'e10').to5V('a10').wire('12', 'a11').wire('11', 'a12').toGnd('a13');
    if (n > 1)
      b.at('neopixel', 'NEO1', X, 30)
        .wire('bn25', 'NEO1.GND', BLACK, [
          [32, 18],
          [32, 33.6],
          [X, 33.6]
        ])
        .wire('6', 'NEO1.DIN', '#3c9a45', [
          [22, 20.4],
          [31, 20.4],
          [31, 34.6],
          [X + 1, 34.6]
        ])
        .wire('bp24', 'NEO1.VCC', RED, [
          [33, 17],
          [33, 32.6],
          [X + 2, 32.6]
        ]);
    if (n > 2) b.put('buzzer', 'BZ1', 'e24').wire('7', 'a24').toGnd('a27');
    return b.done(code);
  };
  const PINS = C`
const int TRIG = 12;
const int ECHO = 11;
`;
  const PING = C`

// Gives the distance in cm.
long readDistance() {
  digitalWrite(TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(TRIG, LOW);
  unsigned long time = pulseIn(ECHO, HIGH, 30000);
  if (time == 0) return 400;   // no echo: free way
  return time / 58;
}
`;
  const PIXELS = C`

// 100 cm gives no pixel. 10 cm gives all 8 pixels.
void showPixels(long distance) {
  int count = constrain(map(distance, 100, 10, 0, 8), 0, 8);
  for (int i = 0; i < 8; i++) {
    if (i >= count) strip.setPixelColor(i, 0, 0, 0);
    else if (i < 3) strip.setPixelColor(i, 0, 120, 0);
    else if (i < 6) strip.setPixelColor(i, 120, 80, 0);
    else strip.setPixelColor(i, 150, 0, 0);
  }
  strip.show();
}
`;
  const far = h => {
    const p = h.parts('sonar')[0];
    if (!p) return h.fail('Add a distance sensor.') || null;
    return h.powered('sonar') ? p.props.cm : null;
  };
  const strip = h => {
    const s = h.first('neopixel');
    if (!s) return h.fail('Add a NeoPixel strip.') || null;
    if (!s.px.length) return h.fail('The NeoPixel strip shows nothing. Look at its wires and its code.') || null;
    return s.px;
  };
  const NEO = '#include <Adafruit_NeoPixel.h>\n\nAdafruit_NeoPixel strip(8, 6, NEO_GRB + NEO_KHZ800);\n\n';
  const isGreen = ([r, g, b]) => g > 20 && g > 1.5 * r && g > 1.5 * b,
    isYellow = ([r, g, b]) => r > 20 && g > 20 && r < 3 * g && g < 3 * r && b < g / 2;
  // The last stage changes the colors of a near wall, so this looks at a wall that is not so near.
  const FEW_PIXELS = {
    run: true,
    runMs: 6000,
    do: [
      [300, 'set', 'SONAR1', 'cm', 150],
      [2000, 'set', 'SONAR1', 'cm', 50],
      [3500, 'set', 'SONAR1', 'cm', 20]
    ],
    check: h => {
      const cm = far(h),
        px = cm === null ? null : strip(h);
      if (!px) return false;
      const n = px.filter(c => c[0] + c[1] + c[2] > 20).length,
        q = h.stable('cm', cm, 700);
      if (q > 110 && !n) h.mark('far');
      if (h.has('far') && q > 35 && q < 70 && n >= 2 && n <= 7) h.mark('mid');
      if (!h.has('mid')) return h.fail('A near wall must light more pixels.');
      return (
        (q !== null && q < 35 && px.some(isGreen) && px.some(isYellow)) ||
        h.fail('Set 20 cm. The first pixels must be green, and the middle pixels must be yellow.')
      );
    }
  };
  project({
    id: 'b-parking',
    level: 2,
    title: 'Parking sensor',
    make: 'The nearer the wall is, the faster the beep and the more red pixels show.',
    made: 'a parking sensor, as in a car',
    idea: 'Change one measured value into two outputs.',
    hours: 2,
    needs: ['L08', 'L12', 'L15', 'L17'],
    words: ['sensor', 'library', 'function'],
    start: () =>
      mk().done(C`
// Stage 1: a distance sensor. TRIG is on pin 12 and ECHO is on pin 11.
const int TRIG = 12;
const int ECHO = 11;

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'measure',
        title: 'Measure the distance',
        text: [
          'Connect the distance sensor: TRIG to pin 12 and ECHO to pin 11.',
          'Write a function readDistance() that gives the distance in cm. Send the value to Serial.'
        ],
        see: 'Move the slider of the sensor. Serial shows the same distance.',
        because: 'Sound needs 58 microseconds for 1 cm to the wall and back. So the time gives the distance.',
        hint: 'unsigned long time = pulseIn(ECHO, HIGH, 30000);\nif (time == 0) return 400;\nreturn time / 58;',
        run: true,
        runMs: 5000,
        do: [
          [500, 'set', 'SONAR1', 'cm', 25],
          [2500, 'set', 'SONAR1', 'cm', 120]
        ],
        check: h => {
          const cm = far(h);
          if (cm === null) return false;
          const n = h.lastNum();
          if (Number.isNaN(n)) return h.fail('Send the distance to Serial.');
          if (h.stable('cm', cm, 800) !== null && Math.abs(n - cm) <= 2 + cm * 0.04) h.mark(cm < 60 ? 'near' : 'far');
          return h.has('near', 'far') || h.fail('Test a distance below 60 cm and a distance above 60 cm.');
        },
        sol: () =>
          park(
            1,
            PINS +
              C`

void setup() {
  Serial.begin(9600);
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
}

void loop() {
  Serial.println(readDistance());
  delay(200);
}
` +
              PING
          )
      },
      {
        id: 'pixels',
        title: 'Show it on the pixels',
        text: [
          'Add a NeoPixel strip on pin 6. At 100 cm no pixel is on. At 10 cm all 8 pixels are on.',
          'The first pixels are green, the middle pixels are yellow and the last two are red.'
        ],
        see: 'Move the slider nearer. The strip fills with light, and the end is red.',
        because: 'map() changes the distance into a number of pixels. The first range goes down, the second goes up.',
        hint: 'int count = constrain(map(distance, 100, 10, 0, 8), 0, 8);\nfor (int i = 0; i < 8; i++) {\n  if (i >= count) strip.setPixelColor(i, 0, 0, 0);\n}',
        run: true,
        runMs: 6000,
        do: [
          [300, 'set', 'SONAR1', 'cm', 150],
          [2000, 'set', 'SONAR1', 'cm', 50],
          [3800, 'set', 'SONAR1', 'cm', 8]
        ],
        check: h => {
          const cm = far(h),
            px = cm === null ? null : strip(h);
          if (!px) return false;
          const n = px.filter(c => c[0] + c[1] + c[2] > 20).length,
            q = h.stable('cm', cm, 700);
          if (q !== null) {
            if (q > 110 && !n) h.mark('far');
            if (q > 35 && q < 70 && n >= 2 && n <= 7) h.mark('mid');
            if (q < 12 && n === 8 && px[7][0] > 60 && px[7][0] > px[7][1] * 2 && px[0][1] > px[0][0]) h.mark('near');
          }
          if (!h.has('far')) return h.fail('Set 150 cm. No pixel must be on.');
          if (!h.has('mid')) return h.fail('Set 50 cm. Some pixels must be on.');
          return h.has('near') || h.fail('Set 8 cm. All pixels must be on, from green to red.');
        },
        sol: () =>
          park(
            2,
            NEO +
              PINS +
              C`

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  strip.begin();
}

void loop() {
  showPixels(readDistance());
  delay(50);
}
` +
              PIXELS +
              PING
          )
      },
      {
        id: 'beep',
        title: 'Faster beeps',
        text: [
          'Add a buzzer on pin 7. It makes short beeps when the wall is nearer than 100 cm.',
          'The pause gets shorter when the wall gets nearer.',
          'Use millis() for the pause, so the pixels stay fast.'
        ],
        see: 'At 80 cm you hear slow beeps. At 20 cm you hear fast beeps.',
        because: 'The distance sets the pause between two beeps. One measured value now controls light and sound.',
        hint: 'unsigned long lastBeep = 0;   // above setup()\n\nlong pause = map(distance, 10, 100, 100, 900);\nif (distance < 100 && millis() - lastBeep > pause) {\n  lastBeep = millis();\n  tone(SOUND, 1000, 50);\n}',
        run: true,
        runMs: 12000,
        do: [
          [300, 'set', 'SONAR1', 'cm', 80],
          [5000, 'set', 'SONAR1', 'cm', 20],
          [9000, 'set', 'SONAR1', 'cm', 180]
        ],
        check: h => {
          const cm = far(h),
            px = cm === null ? null : strip(h);
          if (!px) return false;
          const z = h.at('buzzer', 7);
          if (!z) return h.fail('Connect a buzzer to pin 7.');
          const t = rises(h, 'z', h.st(z).f > 30),
            q = h.stable('cm', cm, 1200),
            gap = t.length > 1 ? t[t.length - 1] - t[t.length - 2] : 0,
            fresh = t.length > 1 && h.t - t[t.length - 1] < 1500 && t[t.length - 2] > (h.data.move || 0);
          if (h.data.cm !== cm) {
            h.data.cm = cm;
            h.data.move = h.t;
          }
          if (q !== null) {
            if (q > 60 && q < 98 && fresh) h.data.slow = gap;
            if (q > 9 && q < 35 && fresh) h.data.fast = gap;
            if (q > 120 && h.t - (t[t.length - 1] || 0) > 1000) h.mark('off');
          }
          const { slow, fast } = h.data;
          if (!slow) return h.fail('Set 80 cm. You must hear slow beeps.');
          if (!fast) return h.fail('Set 20 cm. You must hear fast beeps.');
          if (fast > slow * 0.6) return h.fail('The beeps at 20 cm must be much faster than at 80 cm.');
          return h.has('off') || h.fail('Set 180 cm. The buzzer must be quiet.');
        },
        sol: () =>
          park(
            3,
            NEO +
              PINS +
              C`const int SOUND = 7;

unsigned long lastBeep = 0;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  strip.begin();
}

void loop() {
  long distance = readDistance();
  showPixels(distance);
  beep(distance);
  delay(30);
}

// The pause is 100 ms at 10 cm and 900 ms at 100 cm.
void beep(long distance) {
  long pause = max(100, map(distance, 10, 100, 100, 900));
  if (distance < 100 && millis() - lastBeep > pause) {
    lastBeep = millis();
    tone(SOUND, 1000, 50);
  }
}
` +
              PIXELS +
              PING
          )
      },
      {
        id: 'stop',
        title: 'Stop!',
        text: [
          'Below 10 cm the buzzer makes one steady sound, and all pixels are red.',
          'Use a second limit, 12 cm, to end this state. Then the sound does not jump.'
        ],
        see: 'Set 6 cm. You hear a steady sound, and the full strip is red.',
        because: 'A state with two limits stays calm, also when the measured value moves a little.',
        hint: 'bool stop = false;   // above setup()\n\nif (distance < 10) stop = true;\nif (distance > 12) stop = false;\nif (stop) tone(SOUND, 1000);',
        run: true,
        keeps: ['beep', FEW_PIXELS],
        runMs: 8000,
        do: [
          [300, 'set', 'SONAR1', 'cm', 40],
          [2500, 'set', 'SONAR1', 'cm', 6],
          [5000, 'set', 'SONAR1', 'cm', 40]
        ],
        check: h => {
          const cm = far(h),
            px = cm === null ? null : strip(h);
          if (!px) return false;
          const z = h.at('buzzer', 7);
          if (!z) return h.fail('Connect a buzzer to pin 7.');
          const on = h.st(z).f > 30,
            red = px.every(c => c[0] > 40 && c[0] > c[1] * 2);
          if (h.held('on', cm < 9 && on && red) > 900) h.mark('stop');
          if (cm < 9 && !h.has('stop')) return h.fail('The sound must be steady, and all 8 pixels must be red.');
          if (!h.has('stop')) return h.fail('Set 6 cm.');
          return (
            (h.stable('cm', cm, 800) > 15 && !on && !red) || h.fail('Now set 40 cm. The short beeps must be back.')
          );
        },
        sol: () =>
          park(
            3,
            NEO +
              PINS +
              C`const int SOUND = 7;

unsigned long lastBeep = 0;
bool stop = false;

void setup() {
  pinMode(TRIG, OUTPUT);
  pinMode(ECHO, INPUT);
  strip.begin();
}

void loop() {
  long distance = readDistance();
  if (distance < 10) stop = true;    // two limits: the state stays calm
  if (distance > 12) {
    if (stop) noTone(SOUND);
    stop = false;
  }

  if (stop) {
    strip.fill(strip.Color(150, 0, 0));
    strip.show();
    tone(SOUND, 1000);
  } else {
    showPixels(distance);
    beep(distance);
  }
  delay(30);
}

// The pause is 100 ms at 10 cm and 900 ms at 100 cm.
void beep(long distance) {
  long pause = max(100, map(distance, 10, 100, 100, 900));
  if (distance < 100 && millis() - lastBeep > pause) {
    lastBeep = millis();
    tone(SOUND, 1000, 50);
  }
}
` +
              PIXELS +
              PING
          )
      }
    ],
    better: [
      'Add a button that switches the sound off.',
      'Measure three times and use the middle value. Then one wrong echo does no harm.',
      'Put the sensor on the robot car. The car stops before it touches the wall.'
    ],
    wrap: [
      'map() connects a measured range to an output range.',
      'Light and sound can use the same value at the same time.'
    ],
    real: ['Soft material, such as a curtain, gives a weak echo. Test the sensor with a box first.']
  });

  // ---------------------------------------------------------------- Safe with a code
  const safe = (n, code) => {
    const b = lcd(mk().power().put('pot', 'POT1', 'e3').toGnd('a3').wire('A0', 'a5').to5V('a7'));
    if (n > 1) button(b, 'BTN1', '2', 11);
    if (n > 2)
      b.at('servo', 'SERVO1', X, 36)
        .wire('bn24', 'SERVO1.GND', '#6b4a2f', [
          [31.6, 18.6],
          [31.6, 39],
          [X, 39]
        ])
        .wire('bp22', 'SERVO1.VCC', RED, [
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
    if (n > 3) b.put('buzzer', 'BZ1', 'e17').wire('6', 'a17').toGnd('a20');
    return b.done(code);
  };
  // Turns the knob to each digit and presses the button.
  const dial = (t, digits) =>
    digits.flatMap((d, i) => [
      [t + i * 700, 'set', 'POT1', 'pos', (d + 0.5) / 9],
      [t + i * 700 + 350, 'press', 'BTN1'],
      [t + i * 700 + 500, 'release', 'BTN1']
    ]);
  const DIGIT = C`

// The knob gives a digit from 0 to 9.
int readDigit() {
  return map(analogRead(A0), 0, 1023, 0, 9);
}

void showDigit() {
  lcd.setCursor(0, 0);
  lcd.print("Number: ");
  lcd.print(readDigit());
}
`;
  const PRESS1 = C`

// True one time for each press.
bool newPress() {
  bool now = digitalRead(BUTTON);
  bool start = now == LOW && last == HIGH;
  if (now != last) delay(20);   // The button bounces. Wait a short time.
  last = now;
  return start;
}
`;
  const digit = h => {
    if (!h.at('pot', 'A0', ['W'])) return h.fail('Connect the center leg of a potentiometer to A0.') || null;
    if (!h.parts('lcd').length) return h.fail('Add an LCD.') || null;
    const n = num(row(h, 0));
    return Number.isNaN(n) ? h.fail('Show the number in the first row of the LCD.') || null : n;
  };
  const presses = h => {
    const b = h.at('button', 2);
    return b ? rises(h, 'b', !!h.st(b).down).length : h.fail('Connect a push button to pin 2.') || null;
  };
  project({
    id: 'b-safe',
    level: 2,
    title: 'Safe with a code',
    make: 'Turn the knob to three secret numbers. The correct code opens the lock.',
    made: 'a safe with a code and an alarm',
    idea: 'A state machine that counts wrong tries.',
    hours: 2.5,
    needs: ['L06', 'L13', 'L16', 'L19'],
    words: ['state', 'array', 'servo'],
    start: () =>
      mk().done(C`
// Stage 1: a knob on A0 selects a number from 0 to 9. An LCD shows it.
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'digit',
        title: 'Select a number',
        text: [
          'Connect a potentiometer to A0 and an LCD.',
          'Show a number from 0 to 9 in the first row. The knob selects the number.'
        ],
        see: 'Turn the knob from one end to the other. The LCD counts from 0 to 9.',
        because: 'map() divides the range of the knob into ten steps.',
        hint: 'int digit = map(analogRead(A0), 0, 1023, 0, 9);\nlcd.setCursor(0, 0);\nlcd.print("Number: ");\nlcd.print(digit);',
        run: true,
        runMs: 6000,
        do: [
          [600, 'set', 'POT1', 'pos', 0],
          [2000, 'set', 'POT1', 'pos', 0.5],
          [3500, 'set', 'POT1', 'pos', 1]
        ],
        check: h => {
          const n = digit(h);
          if (n === null) return false;
          const p = h.at('pot', 'A0').props.pos;
          if (h.stable('p', p, 500) !== null) {
            if (p < 0.05 && n === 0) h.mark('lo');
            if (p > 0.95 && n === 9) h.mark('hi');
          }
          if (!h.has('lo')) return h.fail('Turn the knob to the left end. The LCD must show 0.');
          return h.has('hi') || h.fail('Turn the knob to the right end. The LCD must show 9.');
        },
        sol: () =>
          safe(
            1,
            LCD +
              '\n' +
              LCDOBJ +
              C`

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  showDigit();
  delay(50);
}
` +
              DIGIT
          )
      },
      {
        id: 'enter',
        title: 'Enter three numbers',
        text: [
          'Add a push button on pin 2. Each press puts the present number into an array.',
          'Show the entered numbers in the second row of the LCD, for example "3 7 1".',
          'After three numbers, wait for a short time. Then start again.'
        ],
        see: 'Turn, press, turn, press, turn, press. The second row shows your three numbers.',
        because: 'The variable count says how many numbers are in the array. It is also the next free place.',
        hint: 'int entered[3];   // above setup()\nint count = 0;\n\nif (newPress()) {\n  entered[count] = readDigit();\n  count++;\n}',
        run: true,
        runMs: 6000,
        do: dial(400, [3, 7, 1]),
        check: h => {
          const n = digit(h),
            k = n === null ? null : presses(h);
          if (k === null) return false;
          const d = h.data;
          d.list = d.list || [];
          if (k > d.list.length) d.list.push(n);
          const shown = (row(h, 1).match(/\d/g) || []).join('');
          if (k < 3) return h.fail(`You entered ${k} of 3 numbers.`);
          return (
            shown === d.list.slice(-3).join('') ||
            h.fail('The second row must show the three numbers in the same order.')
          );
        },
        sol: () =>
          safe(
            2,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int BUTTON = 2;

int entered[3];
int count = 0;
bool last = HIGH;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  lcd.init();
  lcd.backlight();
}

void loop() {
  showDigit();
  if (newPress()) {
    entered[count] = readDigit();
    lcd.setCursor(count * 2, 1);
    lcd.print(entered[count]);
    count++;
  }
  if (count == 3) {
    delay(1500);
    lcd.setCursor(0, 1);
    lcd.print("                ");
    count = 0;
  }
  delay(20);
}
` +
              DIGIT +
              PRESS1
          )
      },
      {
        id: 'open',
        title: 'Open the lock',
        text: [
          'Add a servo motor on pin 9. It is the lock: 0 degrees is closed, 90 degrees is open.',
          'Compare the three numbers with your secret code 3 7 1.',
          'The correct code opens the lock for three seconds. A wrong code does not open it.'
        ],
        see: 'Enter 1 1 1: the lock stays closed. Enter 3 7 1: the lock opens.',
        because: 'The loop compares each place of the two arrays. One difference is enough for a wrong code.',
        hint: 'bool good = true;\nfor (int i = 0; i < 3; i++) {\n  if (entered[i] != CODE[i]) good = false;\n}\nif (good) lock.write(90);',
        run: true,
        runMs: 14000,
        do: [...dial(600, [1, 1, 1]), ...dial(5200, [3, 7, 1])],
        check: h => {
          const n = digit(h),
            k = n === null ? null : presses(h);
          if (k === null) return false;
          const s = h.first('servo');
          if (!s || !h.powered('servo')) return h.fail('Connect a servo motor. Its signal wire goes to pin 9.');
          const d = h.data;
          d.list = d.list || [];
          if (k > d.list.length) {
            d.list.push(n);
            d.t = h.t;
            if (k === 1) d.home = s.angle;
          }
          const three = d.list.slice(-3).join(''),
            moved = d.home !== undefined && Math.abs(s.angle - d.home) > 45;
          if (k && k % 3 === 0 && three !== '371') {
            if (moved) return h.fail('The lock opened with a wrong code.');
            if (h.t - d.t > 1000) h.mark('no');
          }
          if (k && k % 3 === 0 && three === '371' && moved) h.mark('yes');
          if (!h.has('no')) return h.fail('Enter a wrong code, for example 1 1 1. The lock must stay closed.');
          return h.has('yes') || h.fail('Now enter 3 7 1. The lock must open.');
        },
        sol: () =>
          safe(
            3,
            LCD +
              '#include <Servo.h>\n\n' +
              LCDOBJ +
              C`Servo lock;
const int BUTTON = 2;
const int CODE[3] = {3, 7, 1};   // your secret code

int entered[3];
int count = 0;
bool last = HIGH;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  lock.attach(9);
  lock.write(0);
  lcd.init();
  lcd.backlight();
}

void loop() {
  showDigit();
  if (newPress()) {
    entered[count] = readDigit();
    lcd.setCursor(count * 2, 1);
    lcd.print("*");   // Nobody must see the number.
    count++;
  }
  if (count == 3) {
    if (codeIsGood()) openLock();
    else say("Wrong code");
    delay(1000);
    say("");
    count = 0;
  }
  delay(20);
}

bool codeIsGood() {
  for (int i = 0; i < 3; i++) {
    if (entered[i] != CODE[i]) return false;
  }
  return true;
}

void openLock() {
  say("Open");
  lock.write(90);
  delay(3000);
  lock.write(0);
}

// Shows a text in the second row and removes the old text.
void say(const char* text) {
  lcd.setCursor(0, 1);
  lcd.print("                ");
  lcd.setCursor(0, 1);
  lcd.print(text);
}
` +
              DIGIT +
              PRESS1
          )
      },
      {
        id: 'alarm',
        title: 'Three wrong tries',
        text: [
          'Add a buzzer on pin 6. Count the wrong tries.',
          'After three wrong codes the alarm sounds for five seconds. No button works in this time.',
          'Use the states ENTER, OPEN and ALARM. A correct code sets the counter to 0.'
        ],
        see: 'Enter a wrong code three times. The alarm sounds. Then you can try again.',
        because: 'Each state has its own rules. In the state ALARM the sketch does not read the button.',
        hint: 'enum State { ENTER, OPEN, ALARM };\nState state = ENTER;\nint wrong = 0;\n\nwrong++;\nstate = wrong >= 3 ? ALARM : ENTER;',
        run: true,
        keeps: ['digit', 'open'],
        runMs: 24000,
        do: [...dial(600, [1, 1, 1]), ...dial(4400, [2, 2, 2]), ...dial(8200, [5, 5, 5]), ...dial(18500, [3, 7, 1])],
        check: h => {
          const n = digit(h),
            k = n === null ? null : presses(h);
          if (k === null) return false;
          const z = h.at('buzzer', 6),
            s = h.first('servo');
          if (!z) return h.fail('Connect a buzzer to pin 6.');
          if (!s) return h.fail('Your circuit has no servo motor.');
          const d = h.data;
          if (d.home === undefined && k === 1) d.home = s.angle;
          if (h.st(z).f > 30) d.last = h.t;
          // Short beeps count as one alarm if the pause is less than 0.6 s.
          const on = d.last !== undefined && h.t - d.last < 600;
          if (h.held('alarm', on) > 3000) {
            if (k < 9) return h.fail('The alarm must wait for three wrong codes.');
            h.mark('alarm');
          }
          if (!h.has('alarm')) return h.fail(`Enter a wrong code three times. You entered ${k} of 9 numbers.`);
          if (on) return h.fail('The alarm must stop after five seconds.');
          return Math.abs(s.angle - (d.home || 0)) > 45 || h.fail('Now enter the correct code. The lock must open.');
        },
        sol: () =>
          safe(
            4,
            LCD +
              '#include <Servo.h>\n\n' +
              LCDOBJ +
              C`Servo lock;
const int BUTTON = 2;
const int SOUND = 6;
const int CODE[3] = {3, 7, 1};   // your secret code

enum State { ENTER, OPEN, ALARM };
State state = ENTER;
unsigned long since = 0;   // the start time of the state

int entered[3];
int count = 0;
int wrong = 0;
bool last = HIGH;

void setup() {
  pinMode(BUTTON, INPUT_PULLUP);
  lock.attach(9);
  lock.write(0);
  lcd.init();
  lcd.backlight();
}

void loop() {
  unsigned long t = millis() - since;

  switch (state) {
    case ENTER:
      showDigit();
      if (newPress()) addDigit();
      if (count == 3) checkCode();
      break;
    case OPEN:
      if (t > 3000) {
        lock.write(0);
        change(ENTER, "");
      }
      break;
    case ALARM:
      // Two tones, one after the other.
      tone(SOUND, (t / 250) % 2 == 0 ? 900 : 600);
      if (t > 5000) {
        noTone(SOUND);
        wrong = 0;
        change(ENTER, "");
      }
      break;
  }
  delay(20);
}

void addDigit() {
  entered[count] = readDigit();
  lcd.setCursor(count * 2, 1);
  lcd.print("*");
  count++;
}

void checkCode() {
  count = 0;
  bool good = true;
  for (int i = 0; i < 3; i++) {
    if (entered[i] != CODE[i]) good = false;
  }
  if (good) {
    wrong = 0;
    lock.write(90);
    change(OPEN, "Open");
    return;
  }
  wrong++;
  if (wrong >= 3) change(ALARM, "ALARM");
  else {
    change(ENTER, "Wrong code");
    delay(1000);
    say("");
  }
}

void change(State next, const char* text) {
  state = next;
  since = millis();
  say(text);
}

// Shows a text in the second row and removes the old text.
void say(const char* text) {
  lcd.setCursor(0, 1);
  lcd.print("                ");
  lcd.setCursor(0, 1);
  lcd.print(text);
}
` +
              DIGIT +
              PRESS1
          )
      }
    ],
    better: [
      'Keep the code in the EEPROM. Let the owner change it with a long press.',
      'Show a small lock on the LCD with createChar().',
      'Make the alarm longer after each group of wrong tries.'
    ],
    wrap: ['A state machine makes the rules of a machine clear.', 'A counter remembers what happened before.'],
    real: ['Push the arm of the servo motor on at 0 degrees. Then test the lock with no door first.']
  });

  // ---------------------------------------------------------------- Alarm clock
  const clock = (n, code) => {
    const b = lcd(mk().power());
    if (n > 1) {
      button(b, 'BTN1', '2', 3);
      button(b, 'BTN2', '3', 8);
    }
    if (n > 2) button(b, 'BTN3', '4', 13);
    if (n > 3) b.put('buzzer', 'BZ1', 'e20').wire('6', 'a20').toGnd('a23');
    return b.done(code);
  };
  const TWO = C`

// Two digits: 7 shows as 07.
void two(int n) {
  if (n < 10) lcd.print("0");
  lcd.print(n);
}
`;
  const TICK = C`

// One second is over: count the time.
void countTime() {
  if (millis() - lastSecond < 1000) return;
  lastSecond += 1000;   // Add 1000. Do not use millis() here, or the clock gets slow.
  seconds++;
  if (seconds == 60) {
    seconds = 0;
    minutes++;
  }
  if (minutes == 60) {
    minutes = 0;
    hours++;
  }
  if (hours == 24) hours = 0;
}
`;
  const time = (h, r) => {
    if (!h.parts('lcd').length) return h.fail('Add an LCD.') || null;
    const m = /(\d{1,2}):(\d{2})(?::(\d{2}))?/.exec(row(h, r));
    return m ? { h: +m[1], m: +m[2], s: m[3] === undefined ? null : +m[3] } : null;
  };
  const secs = t => t.h * 3600 + t.m * 60 + (t.s || 0);
  project({
    id: 'b-clock',
    level: 2,
    title: 'Alarm clock',
    make: 'A clock that you can set. At the alarm time it plays a melody.',
    made: 'an alarm clock with three buttons',
    idea: 'Count the time with millis() and make a menu with buttons.',
    hours: 3,
    needs: ['L12', 'L16', 'L17', 'L18'],
    words: ['ms', 'array', 'function'],
    start: () =>
      mk().done(C`
// Stage 1: an LCD shows the time as 12:00:00. The seconds count up.
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

int hours = 12;
int minutes = 0;
int seconds = 0;

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'count',
        title: 'Count the time',
        text: [
          'Show the time in the first row of the LCD, for example 12:00:07.',
          'Add one second each 1000 ms. Use millis() and no long delay().'
        ],
        see: 'The seconds count up. After 59 seconds the minutes go up by one.',
        because: 'lastSecond += 1000 keeps the exact rhythm. A small wait in the loop does not make the clock slow.',
        hint: 'if (millis() - lastSecond >= 1000) {\n  lastSecond += 1000;\n  seconds++;\n}',
        run: true,
        runMs: 9000,
        check: h => {
          const t = time(h, 0);
          if (!t || t.s === null) return h.fail('Show the time as 12:00:07 in the first row.');
          const d = h.data;
          if (h.t < 1500) return h.fail('Wait some seconds.');
          if (d.t0 === undefined) {
            d.t0 = h.t;
            d.s0 = secs(t);
          }
          const real = (h.t - d.t0) / 1000,
            shown = secs(t) - d.s0;
          if (real > 2 && Math.abs(real - shown) > 1.6)
            return h.fail('The clock does not count one second each 1000 ms.');
          return real > 5;
        },
        sol: () =>
          clock(
            1,
            LCD +
              '\n' +
              LCDOBJ +
              C`

int hours = 12;
int minutes = 0;
int seconds = 0;
unsigned long lastSecond = 0;

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  countTime();
  showTime();
  delay(50);
}

void showTime() {
  lcd.setCursor(0, 0);
  two(hours);
  lcd.print(":");
  two(minutes);
  lcd.print(":");
  two(seconds);
}
` +
              TWO +
              TICK
          )
      },
      {
        id: 'set',
        title: 'Set the time',
        text: [
          'Add two push buttons. Pin 2 adds one hour, and pin 3 adds one minute.',
          'After 23 comes 0. After 59 comes 0.'
        ],
        see: 'Press the left button. The hour goes up by one for each press.',
        because: 'The % sign gives the rest of a division. (23 + 1) % 24 is 0, so the hour starts again.',
        hint: 'if (newPress(0)) hours = (hours + 1) % 24;\nif (newPress(1)) minutes = (minutes + 1) % 60;',
        run: true,
        runMs: 9000,
        do: [
          [1000, 'press', 'BTN1'],
          [1200, 'release', 'BTN1'],
          [2000, 'press', 'BTN2'],
          [2200, 'release', 'BTN2'],
          [3000, 'press', 'BTN2'],
          [3200, 'release', 'BTN2']
        ],
        check: h => {
          const t = time(h, 0);
          if (!t) return h.fail('Show the time in the first row.');
          const a = h.at('button', 2),
            b = h.at('button', 3);
          if (!a || !b) return h.fail('Connect push buttons to pin 2 and to pin 3.');
          const na = rises(h, 'a', !!h.st(a).down).length,
            nb = rises(h, 'b', !!h.st(b).down).length,
            d = h.data;
          if (d.from === undefined) d.from = { ...t };
          if (h.stable('n', na * 100 + nb, 400) === null) return h.fail('Press the two buttons.');
          const hh = (t.h - d.from.h + 24) % 24,
            mm = (t.m - d.from.m + 60) % 60;
          if (na && hh !== na % 24) return h.fail('One press on pin 2 must add one hour.');
          if (nb && (mm < nb || mm > nb + 1)) return h.fail('One press on pin 3 must add one minute.');
          return (na > 0 && nb > 1) || h.fail('Press the hour button one time and the minute button two times.');
        },
        sol: () =>
          clock(
            2,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int BUTTON[2] = {2, 3};   // hours, minutes

int hours = 12;
int minutes = 0;
int seconds = 0;
unsigned long lastSecond = 0;
bool last[2] = {HIGH, HIGH};

void setup() {
  for (int i = 0; i < 2; i++) pinMode(BUTTON[i], INPUT_PULLUP);
  lcd.init();
  lcd.backlight();
}

void loop() {
  countTime();
  if (newPress(0)) hours = (hours + 1) % 24;
  if (newPress(1)) minutes = (minutes + 1) % 60;
  showTime();
  delay(20);
}

void showTime() {
  lcd.setCursor(0, 0);
  two(hours);
  lcd.print(":");
  two(minutes);
  lcd.print(":");
  two(seconds);
}
` +
              NEWPRESS +
              TWO +
              TICK
          )
      },
      {
        id: 'alarm',
        title: 'Set the alarm',
        text: [
          'Show the alarm time in the second row, for example "Alarm 07:00".',
          'Add a button on pin 4. It changes between two modes: set the time or set the alarm.',
          'In the alarm mode, the two other buttons change the alarm time only.'
        ],
        see: 'Press the button on pin 4. Now the hour button changes the second row.',
        because: 'The same buttons do two different things. The variable mode decides which one.',
        hint: 'bool setAlarm = false;   // above setup()\n\nif (newPress(2)) setAlarm = !setAlarm;\nif (newPress(0)) {\n  if (setAlarm) alarmHours = (alarmHours + 1) % 24;\n  else hours = (hours + 1) % 24;\n}',
        run: true,
        runMs: 9000,
        do: [
          [1000, 'press', 'BTN3'],
          [1200, 'release', 'BTN3'],
          [2000, 'press', 'BTN1'],
          [2200, 'release', 'BTN1'],
          [3000, 'press', 'BTN2'],
          [3200, 'release', 'BTN2']
        ],
        check: h => {
          const t = time(h, 0),
            q = time(h, 1);
          if (!t || !q) return h.fail('Show the time in row 1 and the alarm time in row 2.');
          const [a, b, c] = [2, 3, 4].map(p => h.at('button', p));
          if (!a || !b || !c) return h.fail('Connect push buttons to the pins 2, 3 and 4.');
          const n = rises(h, 'c', !!h.st(c).down).length,
            d = h.data;
          if (n !== d.n) {
            d.n = n;
            d.t = { ...t };
            d.q = { ...q };
            d.a = rises(h, 'a', !!h.st(a).down).length;
            d.b = rises(h, 'b', !!h.st(b).down).length;
          }
          const na = rises(h, 'a', !!h.st(a).down).length - d.a,
            nb = rises(h, 'b', !!h.st(b).down).length - d.b;
          if (!n) return h.fail('Press the button on pin 4 to set the alarm.');
          if (!na || !nb || h.stable('k', na * 100 + nb, 400) === null)
            return h.fail('Press the hour button and the minute button.');
          if (t.h !== d.t.h) return h.fail('In the alarm mode the hour of the clock must not change.');
          return (
            ((q.h - d.q.h + 24) % 24 === na && (q.m - d.q.m + 60) % 60 === nb) ||
            h.fail('In the alarm mode each press must change the second row by one.')
          );
        },
        sol: () =>
          clock(
            3,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int BUTTON[3] = {2, 3, 4};   // hours, minutes, mode

int hours = 12;
int minutes = 0;
int seconds = 0;
int alarmHours = 7;
int alarmMinutes = 0;
bool setAlarm = false;
unsigned long lastSecond = 0;
bool last[3] = {HIGH, HIGH, HIGH};

void setup() {
  for (int i = 0; i < 3; i++) pinMode(BUTTON[i], INPUT_PULLUP);
  lcd.init();
  lcd.backlight();
}

void loop() {
  countTime();
  if (newPress(2)) setAlarm = !setAlarm;
  if (newPress(0)) addHour();
  if (newPress(1)) addMinute();
  showTime();
  delay(20);
}

void addHour() {
  if (setAlarm) alarmHours = (alarmHours + 1) % 24;
  else hours = (hours + 1) % 24;
}

void addMinute() {
  if (setAlarm) alarmMinutes = (alarmMinutes + 1) % 60;
  else minutes = (minutes + 1) % 60;
}

void showTime() {
  lcd.setCursor(0, 0);
  two(hours);
  lcd.print(":");
  two(minutes);
  lcd.print(":");
  two(seconds);

  lcd.setCursor(0, 1);
  lcd.print("Alarm ");
  two(alarmHours);
  lcd.print(":");
  two(alarmMinutes);
  lcd.print(setAlarm ? " <" : "  ");   // The mark shows what you set now.
}
` +
              NEWPRESS +
              TWO +
              TICK
          )
      },
      {
        id: 'ring',
        title: 'Ring at the alarm time',
        text: [
          'Add a buzzer on pin 6. At the alarm time it plays a melody again and again.',
          'Each button stops the melody. The clock must count on while the melody plays.',
          'For a fast test, start the clock at 6:59:55.'
        ],
        see: 'At 7:00 the melody starts. Press a button, and it stops.',
        because: 'The melody is an array, and millis() selects the note. So the melody never stops the clock.',
        hint: 'if (hours == alarmHours && minutes == alarmMinutes && seconds == 0) ringing = true;\n\nint i = (millis() / 250) % 4;\nif (ringing) tone(SOUND, MELODY[i]);',
        run: true,
        keeps: ['count', 'set', 'alarm'],
        runMs: 16000,
        do: [
          [10000, 'press', 'BTN1'],
          [10200, 'release', 'BTN1']
        ],
        check: h => {
          const t = time(h, 0),
            q = time(h, 1);
          if (!t || !q) return h.fail('Show the time in row 1 and the alarm time in row 2.');
          const z = h.at('buzzer', 6);
          if (!z) return h.fail('Connect a buzzer to pin 6.');
          const f = Math.round(h.st(z).f / 10),
            now = t.h === q.h && t.m === q.m,
            d = h.data,
            press = [2, 3, 4].some(p => h.at('button', p) && h.st(h.at('button', p)).down);
          if (f && !now && !h.has('ring')) return h.fail('The melody must not play before the alarm time.');
          if (f && now) {
            d.notes = d.notes || new Set();
            d.notes.add(f);
            if (d.sec === undefined) d.sec = secs(t);
            if (d.notes.size >= 2 && secs(t) - d.sec >= 2) h.mark('ring');
          }
          if (!h.has('ring')) return h.fail('Wait for the alarm time. The melody must have two or more notes.');
          if (press) h.mark('press');
          if (!h.has('press')) return h.fail('Press a button to stop the melody.');
          return h.held('quiet', !f) > 1500 || h.fail('The melody must stop after the press.');
        },
        sol: () =>
          clock(
            4,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int BUTTON[3] = {2, 3, 4};   // hours, minutes, mode
const int SOUND = 6;
const int MELODY[4] = {523, 659, 784, 659};

int hours = 6;
int minutes = 59;
int seconds = 55;
int alarmHours = 7;
int alarmMinutes = 0;
bool setAlarm = false;
bool ringing = false;
unsigned long lastSecond = 0;
bool last[3] = {HIGH, HIGH, HIGH};

void setup() {
  for (int i = 0; i < 3; i++) pinMode(BUTTON[i], INPUT_PULLUP);
  lcd.init();
  lcd.backlight();
}

void loop() {
  countTime();
  if (hours == alarmHours && minutes == alarmMinutes && seconds == 0 && !setAlarm) ringing = true;

  bool h = newPress(0);
  bool m = newPress(1);
  bool mode = newPress(2);
  if (ringing) {
    if (h || m || mode) {   // Each button stops the melody.
      ringing = false;
      noTone(SOUND);
      delay(1000);          // The second 0 is over now.
    } else {
      tone(SOUND, MELODY[(millis() / 250) % 4]);
    }
  } else {
    if (mode) setAlarm = !setAlarm;
    if (h) addHour();
    if (m) addMinute();
  }
  showTime();
  delay(20);
}

void addHour() {
  if (setAlarm) alarmHours = (alarmHours + 1) % 24;
  else hours = (hours + 1) % 24;
}

void addMinute() {
  if (setAlarm) alarmMinutes = (alarmMinutes + 1) % 60;
  else minutes = (minutes + 1) % 60;
}

void showTime() {
  lcd.setCursor(0, 0);
  two(hours);
  lcd.print(":");
  two(minutes);
  lcd.print(":");
  two(seconds);

  lcd.setCursor(0, 1);
  lcd.print("Alarm ");
  two(alarmHours);
  lcd.print(":");
  two(alarmMinutes);
  lcd.print(setAlarm ? " <" : "  ");   // The mark shows what you set now.
}
` +
              NEWPRESS +
              TWO +
              TICK
          )
      }
    ],
    better: [
      'Add a snooze: the melody comes back after five minutes.',
      'Hold a button to change the time fast.',
      'Keep the alarm time in the EEPROM.'
    ],
    wrap: ['millis() is the clock of your sketch.', 'A mode lets three buttons do many things.'],
    real: ['The clock of an Uno can be wrong by some seconds each day. A clock module, such as the DS3231, is exact.']
  });

  // ---------------------------------------------------------------- Smart fan
  const fan = (n, code) => {
    const b = lcd(mk().power().put('tmp36', 'TMP1', 'e23').to5V('a23').wire('A1', 'a24').toGnd('a25'));
    if (n > 1) b.put('pot', 'POT1', 'e1').toGnd('a1').wire('A0', 'a3').to5V('a5');
    if (n > 2)
      b.put('npn', 'Q1', 'e12')
        .put('resistor', 'R1', 'c9', { ohms: 1000 })
        .put('diode', 'D1', 'd14')
        .at('motor', 'M1', X, 36)
        .at('battery', 'BAT1', 50, 36)
        .wire('5', 'a9', '#8a55c4')
        .toGnd('a12')
        .wire('b18', 'BAT1.P', RED, [
          [18, 19.2],
          [31, 19.2],
          [31, 41],
          [50, 41]
        ])
        .wire('bn21', 'BAT1.N', BLACK, [
          [31.8, 18.6],
          [31.8, 40.2],
          [51, 40.2]
        ])
        .wire('a18', 'M1.A', RED, [
          [18, 20],
          [32.6, 20],
          [32.6, 39.4],
          [X, 39.4]
        ])
        .wire('a14', 'M1.B', '#3c9a45', [
          [14, 20.8],
          [33.4, 20.8],
          [33.4, 38.6],
          [X + 1, 38.6]
        ]);
    return b.done(code);
  };
  const TEMP = C`

// Gives the temperature in degrees Celsius.
float readTemperature() {
  float volts = analogRead(A1) * 5.0 / 1024;
  return (volts - 0.5) * 100;
}
`;
  const heat = h => {
    const p = h.at('tmp36', 'A1', ['OUT']);
    if (!p) return h.fail('Connect the center leg of the temperature sensor to A1.') || null;
    if (!h.parts('lcd').length) return h.fail('Add an LCD.') || null;
    return +p.props.temp;
  };
  const rpm = h => {
    const m = h.first('motor');
    if (!m) return h.fail('Add the motor with its transistor, diode and battery.') || null;
    const p = h.sim.problems().find(q => q.code === 'P_NO_FLYBACK');
    return p ? h.fail(p.message) || null : Math.abs(m.rpm);
  };
  project({
    id: 'b-fan',
    level: 2,
    title: 'Smart fan',
    make: 'You set a temperature with a knob. The fan starts when the room is warmer.',
    made: 'a fan that controls itself',
    idea: 'A controller: measure, compare with the target, and act.',
    hours: 2.5,
    needs: ['L08', 'L10', 'L14', 'L16'],
    words: ['transistor', 'diode', 'pwm'],
    start: () =>
      mk().done(C`
// Stage 1: a temperature sensor on A1. An LCD shows the temperature.
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'show',
        title: 'Show the temperature',
        text: [
          'Connect the temperature sensor TMP36 to A1 and add an LCD.',
          'Show the temperature in the first row, for example "Room: 24.0 C".'
        ],
        see: 'Move the slider of the sensor. The LCD follows it.',
        because: 'The sensor gives 0.5 V at 0 °C and 0.01 V more for each degree.',
        hint: 'float volts = analogRead(A1) * 5.0 / 1024;\nfloat temperature = (volts - 0.5) * 100;',
        run: true,
        runMs: 5000,
        do: [
          [500, 'set', 'TMP1', 'temp', 18],
          [2500, 'set', 'TMP1', 'temp', 31]
        ],
        check: h => {
          const t = heat(h);
          if (t === null) return false;
          const n = num(row(h, 0));
          if (Number.isNaN(n)) return h.fail('Show the temperature in the first row of the LCD.');
          if (h.stable('t', t, 1000) !== null && Math.abs(n - t) < 1) h.mark(t < 22 ? 'cold' : t > 28 ? 'warm' : 'mid');
          return h.has('cold', 'warm') || h.fail('Test a temperature below 22 °C and one above 28 °C.');
        },
        sol: () =>
          fan(
            1,
            LCD +
              '\n' +
              LCDOBJ +
              C`

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  lcd.setCursor(0, 0);
  lcd.print("Room: ");
  lcd.print(readTemperature(), 1);
  lcd.print(" C  ");
  delay(300);
}
` +
              TEMP
          )
      },
      {
        id: 'target',
        title: 'Set the target',
        text: [
          'Add a potentiometer on A0. It sets the target from 15 to 35 degrees.',
          'Show the target in the second row, for example "Set: 25 C".'
        ],
        see: 'Turn the knob. The second row counts from 15 to 35.',
        because: 'The person sets the target. The sensor gives the present value. A controller compares the two.',
        hint: 'int target = map(analogRead(A0), 0, 1023, 15, 35);',
        run: true,
        runMs: 5000,
        do: [
          [500, 'set', 'POT1', 'pos', 0],
          [2500, 'set', 'POT1', 'pos', 1]
        ],
        check: h => {
          if (heat(h) === null) return false;
          const p = h.at('pot', 'A0', ['W']);
          if (!p) return h.fail('Connect the center leg of a potentiometer to A0.');
          const n = num(row(h, 1)),
            v = h.stable('p', p.props.pos, 700);
          if (Number.isNaN(n)) return h.fail('Show the target in the second row of the LCD.');
          if (v !== null && v < 0.05 && n === 15) h.mark('lo');
          if (v !== null && v > 0.95 && n === 35) h.mark('hi');
          if (!h.has('lo')) return h.fail('Turn the knob to the left end. The LCD must show 15.');
          return h.has('hi') || h.fail('Turn the knob to the right end. The LCD must show 35.');
        },
        sol: () =>
          fan(
            2,
            LCD +
              '\n' +
              LCDOBJ +
              C`

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  float room = readTemperature();
  int target = map(analogRead(A0), 0, 1023, 15, 35);

  lcd.setCursor(0, 0);
  lcd.print("Room: ");
  lcd.print(room, 1);
  lcd.print(" C  ");
  lcd.setCursor(0, 1);
  lcd.print("Set:  ");
  lcd.print(target);
  lcd.print(" C  ");
  delay(200);
}
` +
              TEMP
          )
      },
      {
        id: 'switch',
        title: 'Switch the fan',
        text: [
          'Add the motor circuit of lesson 14: motor, transistor, 1 kΩ resistor, diode and battery. Use pin 5.',
          'The fan starts at one degree above the target. It stops at one degree below the target.'
        ],
        see: 'Make the room warm with the slider. The fan starts. Make it cold, and the fan stops.',
        because: 'Between the two limits the fan keeps its state. So it does not start and stop all the time.',
        hint: 'bool on = false;   // above setup()\n\nif (room > target + 1) on = true;\nif (room < target - 1) on = false;\ndigitalWrite(FAN, on);',
        run: true,
        runMs: 12000,
        do: [
          [100, 'set', 'POT1', 'pos', 0.53],
          [200, 'set', 'TMP1', 'temp', 20],
          [2500, 'set', 'TMP1', 'temp', 30],
          [5000, 'set', 'TMP1', 'temp', 25],
          [7500, 'set', 'TMP1', 'temp', 20]
        ],
        check: h => {
          const t = heat(h),
            r = t === null ? null : rpm(h);
          if (r === null || !h.noErrors()) return false;
          const set = num(row(h, 1)),
            q = h.stable('t', t, 1500);
          if (Number.isNaN(set)) return h.fail('Show the target in the second row of the LCD.');
          if (q !== null) {
            if (t < set - 2 && r < 100) h.mark(h.has('on') ? 'off2' : 'off');
            if (t > set + 2 && r > 500) h.mark('on');
            if (t > set + 2 && r < 100) return h.fail('The room is too warm, but the fan does not turn.');
            if (t < set - 2 && r > 500) return h.fail('The room is cold, but the fan turns.');
            if (Math.abs(t - set) < 0.8 && h.has('on') && !h.has('off2') && r > 500) h.mark('mid');
          }
          if (!h.has('on')) return h.fail('Set the room three degrees above the target.');
          if (!h.has('mid')) return h.fail('Now set the room to the target. The fan must still turn.');
          return h.has('off2') || h.fail('Set the room three degrees below the target. The fan must stop.');
        },
        sol: () =>
          fan(
            3,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int FAN = 5;

bool on = false;

void setup() {
  pinMode(FAN, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  float room = readTemperature();
  int target = map(analogRead(A0), 0, 1023, 15, 35);

  if (room > target + 1) on = true;     // two limits: the fan stays calm
  if (room < target - 1) on = false;
  digitalWrite(FAN, on);

  lcd.setCursor(0, 0);
  lcd.print("Room: ");
  lcd.print(room, 1);
  lcd.print(" C  ");
  lcd.setCursor(0, 1);
  lcd.print("Set:  ");
  lcd.print(target);
  lcd.print(on ? " C  FAN" : " C     ");
  delay(200);
}
` +
              TEMP
          )
      },
      {
        id: 'speed',
        title: 'Slow or fast',
        text: [
          'Control the speed with PWM. A small difference gives a slow fan.',
          'Ten degrees above the target gives full speed.',
          'A motor needs a minimum value to start. Use 90 or more.'
        ],
        see: 'Two degrees too warm: the fan turns slowly. Ten degrees too warm: it turns fast.',
        because: 'The output gets larger with the error. This is called proportional control.',
        hint: 'int speed = constrain(map((room - target) * 10, 10, 100, 90, 255), 90, 255);\nanalogWrite(FAN, on ? speed : 0);',
        run: true,
        keeps: ['show', 'target', 'switch'],
        runMs: 9000,
        do: [
          [100, 'set', 'POT1', 'pos', 0.53],
          [200, 'set', 'TMP1', 'temp', 27.5],
          [4500, 'set', 'TMP1', 'temp', 38]
        ],
        check: h => {
          const t = heat(h),
            r = t === null ? null : rpm(h);
          if (r === null || !h.noErrors()) return false;
          const set = num(row(h, 1)),
            e = t - set,
            q = h.stable('t', t, 2500);
          if (Number.isNaN(set)) return h.fail('Show the target in the second row of the LCD.');
          if (q !== null && e > 1.5 && e < 4 && r > 200) h.data.slow = r;
          if (q !== null && e > 9 && r > 200) h.data.fast = r;
          const { slow, fast } = h.data;
          if (!slow) return h.fail('Set the room two or three degrees above the target. The fan must turn slowly.');
          if (!fast) return h.fail('Set the room ten degrees or more above the target.');
          return fast > slow * 1.2 || h.fail('The fan must turn much faster in a very warm room.');
        },
        sol: () =>
          fan(
            3,
            LCD +
              '\n' +
              LCDOBJ +
              C`const int FAN = 5;

bool on = false;

void setup() {
  pinMode(FAN, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  float room = readTemperature();
  int target = map(analogRead(A0), 0, 1023, 15, 35);
  float error = room - target;

  if (error > 1) on = true;     // two limits: the fan stays calm
  if (error < -1) on = false;

  // 1 degree gives 90, and 10 degrees give 255.
  int speed = constrain(map(error * 10, 10, 100, 90, 255), 90, 255);
  analogWrite(FAN, on ? speed : 0);

  lcd.setCursor(0, 0);
  lcd.print("Room: ");
  lcd.print(room, 1);
  lcd.print(" C  ");
  lcd.setCursor(0, 1);
  lcd.print("Set:  ");
  lcd.print(target);
  lcd.print(on ? " C  FAN" : " C     ");
  delay(200);
}
` +
              TEMP
          )
      }
    ],
    better: [
      'Add a motion sensor. The fan turns only if a person is in the room.',
      'Draw the temperature and the speed in the Plotter tab.',
      'Add a button for full speed for one minute.'
    ],
    wrap: ['A controller compares the present value with the target.', 'A larger error can give a stronger action.'],
    real: ['Never connect the motor directly to a pin. Set the diode with its stripe to the battery +.']
  });
})();
