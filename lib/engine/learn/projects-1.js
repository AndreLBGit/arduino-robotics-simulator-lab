// The large projects of level 1 (Maker), and the tools that all projects use.
import AS from '../../as.js';

(function () {
  const { mk, project } = AS,
    X = 36, // place for parts at the right side of the Uno
    BLACK = '#2b2f33',
    RED = '#d5342b';
  // A sketch as a template: the first line break goes away.
  const C = (s, ...v) => String.raw({ raw: s.raw }, ...v).replace(/^\n/, '');
  // The times (ms) when a condition starts. The check calls it each 20 ms.
  const rises = (h, k, on) => {
    const d = h.data['^' + k] || (h.data['^' + k] = { v: on, t: [] });
    if (on && !d.v) d.t.push(h.t);
    d.v = on;
    return d.t;
  };
  const down = (h, pin) => {
    const p = h.at('button', pin);
    return !!p && !!h.st(p).down;
  };
  // The LCD at the right side, with its four wires. It uses the columns 28 and 30.
  const lcd = b =>
    b
      .at('lcd', 'LCD1', X, 6)
      .wire('a28', 'LCD1.GND', BLACK, [
        [32.4, 14],
        [33, 6]
      ])
      .toGnd('b28')
      .wire('a30', 'LCD1.VCC', RED, [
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
  // A push button over the center line, from a pin to GND. It uses the columns c to c + 2.
  const button = (b, id, pin, c) =>
    b
      .put('button', id, 'f' + c)
      .wire(pin, 'a' + c)
      .toGnd('a' + (c + 2));
  const num = t => {
    const m = /-?\d+(\.\d+)?/.exec(t || '');
    return m ? +m[0] : NaN;
  };
  // The text of one row of the LCD. While the sketch writes a new text, this gives the old text.
  const row = (h, r) => {
    const v = h.stable('row' + r, h.lcdRow(r), 60),
      k = '=row' + r;
    if (v !== null) h.data[k] = v;
    return h.data[k] || '';
  };
  // A player who presses a button 200 ms after the light goes on. order gives the pin of the button for each round.
  const quick = order => (h, m) => {
    const led = h.ledOn(8),
      on = !!led && h.lit(led),
      button = pin => h.at('button', pin)?.id;
    if (on && !m.on) {
      m.round = (m.round || 0) + 1;
      m.press = h.t + 200;
    }
    m.on = on;
    if (m.press && h.t >= m.press) {
      m.id = button(order(m.round));
      h.sim.press(m.id, true);
      m.release = h.t + 150;
      m.press = 0;
    }
    if (m.release && h.t >= m.release) {
      h.sim.press(m.id, false);
      m.release = 0;
    }
  };
  AS.projectKit = { C, X, BLACK, RED, rises, down, lcd, button, num, row };

  // ---------------------------------------------------------------- Reaction game
  const reaction = (n, code) => {
    const b = mk().gnd().led('LED1', '8', 3, 'green');
    if (n > 1) button(b, 'BTN1', '2', 13);
    if (n > 2) button(b, 'BTN2', '3', 19);
    if (n > 3) b.put('buzzer', 'BZ1', 'e25').wire('6', 'a25').toGnd('a28');
    return b.done(code);
  };
  const RX = C`
const int LIGHT = 8;
const int PLAYER1 = 2;
const int PLAYER2 = 3;
const int SOUND = 6;
`;
  // The player (1 or 2) who won the last round: the first press while the light is on. The sketch can switch the light
  // off at once, so the light of the last look counts too.
  const lastWinner = h => {
    const d = h.data,
      led = h.ledOn(8),
      lit = !!led && h.lit(led),
      who = [1, 2].find(i => down(h, i + 1)) || 0;
    if (who && !d.who && (lit || d.lit)) d.winner = who;
    d.who = who;
    d.lit = lit;
    return d.winner;
  };
  // The name of the winner must be correct each time.
  const correctWinner = h => {
    const d = h.data,
      winner = lastWinner(h),
      named = h.lines().filter(t => /winner/i.test(t));
    if (winner && named.length > (d.named || 0)) {
      const player = +(/winner\D*([12])\b/i.exec(named.at(-1))?.[1] || 0),
        score = h.lines().findLast(t => /\d+\s*:\s*\d+/.test(t)),
        [a, b] = score
          ? score
              .match(/(\d+)\s*:\s*(\d+)/)
              .slice(1)
              .map(Number)
          : [0, 0],
        says = player || (a > b ? 1 : 2);
      if (says !== winner) d.wrong = `Player ${winner} won, but the sketch says player ${says}. Click Run again.`;
    }
    d.named = named.length;
    return !d.wrong || h.fail(d.wrong);
  };
  const fullGame = h => {
    if (!h.ledOn(8) || !correctWinner(h)) return false;
    const n = new Set(h.lines().filter(t => /\d+\s*:\s*\d+/.test(t))).size;
    if (n < 3) return h.fail(`The Serial tab shows ${n} different scores. The game needs three or more.`);
    return /winner/i.test(h.sim.serial) || h.fail('Send "Winner" at three points.');
  };
  project({
    id: 'b-reaction',
    level: 1,
    title: 'Reaction game',
    make: 'Two players wait for a light. The faster player gets the point.',
    made: 'a game for two players',
    idea: 'Random numbers and the time in milliseconds.',
    hours: 1,
    needs: ['L03', 'L05', 'L12'],
    words: ['ms', 'button', 'serial'],
    start: () =>
      mk().done(C`
// Stage 1: a green LED on pin 8 goes on after a random time.
const int LIGHT = 8;

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'light',
        title: 'A light after a random time',
        text: [
          'Make a green LED on pin 8 go on after a different time each time.',
          'Use random(1000, 4000) for the wait. Let the LED stay on for one second.'
        ],
        see: 'The LED goes on. You cannot know when it goes on next.',
        because: 'random() gives a different number each time. The noise of an open pin sets the start number.',
        hint: 'randomSeed(analogRead(A5));   // in setup()\n\ndelay(random(1000, 4000));   // in loop()',
        run: true,
        runMs: 20000,
        check: h => {
          const led = h.ledOn(8);
          if (!led) return false;
          const t = rises(h, 'l', h.lit(led));
          if (t.length < 3) return h.fail('The LED must go on three times.');
          return Math.abs(t[2] - t[1] - (t[1] - t[0])) > 60 || h.fail('The wait must be different each time.');
        },
        sol: () =>
          reaction(
            1,
            C`
const int LIGHT = 8;

void setup() {
  pinMode(LIGHT, OUTPUT);
  randomSeed(analogRead(A3));
}

void loop() {
  digitalWrite(LIGHT, LOW);
  delay(random(1000, 4000));
  digitalWrite(LIGHT, HIGH);
  delay(1000);
}
`
          )
      },
      {
        id: 'time',
        title: 'Measure the time',
        text: [
          'Add a push button on pin 2. Measure the time from the light to the press.',
          'Keep the start time with millis(). Then wait for the button.',
          'Send the time to Serial, for example "Time: 231 ms".'
        ],
        see: 'Press the button when the light goes on. The Serial tab shows your time.',
        because: 'millis() counts the time since the start. The difference of two values is the time between them.',
        hint: 'unsigned long start = millis();\nwhile (digitalRead(PLAYER1) == HIGH) {\n  // wait for the press\n}\nunsigned long time = millis() - start;',
        run: true,
        play: quick(() => 2),
        runMs: 12000,
        do: [
          [4600, 'press', 'BTN1'],
          [4750, 'release', 'BTN1']
        ],
        check: h => {
          const led = h.ledOn(8);
          if (!led) return false;
          if (!h.at('button', 2)) return h.fail('Connect a push button to pin 2.');
          const on = rises(h, 'l', h.lit(led)),
            p = rises(h, 'b', down(h, 2));
          if (!on.length) return h.fail('Wait for the light.');
          const last = p[p.length - 1],
            from = on.filter(t => t < last).pop();
          if (!from) return h.fail('Press the button after the light goes on.');
          const n = num(h.lines().pop());
          return Math.abs(n - (last - from)) < 60 || h.fail('Serial must show the time in milliseconds.');
        },
        sol: () =>
          reaction(
            2,
            C`
const int LIGHT = 8;
const int PLAYER1 = 2;

void setup() {
  Serial.begin(9600);
  pinMode(LIGHT, OUTPUT);
  pinMode(PLAYER1, INPUT_PULLUP);
  randomSeed(analogRead(A3));
}

void loop() {
  digitalWrite(LIGHT, LOW);
  delay(random(1000, 4000));
  digitalWrite(LIGHT, HIGH);

  unsigned long start = millis();
  while (digitalRead(PLAYER1) == HIGH) {
    // Wait for the press.
  }
  unsigned long time = millis() - start;

  Serial.print("Time: ");
  Serial.print(time);
  Serial.println(" ms");
  delay(1500);
}
`
          )
      },
      {
        id: 'two',
        title: 'Two players',
        text: [
          'Add a second button on pin 3. The first press wins.',
          'Send "Player 1" or "Player 2" to Serial after each round.',
          'Let each player win one round.'
        ],
        see: 'The Serial tab shows the player who was faster.',
        because: 'The loop waits for the two buttons at the same time. The first LOW ends the wait.',
        hint: 'while (digitalRead(PLAYER1) == HIGH && digitalRead(PLAYER2) == HIGH) {\n}\nint winner = digitalRead(PLAYER1) == LOW ? 1 : 2;',
        run: true,
        play: quick(round => (round % 2 ? 3 : 2)),
        runMs: 16000,
        do: [
          [4600, 'press', 'BTN2'],
          [4750, 'release', 'BTN2'],
          [10800, 'press', 'BTN1'],
          [10950, 'release', 'BTN1']
        ],
        check: h => {
          const led = h.ledOn(8);
          if (!led) return false;
          if (!h.at('button', 2) || !h.at('button', 3)) return h.fail('Connect one button to pin 2 and one to pin 3.');
          // The first press while the light is on wins the round.
          const d = h.data,
            who = [1, 2].find(i => h.st(h.at('button', i + 1)).down) || 0;
          if (who && !d.who && h.lit(led)) {
            d.w = who;
            d.n = h.lines().length;
          }
          d.who = who;
          if (
            d.w &&
            h
              .lines()
              .slice(d.n)
              .some(t => t.includes('Player ' + d.w))
          )
            h.mark(d.w);
          return h.has(1, 2) || h.fail('Let player 1 win one round. Then let player 2 win one round.');
        },
        sol: () =>
          reaction(
            3,
            C`
const int LIGHT = 8;
const int PLAYER1 = 2;
const int PLAYER2 = 3;

void setup() {
  Serial.begin(9600);
  pinMode(LIGHT, OUTPUT);
  pinMode(PLAYER1, INPUT_PULLUP);
  pinMode(PLAYER2, INPUT_PULLUP);
  randomSeed(analogRead(A3));
}

void loop() {
  digitalWrite(LIGHT, LOW);
  delay(random(1000, 4000));
  digitalWrite(LIGHT, HIGH);

  unsigned long start = millis();
  while (digitalRead(PLAYER1) == HIGH && digitalRead(PLAYER2) == HIGH) {
    // Wait for the first press.
  }
  int winner = digitalRead(PLAYER1) == LOW ? 1 : 2;

  Serial.print("Player ");
  Serial.print(winner);
  Serial.print(" wins: ");
  Serial.print(millis() - start);
  Serial.println(" ms");
  delay(1500);
}
`
          )
      },
      {
        id: 'early',
        title: 'Catch a false start',
        text: [
          'Add a buzzer on pin 6. It makes a low sound if a player presses before the light.',
          'Look at the buttons during the random wait. Do not use one long delay().',
          'Send "Too early" to Serial. Then start the round again.'
        ],
        see: 'Press a button before the light. You hear the low sound.',
        because: 'A long delay() cannot see a press. Many short waits can.',
        hint: 'unsigned long wait = random(1000, 4000);\nunsigned long from = millis();\nwhile (millis() - from < wait) {\n  if (pressed()) early();\n}',
        run: true,
        runMs: 6000,
        do: [
          [500, 'press', 'BTN1'],
          [650, 'release', 'BTN1']
        ],
        check: h => {
          const led = h.ledOn(8);
          if (!led) return false;
          const z = h.at('buzzer', 6);
          if (!z) return h.fail('Connect a buzzer to pin 6.');
          if (!h.lit(led) && (down(h, 2) || down(h, 3))) h.mark('p');
          if (h.has('p') && h.st(z).f > 30 && !h.lit(led)) h.mark('s');
          if (!h.has('p')) return h.fail('Press a button before the light goes on.');
          if (!h.has('s')) return h.fail('The buzzer must make a sound.');
          return /early/i.test(h.sim.serial) || h.fail('Send "Too early" to Serial.');
        },
        sol: () =>
          reaction(
            4,
            RX +
              C`

void setup() {
  Serial.begin(9600);
  pinMode(LIGHT, OUTPUT);
  pinMode(PLAYER1, INPUT_PULLUP);
  pinMode(PLAYER2, INPUT_PULLUP);
  randomSeed(analogRead(A3));
}

void loop() {
  digitalWrite(LIGHT, LOW);
  if (!waitForLight()) {
    Serial.println("Too early!");
    tone(SOUND, 150, 600);
    delay(1500);
    return;   // Start the round again.
  }
  digitalWrite(LIGHT, HIGH);

  unsigned long start = millis();
  while (!pressed()) {
    // Wait for the first press.
  }
  int winner = digitalRead(PLAYER1) == LOW ? 1 : 2;

  Serial.print("Player ");
  Serial.print(winner);
  Serial.print(" wins: ");
  Serial.print(millis() - start);
  Serial.println(" ms");
  tone(SOUND, 880, 200);
  delay(1500);
}

bool pressed() {
  return digitalRead(PLAYER1) == LOW || digitalRead(PLAYER2) == LOW;
}

// Gives false if a player presses before the light.
bool waitForLight() {
  unsigned long wait = random(1000, 4000);
  unsigned long from = millis();
  while (millis() - from < wait) {
    if (pressed()) return false;
  }
  return true;
}
`
          )
      },
      {
        id: 'score',
        title: 'Play to three points',
        text: [
          'Count the points of each player. The game ends at three points.',
          'Send the score after each round, for example "Score 2 : 1".',
          'At three points, send "Winner: player 1". Then start a new game.'
        ],
        see: 'Play a full game. The Serial tab shows each score and the winner.',
        because: 'An array holds one number for each player. The winner number selects the correct place.',
        hint: 'int score[2] = {0, 0};   // above setup()\n\nscore[winner - 1]++;\nif (score[winner - 1] == 3) {\n  // The game ends here.\n}',
        run: true,
        play: quick(() => 2),
        keeps: ['early', { run: true, runMs: 60000, play: quick(() => 3), check: fullGame }],
        runMs: 60000,
        do: [
          [4600, 'press', 'BTN1'],
          [4750, 'release', 'BTN1'],
          [10800, 'press', 'BTN1'],
          [10950, 'release', 'BTN1'],
          [17000, 'press', 'BTN1'],
          [17150, 'release', 'BTN1']
        ],
        check: fullGame,
        sol: () =>
          reaction(
            4,
            RX +
              C`

int score[2] = {0, 0};

void setup() {
  Serial.begin(9600);
  pinMode(LIGHT, OUTPUT);
  pinMode(PLAYER1, INPUT_PULLUP);
  pinMode(PLAYER2, INPUT_PULLUP);
  randomSeed(analogRead(A3));
  Serial.println("The first player with 3 points wins.");
}

void loop() {
  digitalWrite(LIGHT, LOW);
  if (!waitForLight()) {
    Serial.println("Too early!");
    tone(SOUND, 150, 600);
    delay(1500);
    return;   // Start the round again.
  }
  digitalWrite(LIGHT, HIGH);

  while (!pressed()) {
    // Wait for the first press.
  }
  int winner = digitalRead(PLAYER1) == LOW ? 1 : 2;
  score[winner - 1]++;
  tone(SOUND, 880, 200);

  Serial.print("Score ");
  Serial.print(score[0]);
  Serial.print(" : ");
  Serial.println(score[1]);

  if (score[winner - 1] == 3) {
    Serial.print("Winner: player ");
    Serial.println(winner);
    tone(SOUND, 1200, 800);
    score[0] = 0;
    score[1] = 0;
    delay(2000);
  }
  delay(1500);
}

bool pressed() {
  return digitalRead(PLAYER1) == LOW || digitalRead(PLAYER2) == LOW;
}

// Gives false if a player presses before the light.
bool waitForLight() {
  unsigned long wait = random(1000, 4000);
  unsigned long from = millis();
  while (millis() - from < wait) {
    if (pressed()) return false;
  }
  return true;
}
`
          )
      }
    ],
    better: [
      'Add one LED for each player. It shows the winner of the round.',
      'Show the score on an LCD.',
      'Take one point away for a false start.'
    ],
    wrap: ['random() makes a game that nobody can predict.', 'A short loop can look at many inputs at the same time.'],
    real: ['Use two large buttons. Fix them to a box, because players press hard.']
  });

  // ---------------------------------------------------------------- Mood lamp
  const lamp = (n, code) => {
    const b = mk()
      .power()
      .put('rgb', 'RGB1', 'e22')
      .put('resistor', 'R1', 'c18')
      .put('resistor', 'R2', 'c24')
      .put('resistor', 'R3', 'b25')
      .wire('9', 'a18', '#d5342b')
      .wire('10', 'a28', '#3c9a45')
      .wire('11', 'a29', '#2f7fd6')
      .toGnd('a23');
    if (n > 1) b.put('pot', 'POT1', 'e7').toGnd('a7').wire('A0', 'a9').to5V('a11');
    if (n > 2) button(b, 'BTN1', '2', 2);
    if (n > 3)
      b.put('ldr', 'LDR1', 'e13')
        .to5V('a13')
        .wire('A1', 'a15')
        .put('resistor', 'R4', 'd15', { ohms: 10000 })
        .toGnd('a19');
    return b.done(code);
  };
  const LAMP = C`
const int RED = 9;
const int GREEN = 10;
const int BLUE = 11;
`;
  const COLOR = C`

// Each value is 0 to 255.
void setColor(int r, int g, int b) {
  analogWrite(RED, r);
  analogWrite(GREEN, g);
  analogWrite(BLUE, b);
}
`;
  const rgbOn = h => {
    for (const [pin, leg] of [
      [9, 'R'],
      [10, 'G'],
      [11, 'B']
    ])
      if (!h.at('rgb', pin, [leg])) return h.fail(`Connect pin ${pin} through a resistor to the leg ${leg}.`);
    return !!h.at('rgb', 'GND', ['COM']) || h.fail('Connect the leg COM of the RGB LED to GND.');
  };
  project({
    id: 'b-mood',
    level: 1,
    title: 'Mood lamp',
    make: 'A lamp with a knob, a button for the mode, and a light sensor for the night.',
    made: 'a lamp with three modes',
    idea: 'One variable, the mode, decides what the sketch does.',
    hours: 1.5,
    needs: ['L06', 'L07', 'L09', 'L11'],
    words: ['pwm', 'state', 'sensor'],
    start: () =>
      mk().done(C`
// Stage 1: an RGB LED on the pins 9, 10 and 11 shows a warm color.
const int RED = 9;
const int GREEN = 10;
const int BLUE = 11;

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'warm',
        title: 'A warm color',
        text: [
          'Connect an RGB LED to the pins 9, 10 and 11. Each color needs its own resistor.',
          'Write a function setColor(r, g, b). Then show a warm color: much red, some green, little blue.'
        ],
        see: 'The lamp shows a warm color, such as orange.',
        because: 'Your eye mixes the three lights. The PWM value of each pin sets how much of each color you see.',
        hint: 'setColor(255, 110, 20);',
        run: true,
        check: h => {
          if (!rgbOn(h)) return false;
          const [r, g, b] = [9, 10, 11].map(p => h.duty(p));
          return (
            (h.t > 200 && r > 0.6 && g > 0.1 && g < r - 0.2 && b < g) ||
            h.fail('Use much red, some green and only a little blue.')
          );
        },
        sol: () =>
          lamp(
            1,
            LAMP +
              C`

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
}

void loop() {
  setColor(255, 110, 20);
}
` +
              COLOR
          )
      },
      {
        id: 'knob',
        title: 'A knob for the brightness',
        text: [
          'Add a potentiometer on A0. It sets the brightness of the lamp.',
          'Multiply each color by the brightness. The color must stay the same.'
        ],
        see: 'Turn the knob. The lamp gets bright and dim, but the color does not change.',
        because: 'All three values get smaller by the same part. So the mix of the colors stays the same.',
        hint: 'level = analogRead(A0) / 4;   // 0 to 255\n\n// in setColor(). An int is too small for 255 * 255, so use long:\nanalogWrite(RED, (long)r * level / 255);',
        run: true,
        runMs: 5000,
        do: [
          [600, 'set', 'POT1', 'pos', 0.95],
          [1800, 'set', 'POT1', 'pos', 0.2]
        ],
        check: h => {
          if (!rgbOn(h)) return false;
          const p = h.at('pot', 'A0');
          if (!p) return h.fail('Connect the center leg of a potentiometer to A0.');
          const v = p.props.pos,
            r = h.duty(9),
            g = h.duty(10);
          if (h.stable('pos', v, 200) !== null) {
            if (v > 0.8 && r > 0.6) h.mark('hi');
            if (v < 0.35 && r < 0.45 && r > 0.02 && g < r) h.mark('lo');
          }
          return h.has('hi', 'lo') || h.fail('Turn the knob to a high value. Then turn it to a low value.');
        },
        sol: () =>
          lamp(
            2,
            LAMP +
              C`
int level = 255;   // brightness: 0 to 255

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
}

void loop() {
  level = analogRead(A0) / 4;
  setColor(255, 110, 20);
}

// Each value is 0 to 255. The brightness changes all three.
void setColor(int r, int g, int b) {
  analogWrite(RED, (long)r * level / 255);   // 255 * 255 is too large for an int
  analogWrite(GREEN, (long)g * level / 255);
  analogWrite(BLUE, (long)b * level / 255);
}
`
          )
      },
      {
        id: 'mode',
        title: 'A button for the mode',
        text: [
          'Add a push button on pin 2. Each press goes to the next mode.',
          'Mode 0 is the warm color. Mode 1 changes the color slowly, again and again.',
          'Use millis() for the color change. A long delay() would miss a press.'
        ],
        see: 'Press the button. The color starts to move. Press again, and the warm color is back.',
        because: 'The variable mode keeps the choice. A switch block runs the code of this mode only.',
        hint: 'int mode = 0;   // above setup()\n\nif (newPress()) mode = (mode + 1) % 2;\nint t = (millis() / 10) % 512;\nint up = t < 256 ? t : 511 - t;   // goes up, then down\nsetColor(up, 60, 255 - up);',
        run: true,
        runMs: 12000,
        do: [
          [500, 'set', 'POT1', 'pos', 1],
          [1500, 'press', 'BTN1'],
          [1650, 'release', 'BTN1'],
          [8000, 'press', 'BTN1'],
          [8150, 'release', 'BTN1']
        ],
        check: h => {
          if (!rgbOn(h)) return false;
          const p = h.at('button', 2);
          if (!p) return h.fail('Connect a push button to pin 2.');
          const n = rises(h, 'b', !!h.st(p).down).length,
            b = h.duty(11, 40),
            k = 'm' + n;
          const d = h.data[k] || (h.data[k] = { lo: 1, hi: 0, from: h.t });
          if (h.t - d.from > 300) {
            d.lo = Math.min(d.lo, b);
            d.hi = Math.max(d.hi, b);
          }
          const moved = i => h.data['m' + i] && h.data['m' + i].hi - h.data['m' + i].lo > 0.25;
          if (!n) return h.fail('Press the button. Is the knob at a high value?');
          if (!moved(n) && !moved(n - 1)) return h.fail('The color must change slowly after the press.');
          return (
            (moved(1) && n >= 2 && h.t - h.data[k].from > 1500 && !moved(n)) ||
            h.fail('Press the button again. The warm color must come back.')
          );
        },
        sol: () =>
          lamp(
            3,
            LAMP +
              C`const int BUTTON = 2;

int level = 255;   // brightness: 0 to 255
int mode = 0;      // 0 = warm color, 1 = color change
bool last = HIGH;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
}

void loop() {
  level = analogRead(A0) / 4;
  if (newPress()) mode = (mode + 1) % 2;

  switch (mode) {
    case 0:
      setColor(255, 110, 20);
      break;
    case 1:
      colorChange();
      break;
  }
}

void colorChange() {
  int t = (millis() / 10) % 512;
  int up = t < 256 ? t : 511 - t;   // goes up, then down
  setColor(up, 60, 255 - up);
}

// True one time for each press.
bool newPress() {
  bool now = digitalRead(BUTTON);
  bool start = now == LOW && last == HIGH;
  if (now != last) delay(20);   // The button bounces. Wait a short time.
  last = now;
  return start;
}

// Each value is 0 to 255. The brightness changes all three.
void setColor(int r, int g, int b) {
  analogWrite(RED, (long)r * level / 255);
  analogWrite(GREEN, (long)g * level / 255);
  analogWrite(BLUE, (long)b * level / 255);
}
`
          )
      },
      {
        id: 'night',
        title: 'A night mode',
        text: [
          'Add a light sensor on A1 with a 10 kΩ resistor to GND.',
          'Add mode 2: the lamp is on only when the room is dark.',
          'Use two limits. On below 300, off above 400.'
        ],
        see: 'Go to mode 2. Make the room dark with the slider of the light sensor. The lamp goes on.',
        because:
          'The space between the two limits is called hysteresis. It stops a lamp that goes on and off again and again.',
        hint: 'bool dark = false;   // above setup()\n\nint light = analogRead(A1);\nif (light < 300) dark = true;\nif (light > 400) dark = false;',
        run: true,
        keeps: ['knob', 'mode'],
        runMs: 12000,
        do: [
          [300, 'set', 'POT1', 'pos', 1],
          [500, 'set', 'LDR1', 'lux', 800],
          [1000, 'press', 'BTN1'],
          [1150, 'release', 'BTN1'],
          [2000, 'press', 'BTN1'],
          [2150, 'release', 'BTN1'],
          [5000, 'set', 'LDR1', 'lux', 2],
          [7500, 'set', 'LDR1', 'lux', 800]
        ],
        check: h => {
          if (!rgbOn(h)) return false;
          if (!h.at('ldr', 'A1')) return h.fail('Connect the light sensor to A1.');
          const n = h.sim.circuit.pins[15].net.v * 204.6, // pin 15 is A1
            on = [9, 10, 11].some(p => h.duty(p) > 0.15),
            q = h.stable('n', n < 300 ? 'dark' : n > 400 ? 'light' : 'mid', 500);
          if (q === 'light' && !on) h.mark(h.has('dark') ? 'off2' : 'off');
          if (q === 'dark' && on && h.has('off')) h.mark('dark');
          if (!h.has('off')) return h.fail('Go to mode 2 with the button. The lamp must be off in a light room.');
          if (!h.has('dark')) return h.fail('Make the room dark with the slider of the light sensor.');
          return h.has('off2') || h.fail('Make the room light again.');
        },
        sol: () =>
          lamp(
            4,
            LAMP +
              C`const int BUTTON = 2;

int level = 255;    // brightness: 0 to 255
int mode = 0;       // 0 = warm color, 1 = color change, 2 = night
bool last = HIGH;
bool dark = false;

void setup() {
  pinMode(RED, OUTPUT);
  pinMode(GREEN, OUTPUT);
  pinMode(BLUE, OUTPUT);
  pinMode(BUTTON, INPUT_PULLUP);
}

void loop() {
  level = analogRead(A0) / 4;
  if (newPress()) mode = (mode + 1) % 3;

  int light = analogRead(A1);
  if (light < 300) dark = true;    // two limits: the lamp does not flicker
  if (light > 400) dark = false;

  switch (mode) {
    case 0:
      setColor(255, 110, 20);
      break;
    case 1:
      colorChange();
      break;
    case 2:
      if (dark) setColor(255, 80, 0);
      else setColor(0, 0, 0);
      break;
  }
}

void colorChange() {
  int t = (millis() / 10) % 512;
  int up = t < 256 ? t : 511 - t;   // goes up, then down
  setColor(up, 60, 255 - up);
}

// True one time for each press.
bool newPress() {
  bool now = digitalRead(BUTTON);
  bool start = now == LOW && last == HIGH;
  if (now != last) delay(20);   // The button bounces. Wait a short time.
  last = now;
  return start;
}

// Each value is 0 to 255. The brightness changes all three.
void setColor(int r, int g, int b) {
  analogWrite(RED, (long)r * level / 255);
  analogWrite(GREEN, (long)g * level / 255);
  analogWrite(BLUE, (long)b * level / 255);
}
`
          )
      }
    ],
    better: [
      'Add mode 3: a candle. Change the brightness by a small random value each 50 ms.',
      'Make the color change slowly from one mode to the next mode.',
      'Keep the last mode in the EEPROM. The lamp then starts in this mode.'
    ],
    wrap: ['One variable can change what the full sketch does.', 'Two limits make a switch point calm.'],
    real: ['Put a white paper cup over the LED. The three colors then mix better.']
  });

  // ---------------------------------------------------------------- Memory game
  // Two LEDs are in the lower half of the breadboard and two in the upper half. The buttons are at the right side.
  const memory = (n, code) => {
    const b = mk()
      .gnd()
      .wire('bn1', 'tn1', BLACK, [
        [-0.8, 15],
        [-0.8, 1]
      ])
      .led('LED1', '8', 1, 'red')
      .led('LED2', '9', 7, 'yellow');
    [
      ['LED3', 'R3', '10', 1, 'green'],
      ['LED4', 'R4', '11', 7, 'blue']
    ].forEach(([id, r, pin, c, color]) =>
      b
        .wire(pin, 'j' + c)
        .put('resistor', r, 'i' + c)
        .put('led', id, 'f' + (c + 4), { color })
        .wire('j' + (c + 5), 'tn' + (c + 5), BLACK)
    );
    [2, 3, 4, 5].forEach((pin, i) => button(b, 'BTN' + (i + 1), String(pin), 14 + i * 3));
    b.put('buzzer', 'BZ1', 'e27').wire('6', 'a27').toGnd('a30');
    return b.done(code);
  };
  const MEM = C`
const int LIGHT[4]  = {8, 9, 10, 11};
const int BUTTON[4] = {2, 3, 4, 5};
const int NOTE[4]   = {262, 330, 392, 523};
const int SOUND = 6;
`;
  const MEMSET = C`
void setup() {
  Serial.begin(9600);
  for (int i = 0; i < 4; i++) {
    pinMode(LIGHT[i], OUTPUT);
    pinMode(BUTTON[i], INPUT_PULLUP);
  }
  randomSeed(analogRead(A3));
}
`;
  const FLASH = C`

// One light and its sound for a time in ms.
void flash(int i, int time) {
  digitalWrite(LIGHT[i], HIGH);
  tone(SOUND, NOTE[i]);
  delay(time);
  digitalWrite(LIGHT[i], LOW);
  noTone(SOUND);
  delay(120);
}
`;
  const WAITB = C`

// Waits for a press. Gives the number of the button: 0 to 3.
int waitForButton() {
  while (true) {
    for (int i = 0; i < 4; i++) {
      if (digitalRead(BUTTON[i]) == LOW) {
        digitalWrite(LIGHT[i], HIGH);
        tone(SOUND, NOTE[i]);
        delay(20);
        while (digitalRead(BUTTON[i]) == LOW) {
          // Wait until the player releases the button.
        }
        digitalWrite(LIGHT[i], LOW);
        noTone(SOUND);
        delay(20);
        return i;
      }
    }
  }
}
`;
  const memOk = h => {
    for (let i = 0; i < 4; i++) {
      if (!h.at('led', 8 + i)) return h.fail(`Connect an LED with a resistor to pin ${8 + i}.`);
      if (!h.at('button', 2 + i)) return h.fail(`Connect a push button to pin ${2 + i}.`);
    }
    return !!h.at('buzzer', 6) || h.fail('Connect a buzzer to pin 6.');
  };
  // The number of the light that is on (0 to 3), or -1.
  const light = h => [0, 1, 2, 3].find(i => h.lit(h.at('led', 8 + i))) ?? -1;
  project({
    id: 'b-memory',
    level: 1,
    title: 'Memory game',
    make: 'Four lights show a pattern. The player repeats it, and each round adds one light.',
    made: 'a memory game with lights and sounds',
    idea: 'An array keeps a pattern, and a loop checks the answers.',
    hours: 2,
    needs: ['L03', 'L05', 'L12'],
    words: ['array', 'loopword', 'button'],
    start: () =>
      mk().done(C`
// Stage 1: four LEDs, four buttons and a buzzer. Each button has its own light and its own sound.
const int LIGHT[4]  = {8, 9, 10, 11};
const int BUTTON[4] = {2, 3, 4, 5};
const int NOTE[4]   = {262, 330, 392, 523};
const int SOUND = 6;

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'four',
        title: 'Four lights, four buttons',
        text: [
          'Connect four LEDs to the pins 8 to 11 and four buttons to the pins 2 to 5.',
          'Connect a buzzer to pin 6.',
          'Each button must switch its own light on and play its own sound.'
        ],
        see: 'Press each button one time. You see its light and hear its sound.',
        because: 'The arrays have the same order. So the number i finds the button, the light and the sound.',
        hint: 'for (int i = 0; i < 4; i++) {\n  if (digitalRead(BUTTON[i]) == LOW) {\n    digitalWrite(LIGHT[i], HIGH);\n    tone(SOUND, NOTE[i]);\n  }\n}',
        run: true,
        runMs: 6000,
        do: [0, 1, 2, 3].flatMap(i => [
          [500 + i * 800, 'press', 'BTN' + (i + 1)],
          [900 + i * 800, 'release', 'BTN' + (i + 1)]
        ]),
        check: h => {
          if (!memOk(h)) return false;
          const p = [0, 1, 2, 3].filter(i => h.st(h.at('button', 2 + i)).down);
          if (p.length === 1 && light(h) === p[0] && h.st(h.at('buzzer', 6)).f > 30) h.mark(p[0]);
          const miss = [0, 1, 2, 3].find(i => !h.has(i));
          return (
            miss === undefined || h.fail(`Press the button on pin ${2 + miss}. Its light and its sound must go on.`)
          );
        },
        sol: () =>
          memory(
            1,
            MEM +
              '\n' +
              MEMSET +
              C`

void loop() {
  bool any = false;
  for (int i = 0; i < 4; i++) {
    bool on = digitalRead(BUTTON[i]) == LOW;
    digitalWrite(LIGHT[i], on);
    if (on) {
      tone(SOUND, NOTE[i]);
      any = true;
    }
  }
  if (!any) noTone(SOUND);
}
`
          )
      },
      {
        id: 'show',
        title: 'Show a pattern',
        text: [
          'Make an array with the name pattern. Fill it with random numbers from 0 to 3.',
          'Then show the first four lights of the pattern. Wait two seconds and show them again.'
        ],
        see: 'Four lights go on, one after the other. The same four come again.',
        because: 'The array keeps the pattern. Without the array, the sketch forgets each random number at once.',
        hint: 'int pattern[50];   // above setup()\n\nfor (int i = 0; i < 50; i++) pattern[i] = random(4);   // in setup()\n\nfor (int i = 0; i < 4; i++) flash(pattern[i], 400);   // in loop()',
        run: true,
        runMs: 14000,
        check: h => {
          if (!memOk(h)) return false;
          const n = light(h),
            d = h.data;
          d.all = d.all || [];
          if (n >= 0 && d.was === -1) d.all.push(n);
          d.was = n;
          const a = d.all;
          if (a.length < 8) return h.fail(`The lights went on ${a.length} times. Wait for the second pattern.`);
          return (
            [0, 1, 2, 3].every(i => a[i] === a[i + 4]) || h.fail('The second pattern must be the same as the first.')
          );
        },
        sol: () =>
          memory(
            1,
            MEM +
              'int pattern[50];\n\n' +
              MEMSET.replace('A3));\n', 'A3));\n  for (int i = 0; i < 50; i++) pattern[i] = random(4);\n') +
              C`

void loop() {
  for (int i = 0; i < 4; i++) flash(pattern[i], 400);
  delay(2000);
}
` +
              FLASH
          )
      },
      {
        id: 'answer',
        title: 'Check the answer',
        text: [
          'Show three lights. Then let the player press the same three buttons.',
          'Send "Correct" to Serial if all three are right.',
          'At the first wrong button, play a low sound and send "Wrong".'
        ],
        see: 'Watch the lights. Press the same buttons. The Serial tab shows if you are right.',
        because: 'The loop compares each press with one number of the array. The first difference ends the round.',
        hint: 'for (int i = 0; i < 3; i++) {\n  if (waitForButton() != pattern[i]) {\n    Serial.println("Wrong");\n    return;\n  }\n}\nSerial.println("Correct");',
        run: true,
        person: true,
        runMs: 30000,
        check: h => {
          if (!memOk(h)) return false;
          const d = h.data,
            n = light(h),
            p = [0, 1, 2, 3].find(i => h.st(h.at('button', 2 + i)).down) ?? -1;
          d.show = d.show || [];
          d.keys = d.keys || [];
          if (n >= 0 && d.was === -1 && p < 0 && !d.keys.length) d.show.push(n);
          if (p >= 0 && d.key === -1) d.keys.push(p);
          d.was = n;
          d.key = p;
          const same = d.keys.length && d.keys.every((k, i) => k === d.show[i]),
            t = h
              .lines()
              .slice(d.from || 0)
              .join(' ');
          if (/correct|wrong/i.test(t)) {
            const good = same && d.keys.length === 3;
            if (/correct/i.test(t) !== !!good) return h.fail('Serial shows the wrong result for these buttons.');
            h.mark(good ? 'yes' : 'no');
            d.from = h.lines().length;
            d.show = [];
            d.keys = [];
          }
          if (!h.has('yes')) return h.fail('Repeat the three lights with the buttons.');
          return h.has('no') || h.fail('Now press a wrong button. The game must see it.');
        },
        sol: () =>
          memory(
            1,
            MEM +
              'int pattern[50];\n\n' +
              MEMSET +
              C`

void loop() {
  delay(1000);
  for (int i = 0; i < 3; i++) {
    pattern[i] = random(4);
    flash(pattern[i], 400);
  }

  for (int i = 0; i < 3; i++) {
    if (waitForButton() != pattern[i]) {
      Serial.println("Wrong");
      tone(SOUND, 120, 700);
      delay(1000);
      return;   // Start a new round.
    }
  }
  Serial.println("Correct");
}
` +
              FLASH +
              WAITB
          )
      },
      {
        id: 'grow',
        title: 'The pattern grows',
        text: [
          'Start with one light. After each correct round, add one light to the same pattern.',
          'Send the round to Serial, for example "Round 3".',
          'A wrong button starts the game again at round 1.'
        ],
        see: 'Play to round 4. The pattern gets longer, and the start is always the same.',
        because: 'The variable round says how much of the array the game uses. The array itself does not change.',
        hint: 'int round = 0;   // above setup()\n\npattern[round] = random(4);\nround++;\nfor (int i = 0; i < round; i++) flash(pattern[i], 400);',
        run: true,
        person: true,
        runMs: 60000,
        check: h => {
          if (!memOk(h)) return false;
          const r = [...h.sim.serial.matchAll(/round\D*(\d+)/gi)].map(m => +m[1]),
            top = Math.max(0, ...r);
          if (!r.length) return h.fail('Send "Round 1" to Serial at the start.');
          return top >= 4 || h.fail(`You are in round ${r[r.length - 1]}. Play to round 4.`);
        },
        sol: () =>
          memory(
            1,
            MEM +
              'int pattern[50];\nint round = 0;   // the lights that the pattern has now\n\n' +
              MEMSET +
              C`

void loop() {
  delay(800);
  pattern[round] = random(4);   // Add one light.
  round++;
  Serial.print("Round ");
  Serial.println(round);

  int speed = max(150, 450 - round * 25);   // Each round is faster.
  for (int i = 0; i < round; i++) flash(pattern[i], speed);

  for (int i = 0; i < round; i++) {
    if (waitForButton() != pattern[i]) {
      gameOver();
      return;
    }
  }
  if (round == 50) round = 0;   // The array is full. The player won.
}

void gameOver() {
  Serial.print("Wrong. Your score: ");
  Serial.println(round - 1);
  tone(SOUND, 120, 800);
  for (int i = 0; i < 4; i++) digitalWrite(LIGHT[i], HIGH);
  delay(1000);
  for (int i = 0; i < 4; i++) digitalWrite(LIGHT[i], LOW);
  round = 0;
}
` +
              FLASH +
              WAITB
          )
      }
    ],
    better: [
      'Keep the best score in the EEPROM.',
      'Show the round on a 7-segment display.',
      'Give the player only three seconds for each press.'
    ],
    wrap: ['An array keeps many values in one order.', 'Two arrays with the same order make a pair: button and light.'],
    real: ['Use large buttons in the same colors as the LEDs.']
  });

  // ---------------------------------------------------------------- Plant guard
  const plant = (n, code) => {
    const b = mk().power().put('soil', 'SOIL1', 'e24').toGnd('a24').to5V('a25').wire('A0', 'a26');
    if (n > 1) lcd(b);
    if (n > 2) b.led('LED1', '8', 1, 'green').led('LED2', '9', 7, 'red');
    if (n > 3) b.put('buzzer', 'BZ1', 'e15').wire('6', 'a15').toGnd('a18');
    return b.done(code);
  };
  const wet = h => {
    const p = h.at('soil', 'A0');
    if (!p) return h.fail('Connect the signal leg of the soil sensor to A0.') || null;
    return h.powered('soil') ? p.props.wet : null;
  };
  const PLANT = C`
#include <LiquidCrystal_I2C.h>

LiquidCrystal_I2C lcd(0x27, 16, 2);

const int DRY = 614;   // the value in dry soil
const int WET = 266;   // the value in water
`;
  const WATER = C`

// Gives the water in the soil: 0 to 100 %.
int readWater() {
  int value = analogRead(A0);
  return constrain(map(value, DRY, WET, 0, 100), 0, 100);
}
`;
  const SHOW = C`

void show(int water) {
  lcd.setCursor(0, 0);
  lcd.print("Water: ");
  lcd.print(water);
  lcd.print(" %   ");   // The spaces remove old digits.
`;
  project({
    id: 'b-plant',
    level: 1,
    title: 'Plant guard',
    make: 'It measures the water in the soil. A light and a sound tell you when the plant is dry.',
    made: 'a guard for a plant',
    idea: 'Calibrate a sensor: measure dry and wet first, then use the two numbers.',
    hours: 1.5,
    needs: ['L06', 'L09', 'L16', 'L17'],
    words: ['calibrate', 'sensor', 'analog'],
    start: () =>
      mk().done(C`
// Stage 1: a soil sensor on A0. Send its value to Serial two times each second.

void setup() {

}

void loop() {

}
`),
    steps: [
      {
        id: 'measure',
        title: 'Measure dry and wet',
        text: [
          'Connect the soil sensor to A0. Send its value to Serial two times each second.',
          'Move its slider to 0 %. Write the number down. Then do the same with 100 %.'
        ],
        see: 'The number is high for dry soil and low for wet soil.',
        because: 'Each sensor gives its own numbers. You need the two limits before you can calculate a percentage.',
        hint: 'Serial.println(analogRead(A0));\ndelay(500);',
        run: true,
        runMs: 6000,
        do: [
          [800, 'set', 'SOIL1', 'wet', 0],
          [3000, 'set', 'SOIL1', 'wet', 100]
        ],
        check: h => {
          const w = wet(h);
          if (w === null) return false;
          const n = h.lastNum(),
            q = h.stable('w', w, 1100);
          if (Number.isNaN(n)) return h.fail('Send the value of A0 to Serial.');
          if (q === 0 && n > 500) h.mark('dry');
          if (q === 100 && n < 400) h.mark('wet');
          if (!h.has('dry')) return h.fail('Move the slider of the soil sensor to 0 %.');
          return h.has('wet') || h.fail('Move the slider of the soil sensor to 100 %.');
        },
        sol: () =>
          plant(
            1,
            C`
void setup() {
  Serial.begin(9600);
}

void loop() {
  Serial.println(analogRead(A0));
  delay(500);
}
`
          )
      },
      {
        id: 'percent',
        title: 'Show the percentage',
        text: [
          'Add an LCD. Show the water in the soil as a percentage, for example "Water: 40 %".',
          'Use map() with your two numbers for dry and wet.'
        ],
        see: 'The LCD shows the same percentage as the slider of the sensor.',
        because: 'map() changes one range into a different range. The first range can also go down.',
        hint: 'int water = map(analogRead(A0), DRY, WET, 0, 100);\nwater = constrain(water, 0, 100);',
        run: true,
        runMs: 6000,
        do: [
          [800, 'set', 'SOIL1', 'wet', 20],
          [3000, 'set', 'SOIL1', 'wet', 75]
        ],
        check: h => {
          const w = wet(h);
          if (w === null) return false;
          if (!h.parts('lcd').length) return h.fail('Add an LCD.');
          const n = num(row(h, 0));
          if (Number.isNaN(n)) return h.fail('Show the number in the first row of the LCD.');
          if (h.stable('w', w, 900) !== null && Math.abs(n - w) <= 4) h.mark(w < 50 ? 'low' : 'high');
          return h.has('low', 'high') || h.fail('Test a value below 50 % and a value above 50 %.');
        },
        sol: () =>
          plant(
            2,
            PLANT +
              C`

void setup() {
  lcd.init();
  lcd.backlight();
}

void loop() {
  show(readWater());
  delay(300);
}
` +
              WATER +
              SHOW +
              '}\n'
          )
      },
      {
        id: 'lights',
        title: 'Green is good, red is dry',
        text: [
          'Add a green LED on pin 8 and a red LED on pin 9.',
          'Below 30 % the red LED is on. Above 35 % the green LED is on.'
        ],
        see: 'Move the slider. The LEDs change their state between 30 % and 35 %.',
        because: 'The sketch keeps the last state between the two limits. So the lights stay calm.',
        hint: 'bool dry = false;   // above setup()\n\nif (water < 30) dry = true;\nif (water > 35) dry = false;\ndigitalWrite(RED, dry);\ndigitalWrite(GREEN, !dry);',
        run: true,
        runMs: 6000,
        do: [
          [500, 'set', 'SOIL1', 'wet', 60],
          [2500, 'set', 'SOIL1', 'wet', 10]
        ],
        check: h => {
          const w = wet(h);
          if (w === null) return false;
          const g = h.ledOn(8),
            r = g && h.ledOn(9);
          if (!r) return false;
          if (h.stable('w', w, 800) !== null) {
            if (w > 38 && h.lit(g) && !h.lit(r)) h.mark('good');
            if (w < 27 && h.lit(r) && !h.lit(g)) h.mark('dry');
          }
          if (!h.has('good')) return h.fail('Set 60 %. Only the green LED must be on.');
          return h.has('dry') || h.fail('Set 10 %. Only the red LED must be on.');
        },
        sol: () =>
          plant(
            3,
            PLANT +
              C`const int GREEN = 8;
const int RED = 9;

bool dry = false;

void setup() {
  pinMode(GREEN, OUTPUT);
  pinMode(RED, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  int water = readWater();
  if (water < 30) dry = true;    // two limits: the lights stay calm
  if (water > 35) dry = false;

  digitalWrite(GREEN, !dry);
  digitalWrite(RED, dry);
  show(water);
  delay(300);
}
` +
              WATER +
              SHOW +
              '}\n'
          )
      },
      {
        id: 'call',
        title: 'The plant calls you',
        text: [
          'Add a buzzer on pin 6. In dry soil it makes a short beep every two seconds.',
          'Show "Give me water" in the second row of the LCD. In wet soil the text goes away.',
          'Use millis() for the beep. The LCD must stay fast.'
        ],
        see: 'Set the slider to 10 %. The plant calls. Give it water, and it is quiet.',
        because: 'millis() lets the sketch wait and work at the same time. A long delay() stops all of it.',
        hint: 'unsigned long last = 0;   // above setup()\n\nif (dry && millis() - last > 2000) {\n  last = millis();\n  tone(SOUND, 880, 100);\n}',
        run: true,
        keeps: ['percent', 'lights'],
        runMs: 14000,
        do: [
          [300, 'set', 'SOIL1', 'wet', 10],
          [8000, 'set', 'SOIL1', 'wet', 80]
        ],
        check: h => {
          const w = wet(h);
          if (w === null) return false;
          const z = h.at('buzzer', 6);
          if (!z) return h.fail('Connect a buzzer to pin 6.');
          const n = rises(h, 'z', h.st(z).f > 30).length,
            t = row(h, 1).trim(),
            q = h.stable('w', w, 1500);
          if (q !== null && q < 27 && n >= 2 && t && !h.st(z).f) h.mark('call');
          if (q !== null && q > 38) {
            if (h.data.n0 === undefined) h.data.n0 = n;
            if (h.has('call') && n === h.data.n0 && !t && h.held('quiet', true) > 2500) h.mark('quiet');
          } else {
            h.data.n0 = undefined;
            h.held('quiet', false);
          }
          if (!h.has('call')) return h.fail('Set 10 %. You must hear short beeps and see a text in row 2.');
          return h.has('quiet') || h.fail('Set 80 %. The sound must stop, and row 2 must be empty.');
        },
        sol: () =>
          plant(
            4,
            PLANT +
              C`const int GREEN = 8;
const int RED = 9;
const int SOUND = 6;

bool dry = false;
unsigned long last = 0;   // the time of the last beep

void setup() {
  pinMode(GREEN, OUTPUT);
  pinMode(RED, OUTPUT);
  lcd.init();
  lcd.backlight();
}

void loop() {
  int water = readWater();
  if (water < 30) dry = true;    // two limits: the lights stay calm
  if (water > 35) dry = false;

  digitalWrite(GREEN, !dry);
  digitalWrite(RED, dry);
  show(water);

  if (dry && millis() - last > 2000) {
    last = millis();
    tone(SOUND, 880, 100);
  }
  delay(200);
}
` +
              WATER +
              SHOW +
              C`
  lcd.setCursor(0, 1);
  if (dry) lcd.print("Give me water!  ");
  else lcd.print("                ");
}
`
          )
      }
    ],
    better: [
      'Add a light sensor. The plant must not call you at night.',
      'Add a small pump with a transistor. It gives water for two seconds.',
      'Send the value each minute to the Plotter tab. Look at it for a week.'
    ],
    wrap: ['Measure the limits of a sensor first. Then calculate.', 'Two limits make lights and sounds calm.'],
    real: ['Measure your own sensor in dry air and in a glass of water. Put your numbers into DRY and WET.']
  });
})();
