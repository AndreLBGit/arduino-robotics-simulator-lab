// Level 1: Start. Level 2: Signals.
// Each step has text for the learner and a check. "run: true" means that the check looks at the running circuit.
// "do" and "sol" are the user actions and the project that solves the step. The guide and the tests use them.
// "place" limits the guide to parts of these kinds. "drop" lists the kinds of parts that must go away.
import AS from '../../as.js';

(function () {
  const mk = AS.mk,
    lesson = AS.lesson;
  const bare = code => {
    const p = mk().done(code);
    p.parts = p.parts.filter(q => q.id === 'uno');
    return p;
  };

  lesson({
    id: 'L01',
    level: 1,
    title: 'Blink the LED on the board',
    minutes: 5,
    learn: ['setup and loop', 'digitalWrite', 'delay'],
    intro: [
      'The Arduino Uno runs a program. The program is called a sketch.',
      'setup() runs one time. loop() runs again and again.',
      'The Uno has a small LED with the letter L. It is on pin 13.'
    ],
    start: () =>
      bare(
        'void setup() {\n  pinMode(13, OUTPUT);      // Pin 13 is an output.\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);   // LED on\n  delay(1000);              // Wait 1 second.\n  digitalWrite(13, LOW);    // LED off\n  delay(1000);\n}\n'
      ),
    steps: [
      {
        id: 'run',
        text: ['Click Run.', 'Find the LED with the letter L on the board. It blinks.'],
        run: true,
        check: h => h.edges(13).length >= 3
      },
      {
        id: 'fast',
        text: ['Change the two numbers 1000 to 200.', 'Click Run again. The LED now blinks faster.'],
        hint: 'Write delay(200) in both lines.',
        run: true,
        check: h => {
          const p = h.period(13);
          return p > 360 && p < 440
            ? true
            : h.fail(p ? `The LED blinks each ${Math.round(p)} ms. The goal is 400 ms.` : 'Wait for the LED to blink.');
        },
        sol: () =>
          bare(
            'void setup() { pinMode(13, OUTPUT); }\nvoid loop() { digitalWrite(13, HIGH); delay(200); digitalWrite(13, LOW); delay(200); }'
          )
      }
    ],
    challenge: {
      text: ['Make two short flashes, then a pause of one second.'],
      hint: 'Copy the four lines in loop(). Then change the last delay to 1000.',
      run: true,
      check: h => {
        const r = h
            .edges(13, 5000)
            .filter(e => e.v)
            .map(e => e.t),
          d = r.slice(1).map((t, i) => t - r[i]);
        let n = 0;
        for (let i = 1; i < d.length; i++)
          if ((d[i] < 600 && d[i - 1] > 900) || (d[i] > 900 && d[i - 1] < 600)) n++;
          else n = 0;
        return n >= 2;
      },
      sol: () =>
        bare(
          'void setup() {\n  pinMode(13, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);\n  delay(150);\n  digitalWrite(13, LOW);\n  delay(150);\n  digitalWrite(13, HIGH);\n  delay(150);\n  digitalWrite(13, LOW);\n  delay(1000);\n}\n'
        )
    },
    wrap: [
      'HIGH puts 5 V on a pin. LOW puts 0 V on a pin.',
      'delay() stops the sketch. The number is in milliseconds.'
    ],
    real: ['A new Uno often blinks before you upload a sketch. Change the times to see that your sketch runs.']
  });

  const L2 =
    'void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(8, HIGH);\n  delay(500);\n  digitalWrite(8, LOW);\n  delay(500);\n}\n';
  lesson({
    id: 'L02',
    level: 1,
    title: 'Your first circuit',
    minutes: 15,
    learn: ['Breadboard rows', 'LED direction', 'Resistor'],
    intro: [
      'A breadboard connects parts without solder. The 5 holes of a short row are one connection.',
      'Point at a hole. The simulator shows all holes that are connected to it.',
      'An LED has a long leg (+) and a short leg (−). Current goes in at the long leg.',
      'An LED needs a resistor. The resistor keeps the current small.'
    ],
    start: () => mk().done(L2),
    steps: [
      {
        id: 'led',
        place: ['led'],
        text: ['Drag the LED to the marked place on the breadboard.', 'Its two legs go into two different rows.'],
        hint: 'You can also click the LED and then click the marked place.',
        check: h => !!h.seated('led')
      },
      {
        id: 'res',
        place: ['led', 'resistor'],
        text: [
          'Drag the resistor to the breadboard.',
          'One of its legs goes into the same row as a leg of the LED. This connects them.'
        ],
        hint: 'The same row means the same column number, and the same half of the breadboard.',
        check: h => {
          const nl = h.nl;
          if (!h.parts('resistor').length) return h.fail('There is no resistor on the breadboard.');
          return (
            h
              .parts('resistor')
              .some(r =>
                h
                  .parts('led')
                  .some(l => ['A', 'B'].some(a => ['A', 'K'].some(k => nl.netOf(r.id, a) === nl.netOf(l.id, k))))
              ) || h.fail('The resistor and the LED do not share a row.')
          );
        }
      },
      {
        id: 'wire',
        text: [
          'Now make two wires. Drag from pin 8 to the row of the free resistor leg.',
          'Then drag from a GND pin to the row of the free LED leg.'
        ],
        hint: 'You can also click the first hole and then the second hole. The full path is: pin 8, resistor, long leg, short leg, GND.',
        check: h => !!h.ledOn(8)
      },
      {
        id: 'run',
        text: ['Click Run. Your LED blinks.', 'Select the LED to see its current.'],
        run: true,
        check: h => {
          const l = h.ledOn(8);
          if (!l) return false;
          h.mark(h.lit(l, 0.3) ? 'on' : 'off');
          return h.has('on', 'off');
        }
      },
      {
        id: 'burn',
        drop: ['resistor'],
        text: [
          'Now do an experiment. Remove the resistor and put a wire in its place.',
          'Click Run. See what happens to the LED.'
        ],
        hint: 'Drag the resistor down to the parts list. This removes it. Then connect pin 8 to the long leg of the LED.',
        run: true,
        check: h =>
          h.parts('led').some(l => {
            const s = h.st(l);
            return s && s.burned;
          }) || h.fail('The LED is not burned. It must have no resistor.'),
        sol: () => mk().wire('8', 'a19').put('led', 'LED1', 'e19').wire('a20', 'GND3', '#2b2f33').done(L2)
      },
      {
        id: 'fix',
        undo: true,
        text: ['Click Undo until the resistor is back.', 'Click Run. You get a new LED.'],
        run: true,
        check: h => {
          const l = h.ledOn(8);
          return !!l && h.lit(l, 0.3);
        }
      }
    ],
    solution: () =>
      mk()
        .wire('8', 'a15')
        .put('resistor', 'R1', 'c15')
        .put('led', 'LED1', 'e19', { color: 'red' })
        .wire('a20', 'GND3', '#2b2f33')
        .done(L2),
    challenge: {
      text: ['Add a second LED on pin 9.', 'It must be on when the first LED is off.'],
      hint: 'Use a second resistor. In the sketch, write the opposite value to pin 9.',
      run: true,
      check: h => {
        const a = h.ledOn(8),
          b = a && h.ledOn(9);
        if (!a || !b) return false;
        const x = h.lit(a, 0.3),
          y = h.lit(b, 0.3);
        if (x && !h.lit(b, 0.1)) h.mark('a');
        if (y && !h.lit(a, 0.1)) h.mark('b');
        return h.has('a', 'b');
      },
      sol: () =>
        mk()
          .gnd()
          .led('LED1', '8', 20, 'red')
          .led('LED2', '9', 10, 'green')
          .done(
            'void setup() {\n  pinMode(8, OUTPUT);\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(8, HIGH);\n  digitalWrite(9, LOW);\n  delay(500);\n  digitalWrite(8, LOW);\n  digitalWrite(9, HIGH);\n  delay(500);\n}\n'
          )
    },
    wrap: [
      'The current is voltage divided by resistance. Here: (5 V − 1.8 V) / 220 Ω is about 13 mA.',
      'Without a resistor the current is too large. The LED breaks, and a pin can break too.'
    ],
    real: ['A 220 Ω resistor has the colors red, red, brown.', 'Remove the USB cable before you change the wires.']
  });

  const three = () =>
    mk()
      .gnd()
      .put('resistor', 'R1', 'c3')
      .put('led', 'LED1', 'e7', { color: 'red' })
      .toGnd('a8')
      .put('resistor', 'R2', 'c11')
      .put('led', 'LED2', 'e15', { color: 'yellow' })
      .toGnd('a16')
      .put('resistor', 'R3', 'c19')
      .put('led', 'LED3', 'e23', { color: 'green' })
      .toGnd('a24');
  const threeW = () => three().wire('10', 'a3', '#d5342b').wire('9', 'a11', '#e8a200').wire('8', 'a19', '#3c9a45');
  // Which of the lights are on: 'red', 'red+yellow', '' or null while a light changes.
  const now = (h, pins) => {
    let s = [];
    for (const [n, pin] of Object.entries(pins)) {
      const l = h.ledOn(pin);
      if (!l) return null;
      const b = h.st(l).b;
      if (b > 0.25) s.push(n);
      else if (b > 0.05) return null;
    }
    return s.join('+');
  };
  const lights = (AS.lightsOf = (h, pins) => h.stable('lights', now(h, pins)));
  const RYG = { red: 10, yellow: 9, green: 8 };
  const inOrder = (a, want) => a.join().includes(want.join());
  lesson({
    id: 'L03',
    level: 1,
    title: 'Traffic light',
    minutes: 15,
    learn: ['const int names', 'More outputs', 'Steps in time'],
    intro: [
      'A sketch is easier to read when each pin has a name.',
      'const int RED = 10; gives pin 10 the name RED. The word const means that the value cannot change.'
    ],
    start: () =>
      three().done(
        'const int RED = 10;\nconst int YELLOW = 9;\nconst int GREEN = 8;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(YELLOW, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(RED, HIGH);\n  delay(2000);\n  digitalWrite(RED, LOW);\n\n  // Add the green light here.\n\n  // Add the yellow light here.\n\n}\n'
      ),
    steps: [
      {
        id: 'wire',
        text: [
          'The LEDs and resistors are ready. Add three wires.',
          'Connect pin 10 to red, pin 9 to yellow and pin 8 to green.'
        ],
        hint: 'Connect each pin to the free leg of the resistor of that LED.',
        check: h => !!(h.ledOn(10) && h.ledOn(9) && h.ledOn(8))
      },
      {
        id: 'code',
        text: [
          'Add the code for the green light. It is on for 2 seconds.',
          'Add the code for the yellow light. It is on for 1 second.',
          'Click Run. The order is red, green, yellow, red.'
        ],
        hint: 'Copy the three lines of RED. Then change the name and the time.',
        run: true,
        runMs: 12000,
        check: h => {
          const l = lights(h, RYG);
          const s = h.seq('l', l || null);
          return (
            inOrder(s, ['red', 'green', 'yellow', 'red']) ||
            h.fail(s.length ? 'The order now is: ' + s.slice(-4).join(', ') + '.' : 'One light must be on at a time.')
          );
        }
      }
    ],
    solution: () =>
      threeW().done(
        'const int RED = 10;\nconst int YELLOW = 9;\nconst int GREEN = 8;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(YELLOW, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(RED, HIGH);\n  delay(2000);\n  digitalWrite(RED, LOW);\n\n  digitalWrite(GREEN, HIGH);\n  delay(2000);\n  digitalWrite(GREEN, LOW);\n\n  digitalWrite(YELLOW, HIGH);\n  delay(1000);\n  digitalWrite(YELLOW, LOW);\n}\n'
      ),
    challenge: {
      text: ['Many countries show red and yellow together before green.', 'Add this step for one second.'],
      hint: 'Set YELLOW to HIGH while RED is still on.',
      run: true,
      runMs: 14000,
      check: h => {
        const s = h.seq('l', lights(h, RYG) || null);
        return inOrder(s, ['red', 'red+yellow', 'green', 'yellow']);
      },
      sol: () =>
        threeW().done(
          'const int RED = 10;\nconst int YELLOW = 9;\nconst int GREEN = 8;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(YELLOW, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(RED, HIGH);\n  delay(2000);\n  digitalWrite(YELLOW, HIGH);\n  delay(1000);\n  digitalWrite(RED, LOW);\n  digitalWrite(YELLOW, LOW);\n\n  digitalWrite(GREEN, HIGH);\n  delay(2000);\n  digitalWrite(GREEN, LOW);\n\n  digitalWrite(YELLOW, HIGH);\n  delay(1000);\n  digitalWrite(YELLOW, LOW);\n}\n'
        )
    },
    wrap: ['Use names for pins. You then change a pin number in one place only.'],
    real: ['Each LED needs its own resistor.']
  });

  lesson({
    id: 'L04',
    level: 1,
    title: 'Talk to your board',
    minutes: 10,
    learn: ['Serial Monitor', 'Variables', 'Math'],
    intro: [
      'The Uno can send text to your computer. The Serial Monitor shows this text.',
      'This is your best tool to find errors. Print a value to see what the sketch does.',
      'A variable holds a value that can change. int is a type for whole numbers.'
    ],
    start: () =>
      bare(
        'void setup() {\n  Serial.begin(9600);        // Start the connection.\n  Serial.println("Hello");\n}\n\nvoid loop() {\n\n}\n'
      ),
    steps: [
      {
        id: 'hello',
        text: ['Click Run.', 'Look at the Serial tab below the code.'],
        run: true,
        check: h => h.lines().length > 0
      },
      {
        id: 'count',
        text: [
          'Add this line above setup(): int count = 1;',
          'In loop(), print count. Then add 1 to count. Then wait 500 ms.',
          'Click Run. You see 1, 2, 3 and so on.'
        ],
        hint: 'The three lines are:\nSerial.println(count);\ncount = count + 1;\ndelay(500);',
        run: true,
        runMs: 4000,
        check: h => {
          const n = h.nums().slice(-4);
          return (
            (n.length === 4 && n.every((x, i) => !i || x === n[i - 1] + 1)) ||
            h.fail('Each number must be one larger than the number before it.')
          );
        }
      }
    ],
    solution: () =>
      bare(
        'int count = 1;\n\nvoid setup() {\n  Serial.begin(9600);\n  Serial.println("Hello");\n}\n\nvoid loop() {\n  Serial.println(count);\n  count = count + 1;\n  delay(500);\n}\n'
      ),
    challenge: {
      text: ['Print the table of 7: 7, 14, 21 up to 70.', 'Print each result on its own line.'],
      hint: 'Print count * 7. Use print() for text on the same line.',
      run: true,
      runMs: 9000,
      check: h => {
        const l = h.lines().map(x => {
          const m = x.match(/\d+/g);
          return m ? +m[m.length - 1] : 0;
        });
        for (let k = 1; k <= 10; k++) if (!l.includes(7 * k)) return h.fail(`The number ${7 * k} is missing.`);
        return true;
      },
      sol: () =>
        bare(
          'int count = 1;\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  Serial.print("7 x ");\n  Serial.print(count);\n  Serial.print(" = ");\n  Serial.println(count * 7);\n  count = count + 1;\n  delay(500);\n}\n'
        )
    },
    wrap: [
      'println() starts a new line after the text. print() stays on the same line.',
      'An int on the Uno holds -32768 to 32767. A larger number becomes wrong.'
    ],
    real: ['Set the same speed in the Serial Monitor as in Serial.begin().']
  });

  const btn = b => b.put('button', 'BTN1', 'f26');
  const L5 = m =>
    `const int BUTTON = 2;\nconst int LED = 8;\n\nvoid setup() {\n  pinMode(BUTTON, ${m});\n  pinMode(LED, OUTPUT);\n}\n\nvoid loop() {\n  if (digitalRead(BUTTON) == LOW) {\n    digitalWrite(LED, HIGH);\n  } else {\n    digitalWrite(LED, LOW);\n  }\n}\n`;
  lesson({
    id: 'L05',
    level: 1,
    title: 'Read a push button',
    minutes: 15,
    learn: ['digitalRead', 'if and else', 'INPUT_PULLUP'],
    intro: [
      'digitalRead() reads a pin. The result is HIGH or LOW.',
      'if runs code only when a condition is true. else runs the other code.',
      'Use == to compare two values. One = gives a value to a variable.'
    ],
    start: () => mk().gnd().led('LED1', '8', 13, 'red').done(L5('INPUT')),
    steps: [
      {
        id: 'put',
        place: ['button'],
        text: [
          'Drag the push button to the breadboard.',
          'It sits across the gap in the center. So its left side and its right side do not touch.'
        ],
        check: h => !!h.seated('button')
      },
      {
        id: 'wire',
        text: ['Connect one side of the button to pin 2.', 'Connect the other side to GND.'],
        hint: 'The two legs of the left column are always connected. Use one leg of the left column and one leg of the right column.',
        check: h => {
          const nl = h.nl,
            p2 = h.net('2', nl);
          return (
            h.parts('button').some(b => {
              const a = nl.netOf(b.id, '1a'),
                c = nl.netOf(b.id, '2a');
              return (a === p2 && c === nl.gnd) || (c === p2 && a === nl.gnd);
            }) || h.fail('One side must reach pin 2. The other side must reach GND.')
          );
        }
      },
      {
        id: 'float',
        text: [
          'Click Run, but do not press the button. The LED flickers.',
          'Open the Problems tab. It shows the cause.'
        ],
        run: true,
        check: h => h.sim.problems().some(p => p.code === 'P_FLOATING'),
        sol: () =>
          btn(mk().gnd().led('LED1', '8', 13, 'red'))
            .wire('2', 'a26')
            .toGnd('a28')
            .done(L5('INPUT'))
      },
      {
        id: 'pull',
        text: [
          'Pin 2 has no voltage when the button is open. Its value is then random.',
          'Change INPUT to INPUT_PULLUP. The Uno then connects pin 2 to 5V with an internal resistor.',
          'Click Run. Press the button with the mouse. The LED follows the button.'
        ],
        hint: 'pinMode(BUTTON, INPUT_PULLUP);',
        run: true,
        do: [
          [300, 'press', 'BTN1'],
          [700, 'release', 'BTN1']
        ],
        runMs: 1500,
        check: h => {
          if (!h.calls('pinMode', 2, 2)) return h.fail('The mode of pin 2 is not INPUT_PULLUP.');
          const b = h.first('button'),
            l = h.ledOn(8);
          if (!b || !l) return false;
          const on = h.lit(l, 0.3);
          if (h.held('d', b.down) > 80 && on) h.mark('on');
          if (h.held('u', !b.down) > 80 && !on) h.mark('off');
          return h.has('on', 'off') || h.fail('Press the button and release it.');
        }
      }
    ],
    solution: () =>
      btn(mk().gnd().led('LED1', '8', 13, 'red'))
        .wire('2', 'a26')
        .toGnd('a28')
        .done(L5('INPUT_PULLUP')),
    challenge: {
      text: [
        'Add a second button on pin 3.',
        'The LED is on only when both buttons are down.',
        'Hold the Shift key and click a button to keep it down.'
      ],
      hint: 'Use && between two conditions. It means "and".',
      run: true,
      do: [
        [200, 'press', 'BTN1'],
        [500, 'press', 'BTN2'],
        [800, 'release', 'BTN1'],
        [1100, 'release', 'BTN2']
      ],
      runMs: 2000,
      check: h => {
        const l = h.ledOn(8),
          b = h.parts('button').map(p => h.st(p));
        if (!l) return false;
        if (b.length < 2) return h.fail('There is only one button.');
        const n = b.filter(s => s.down).length,
          on = h.lit(l, 0.3);
        if (h.held('one', n === 1) > 80) {
          if (on) return h.fail('The LED is on with only one button.');
          h.mark('one');
        }
        if (h.held('two', n === 2) > 80 && on) h.mark('two');
        return h.has('one', 'two');
      },
      sol: () =>
        btn(mk().gnd().led('LED1', '8', 13, 'red'))
          .wire('2', 'a26')
          .toGnd('a28')
          .put('button', 'BTN2', 'f6')
          .wire('3', 'a6')
          .toGnd('a8')
          .done(
            'void setup() {\n  pinMode(2, INPUT_PULLUP);\n  pinMode(3, INPUT_PULLUP);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW && digitalRead(3) == LOW) {\n    digitalWrite(8, HIGH);\n  } else {\n    digitalWrite(8, LOW);\n  }\n}\n'
          )
    },
    wrap: [
      'With INPUT_PULLUP the pin is HIGH when the button is open. It is LOW when you press the button.',
      'An input that is not connected gives random values. This is a very common error.'
    ],
    real: ['If the button is always on, turn it by 90 degrees.']
  });

  // ---------------------------------------------------------------- Level 2
  const pot = (b, c = 4) => b.put('pot', 'POT1', 'e' + c, { pos: 0.5 });
  const potW = (b, c = 4) =>
    pot(b, c)
      .toGnd('a' + c)
      .to5V('a' + (c + 4))
      .wire('A0', 'a' + (c + 2), '#2f7fd6');
  const setPot = (...v) => v.map((x, i) => [200 + i * 500, 'set', 'POT1', 'pos', x]);
  lesson({
    id: 'L06',
    level: 2,
    title: 'Turn a knob',
    minutes: 10,
    learn: ['analogRead', 'Voltage divider', 'Plotter'],
    intro: [
      'digitalRead() knows only HIGH and LOW. analogRead() measures the voltage.',
      'The result goes from 0 (0 V) to 1023 (5 V). Only the pins A0 to A5 can do this.',
      'A potentiometer is a knob. Its center pin gives a voltage between its two end pins.'
    ],
    start: () =>
      mk()
        .power()
        .done(
          'void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  Serial.println(value);\n  delay(50);\n}\n'
        ),
    steps: [
      {
        id: 'put',
        place: ['pot'],
        text: [
          'Drag the potentiometer to the breadboard. This is the knob.',
          'Each of its three pins needs its own row.'
        ],
        check: h => !!h.seated('pot')
      },
      {
        id: 'wire',
        text: ['Connect the left pin of the knob to GND and the right pin to 5V.', 'Connect the center pin to A0.'],
        hint: 'The long rows at the bottom of the breadboard have GND (−) and 5V (+) already.',
        check: h => {
          const nl = h.nl,
            p = h.parts('pot')[0];
          if (!p) return h.fail('There is no knob.');
          const e = [nl.netOf(p.id, '1'), nl.netOf(p.id, '3')];
          if (!e.includes(nl.gnd) || !e.includes(nl.v5))
            return h.fail('One end pin must go to GND. The other end pin must go to 5V.');
          return nl.netOf(p.id, 'W') === h.net('A0', nl) || h.fail('The center pin does not reach A0.');
        }
      },
      {
        id: 'read',
        text: [
          'Click Run. Turn the knob fully left, then to the middle, then fully right.',
          'Open the Plotter tab. It draws the numbers as a line.'
        ],
        hint: 'Drag the knob, or select it and use its slider.',
        run: true,
        do: setPot(0, 0.5, 1),
        runMs: 2000,
        check: h => {
          const v = h.lastNum();
          if (v < 25) h.mark('lo');
          if (v > 420 && v < 600) h.mark('mid');
          if (v > 1000) h.mark('hi');
          return (
            h.has('lo', 'mid', 'hi') ||
            h.fail(`Values that you reached: ${['lo', 'mid', 'hi'].filter(k => h.has(k)).length} of 3.`)
          );
        }
      }
    ],
    solution: () =>
      potW(mk().power()).done(
        'void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  Serial.println(value);\n  delay(50);\n}\n'
      ),
    challenge: {
      text: ['Add an LED on pin 8.', 'It is on when the knob is past the middle.'],
      hint: 'Use if (value > 512).',
      run: true,
      do: setPot(0.2, 0.8, 0.2),
      runMs: 2000,
      check: h => {
        const l = h.ledOn(8),
          p = h.parts('pot')[0];
        if (!l) return false;
        const on = h.lit(l, 0.3),
          x = p.props.pos;
        if (h.held('a', x < 0.45 && !on) > 100) h.mark('off');
        if (h.held('b', x > 0.55 && on) > 100) h.mark('on');
        return h.has('on', 'off');
      },
      sol: () =>
        potW(mk().power())
          .led('LED1', '8', 17, 'red')
          .done(
            'void setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  Serial.println(value);\n  if (value > 512) {\n    digitalWrite(8, HIGH);\n  } else {\n    digitalWrite(8, LOW);\n  }\n  delay(50);\n}\n'
          )
    },
    wrap: ['The Uno has 1024 steps for 5 V. One step is about 0.005 V.'],
    real: ['The numbers move a little on a real board. This is normal.']
  });

  lesson({
    id: 'L07',
    level: 2,
    title: 'Fade an LED',
    minutes: 10,
    learn: ['PWM', 'analogWrite', 'for loop'],
    intro: [
      'A pin gives 0 V or 5 V only. PWM turns the pin on and off very fast.',
      'Your eye sees the average as brightness. analogWrite(pin, 0) is off and analogWrite(pin, 255) is full.',
      'Only the pins with a ~ mark can do this: 3, 5, 6, 9, 10 and 11.',
      'A for loop repeats code and counts at the same time.'
    ],
    start: () =>
      mk()
        .gnd()
        .led('LED1', '9', 13, 'blue')
        .done('void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(9, 20);\n}\n'),
    steps: [
      {
        id: 'half',
        text: [
          'Click Run. The LED is on, but it is not bright.',
          'Open the Scope tab and select pin 9. You see the short pulses.',
          'Change 20 to 128. The pin is then on for half of the time.'
        ],
        run: true,
        check: h => {
          const d = h.duty(9, 60);
          return (
            (d > 0.45 && d < 0.55) || h.fail(`Pin 9 is on for ${Math.round(d * 100)} % of the time. The goal is 50 %.`)
          );
        },
        sol: () =>
          mk()
            .gnd()
            .led('LED1', '9', 13, 'blue')
            .done('void setup() { pinMode(9, OUTPUT); }\nvoid loop() { analogWrite(9, 128); }')
      },
      {
        id: 'fade',
        text: [
          'Put a for loop in loop(). It counts from 0 to 255.',
          'Write the counter to pin 9. Wait 10 ms after each step.',
          'Click Run. The LED gets brighter and brighter.'
        ],
        hint: 'for (int i = 0; i <= 255; i++) {\n  analogWrite(9, i);\n  delay(10);\n}',
        run: true,
        runMs: 6000,
        check: h => {
          if (!h.uses('for')) return h.fail('The sketch has no for loop.');
          return h.ramp(9, 1) || h.fail('The brightness must go up in small steps.');
        }
      }
    ],
    solution: () =>
      mk()
        .gnd()
        .led('LED1', '9', 13, 'blue')
        .done(
          'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i <= 255; i++) {\n    analogWrite(9, i);\n    delay(10);\n  }\n}\n'
        ),
    challenge: {
      text: ['Make the LED go up and then down again, like a breath.'],
      hint: 'Use a second for loop that counts down: for (int i = 255; i >= 0; i--)',
      run: true,
      runMs: 9000,
      check: h => {
        return h.ramp(9, -1) || h.fail('The brightness must also go down in small steps.');
      },
      sol: () =>
        mk()
          .gnd()
          .led('LED1', '9', 13, 'blue')
          .done(
            'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i <= 255; i++) {\n    analogWrite(9, i);\n    delay(8);\n  }\n  for (int i = 255; i >= 0; i--) {\n    analogWrite(9, i);\n    delay(8);\n  }\n}\n'
          )
    },
    wrap: ['A for loop has three parts: start, condition and step.', 'PWM on pin 9 has 490 pulses each second.'],
    real: ['The ~ mark on the board shows the PWM pins.']
  });

  const L8c = b => potW(mk().power(), 4).led('LED1', '9', 16, 'yellow').done(b);
  lesson({
    id: 'L08',
    level: 2,
    title: 'A knob for brightness',
    minutes: 10,
    learn: ['map', 'Ranges of numbers'],
    intro: [
      'analogRead() gives 0 to 1023. analogWrite() needs 0 to 255.',
      'map() changes a number from one range to a different range.'
    ],
    start: () =>
      L8c(
        'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  int bright = value;    // Change this line.\n  analogWrite(9, bright);\n  delay(20);\n}\n'
      ),
    steps: [
      {
        id: 'see',
        text: ['Click Run. Turn the knob slowly from left to right.', 'The LED reaches full brightness too early.'],
        run: true,
        do: setPot(0, 0.4, 1),
        runMs: 2000,
        check: h => {
          const p = h.parts('pot')[0].props.pos;
          if (h.held('m', p > 0.3 && p < 0.7) > 60 && h.duty(9) > 0.95) h.mark('full');
          return h.has('full') || h.fail('Turn the knob to the middle.');
        },
        sol: () =>
          L8c('void setup() { pinMode(9, OUTPUT); }\nvoid loop() { analogWrite(9, analogRead(A0)); delay(20); }')
      },
      {
        id: 'map',
        text: [
          'Use map() to make bright: from 0 to 1023, to 0 to 255.',
          'Click Run. Test the knob at the left, in the middle and at the right.'
        ],
        hint: 'int bright = map(value, 0, 1023, 0, 255);',
        run: true,
        do: setPot(0, 0.5, 1),
        runMs: 2000,
        check: h => {
          const p = h.parts('pot')[0].props.pos,
            d = h.duty(9, 60);
          if (h.held('a', p < 0.03) > 120 && d < 0.05) h.mark('lo');
          if (h.held('b', p > 0.45 && p < 0.55) > 120 && d > 0.4 && d < 0.6) h.mark('mid');
          if (h.held('c', p > 0.97) > 120 && d > 0.95) h.mark('hi');
          return (
            h.has('lo', 'mid', 'hi') ||
            h.fail(`Pin 9 is on for ${Math.round(d * 100)} % of the time. The knob is at ${Math.round(p * 100)} %.`)
          );
        }
      }
    ],
    solution: () =>
      L8c(
        'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  int bright = map(value, 0, 1023, 0, 255);\n  analogWrite(9, bright);\n  delay(20);\n}\n'
      ),
    challenge: {
      text: ['Reverse the knob: left is bright and right is dark.'],
      hint: 'map() can also go from 255 to 0.',
      run: true,
      do: setPot(0, 1),
      runMs: 1500,
      check: h => {
        const p = h.parts('pot')[0].props.pos,
          d = h.duty(9, 60);
        if (h.held('a', p < 0.03) > 120 && d > 0.95) h.mark('hi');
        if (h.held('c', p > 0.97) > 120 && d < 0.05) h.mark('lo');
        return h.has('lo', 'hi');
      },
      sol: () =>
        L8c(
          'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  int bright = map(value, 0, 1023, 255, 0);\n  analogWrite(9, bright);\n  delay(20);\n}\n'
        )
    },
    wrap: ['map() uses whole numbers only. It removes the part after the decimal point.'],
    real: []
  });

  const L9 = b =>
    b.led('LED1', '8', 18, 'white').put('ldr', 'LDR1', 'e5', { lux: 300 }).put('resistor', 'R9', 'c7', { ohms: 10000 });
  const L9w = b => L9(b).to5V('a5').wire('A1', 'a7', '#2f7fd6').toGnd('a11');
  const setLux = (...v) => v.map((x, i) => [200 + i * 500, 'set', 'LDR1', 'lux', x]);
  lesson({
    id: 'L09',
    level: 2,
    title: 'Night light',
    minutes: 15,
    learn: ['Light sensor', 'Threshold', 'Measure first'],
    intro: [
      'A light sensor is a resistor. Much light gives a small resistance.',
      'The Uno measures voltage, not resistance. Two resistors in series make a voltage from it.',
      'A threshold is a limit value. Measure first, then select the limit.'
    ],
    start: () =>
      mk()
        .power()
        .led('LED1', '8', 18, 'white')
        .done(
          'void setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  int light = analogRead(A1);\n  Serial.println(light);\n  delay(100);\n}\n'
        ),
    steps: [
      {
        id: 'put',
        place: ['ldr', 'resistor'],
        text: [
          'Drag the light sensor and the 10 kΩ resistor to the breadboard.',
          'One leg of the sensor and one leg of the resistor share a row.'
        ],
        check: h => {
          const l = h.seated('ldr');
          if (!l) return false;
          const nl = h.nl,
            r = h
              .parts('resistor')
              .find(q => ['A', 'B'].some(a => ['A', 'B'].some(b => nl.netOf(q.id, a) === nl.netOf(l.id, b))));
          if (!r) return h.fail('The light sensor and a resistor do not share a row.');
          return +r.props.ohms === 10000 || h.fail('This resistor must have 10 kΩ. Select it to change its value.');
        }
      },
      {
        id: 'wire',
        text: [
          'Connect the free leg of the light sensor to 5V.',
          'Connect the row that both parts share to A1.',
          'Connect the free leg of the 10 kΩ resistor to GND.'
        ],
        check: h => {
          const nl = h.nl,
            l = h.parts('ldr')[0],
            a1 = h.net('A1', nl);
          if (!l) return h.fail('There is no light sensor.');
          const e = [nl.netOf(l.id, 'A'), nl.netOf(l.id, 'B')];
          if (!e.includes(a1)) return h.fail('A1 does not reach the light sensor.');
          const o = e.find(n => n !== a1);
          if (o !== nl.v5 && o !== nl.gnd) return h.fail('The free leg of the light sensor has no 5V.');
          const want = o === nl.v5 ? nl.gnd : nl.v5;
          return (
            h.parts('resistor').some(r => {
              const x = [nl.netOf(r.id, 'A'), nl.netOf(r.id, 'B')];
              return x.includes(a1) && x.includes(want);
            }) || h.fail('The 10 kΩ resistor must go from A1 to GND.')
          );
        }
      },
      {
        id: 'read',
        text: [
          'Click Run. Select the light sensor and set the light to 20 lux, then to 500 lux.',
          'Write down the two numbers from the Serial tab.'
        ],
        run: true,
        do: setLux(20, 500),
        runMs: 1500,
        check: h => {
          const x = h.parts('ldr')[0].props.lux;
          if (h.held('a', x <= 25) > 200) h.mark('dark');
          if (h.held('b', x >= 450) > 200) h.mark('light');
          return h.has('dark', 'light') || h.fail('Set the light to a low value and to a high value.');
        }
      },
      {
        id: 'code',
        text: [
          'Select a limit between your two numbers.',
          'Turn the LED on when it is dark. Turn it off when there is light.'
        ],
        hint: 'if (light < 700) {\n  digitalWrite(8, HIGH);\n} else {\n  digitalWrite(8, LOW);\n}',
        run: true,
        do: setLux(20, 500),
        runMs: 2000,
        check: h => {
          const l = h.ledOn(8);
          if (!l) return false;
          const x = h.parts('ldr')[0].props.lux,
            on = h.lit(l, 0.3);
          if (h.held('a', x <= 25 && on) > 200) h.mark('dark');
          if (h.held('b', x >= 450 && !on) > 200) h.mark('light');
          return h.has('dark', 'light') || h.fail('Test with 20 lux and with 500 lux.');
        }
      }
    ],
    solution: () =>
      L9w(mk().power()).done(
        'void setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  int light = analogRead(A1);\n  Serial.println(light);\n  if (light < 700) {\n    digitalWrite(8, HIGH);\n  } else {\n    digitalWrite(8, LOW);\n  }\n  delay(100);\n}\n'
      ),
    challenge: {
      text: [
        'At the limit, a light can turn on and off again and again. Two limits prevent this.',
        'Turn the LED on below 600. Turn it off above 800. Between them, change nothing.',
        'Test: 20 lux, 54 lux, 500 lux, 54 lux.'
      ],
      hint: 'Use two if statements and no else.',
      run: true,
      do: setLux(20, 54, 500, 54),
      runMs: 3000,
      check: h => {
        const l = h.ledOn(8);
        if (!l) return false;
        const x = h.parts('ldr')[0].props.lux,
          on = h.lit(l, 0.3);
        const z = x <= 25 ? 'dark' : x >= 450 ? 'light' : x >= 45 && x <= 65 ? 'mid' : null;
        const q = h.seq('z', z);
        const from = q[q.length - 2];
        if (h.held('m1', z === 'mid' && from === 'dark' && on) > 200) h.mark('stayOn');
        if (h.held('m2', z === 'mid' && from === 'light' && !on) > 200) h.mark('stayOff');
        return h.has('stayOn', 'stayOff');
      },
      sol: () =>
        L9w(mk().power()).done(
          'void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  int light = analogRead(A1);\n  if (light < 600) {\n    digitalWrite(8, HIGH);\n  }\n  if (light > 800) {\n    digitalWrite(8, LOW);\n  }\n  delay(100);\n}\n'
        )
    },
    wrap: [
      'Always print the sensor value first. Then select your limit.',
      'Two limits are called hysteresis. A heater in a room uses this too.'
    ],
    real: ['Each room has different light. Measure your own values.']
  });

  const L10 = b => b.led('LED1', '8', 18, 'red').put('tmp36', 'TMP1', 'e6', { temp: 24 });
  const L10w = b => L10(b).to5V('a6').wire('A2', 'a7', '#2f7fd6').toGnd('a8');
  const setT = (...v) => v.map((x, i) => [200 + i * 900, 'set', 'TMP1', 'temp', x]);
  const T10 = extra =>
    `void setup() {\n  Serial.begin(9600);\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A2);\n  float voltage = value * 5.0 / 1024;\n  float temperature = (voltage - 0.5) * 100;\n  Serial.println(temperature);\n${extra}  delay(200);\n}\n`;
  lesson({
    id: 'L10',
    level: 2,
    title: 'Thermometer',
    minutes: 15,
    learn: ['float', 'Formulas'],
    intro: [
      'float is a type for numbers with a decimal point.',
      'The TMP36 sensor gives 0.5 V at 0 °C. Each degree adds 0.01 V.',
      'So the temperature is (voltage − 0.5) × 100.'
    ],
    start: () =>
      mk()
        .power()
        .led('LED1', '8', 18, 'red')
        .done(
          'void setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  int value = analogRead(A2);\n  float voltage = value * 5.0 / 1024;\n  Serial.println(voltage);\n  delay(200);\n}\n'
        ),
    steps: [
      {
        id: 'put',
        place: ['tmp36'],
        text: ['Drag the temperature sensor to the breadboard.', 'Each of its three pins needs its own row.'],
        check: h => !!h.seated('tmp36')
      },
      {
        id: 'wire',
        text: ['Connect the left pin of the sensor to 5V and the right pin to GND.', 'Connect the center pin to A2.'],
        check: h => {
          const s = h.powered('tmp36');
          return s ? h.same(s.id + '.OUT', 'A2') || h.fail('The center pin does not reach A2.') : false;
        }
      },
      {
        id: 'volt',
        text: ['Click Run. The Serial tab shows the voltage.', 'At 24 °C it is about 0.74 V.'],
        run: true,
        check: h => {
          const v = h.lastNum(),
            t = h.parts('tmp36')[0].props.temp;
          return Math.abs(v - (0.5 + t * 0.01)) < 0.02;
        },
        sol: () =>
          L10w(mk().power()).done(
            'void setup() { Serial.begin(9600); }\nvoid loop() { Serial.println(analogRead(A2) * 5.0 / 1024); delay(200); }'
          )
      },
      {
        id: 'temp',
        text: ['Calculate the temperature with the formula. Print it.', 'Test with a cold value and with a hot value.'],
        hint: 'float temperature = (voltage - 0.5) * 100;',
        run: true,
        do: setT(10, 35),
        runMs: 3000,
        check: h => {
          const v = h.lastNum(),
            t = h.parts('tmp36')[0].props.temp,
            ok = Math.abs(v - t) < 1.6;
          if (ok && t <= 15) h.mark('cold');
          if (ok && t >= 30) h.mark('hot');
          return (
            h.has('cold', 'hot') ||
            h.fail(
              ok
                ? 'Correct. Now test below 15 °C and above 30 °C.'
                : `The sketch prints ${v}, but the sensor is at ${t} °C.`
            )
          );
        }
      }
    ],
    solution: () => L10w(mk().power()).done(T10('')),
    challenge: {
      text: ['Turn on the LED on pin 8 when the temperature is above 30 °C.'],
      run: true,
      do: setT(20, 40),
      runMs: 2500,
      check: h => {
        const l = h.ledOn(8);
        if (!l) return false;
        const t = h.parts('tmp36')[0].props.temp,
          on = h.lit(l, 0.3);
        if (h.held('a', t < 27 && !on) > 300) h.mark('off');
        if (h.held('b', t > 33 && on) > 300) h.mark('on');
        return h.has('on', 'off');
      },
      sol: () =>
        L10w(mk().power()).done(
          T10('  if (temperature > 30) {\n    digitalWrite(8, HIGH);\n  } else {\n    digitalWrite(8, LOW);\n  }\n')
        )
    },
    wrap: [
      'Write 5.0 and not 5. The point tells the Uno to use decimal numbers.',
      '7 / 2 is 3 on the Uno. 7 / 2.0 is 3.5.'
    ],
    real: ['Touch the sensor after you connect it. If it is hot, remove the power and turn it around.']
  });

  const rgb = code =>
    mk()
      .gnd()
      .put('rgb', 'RGB1', 'h12')
      .put('resistor', 'R1', 'f12', {}, 90)
      .put('resistor', 'R2', 'f14', {}, 90)
      .put('resistor', 'R3', 'f15', {}, 90)
      .wire('11', 'a12', '#d5342b')
      .wire('10', 'a14', '#3c9a45')
      .wire('9', 'a15', '#2f7fd6')
      .toGnd('g13')
      .done(code);
  const color = h => {
    const s = h.first('rgb');
    return s ? ['R', 'G', 'B'].map(k => s[k].b) : [0, 0, 0];
  };
  lesson({
    id: 'L11',
    level: 2,
    title: 'Color mixer',
    minutes: 15,
    learn: ['Your own function', 'Parameters'],
    intro: [
      'An RGB LED has a red, a green and a blue LED in one part.',
      'A function is a group of lines with a name. You can use it many times.',
      'Parameters are values that you give to a function.'
    ],
    start: () =>
      rgb(
        'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(RED, 255);\n  analogWrite(GREEN, 0);\n  analogWrite(BLUE, 0);\n  delay(500);\n}\n'
      ),
    steps: [
      {
        id: 'run',
        text: ['Click Run. The LED is red.', 'Change the three numbers to 255, 80, 0. The LED is then orange.'],
        run: true,
        check: h => {
          const [r, g, b] = color(h);
          return r > 0.5 && g > 0.15 && g < r && b < 0.05;
        },
        sol: () =>
          rgb(
            'void setup() { }\nvoid loop() { analogWrite(11, 255); analogWrite(10, 80); analogWrite(9, 0); delay(500); }'
          )
      },
      {
        id: 'fn',
        text: [
          'Write a function below loop(): void setColor(int r, int g, int b)',
          'Move the three analogWrite lines into it. Use r, g and b as values.',
          'In loop(), show three different colors with setColor().'
        ],
        hint: 'void setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}',
        run: true,
        runMs: 4000,
        check: h => {
          if (!h.functions(3).length) return h.fail('The sketch has no function with three parameters.');
          const s = h.seq(
            'c',
            color(h)
              .map(x => Math.round(x * 2))
              .join('')
          );
          return new Set(s).size >= 3 || h.fail('Show three different colors.');
        }
      }
    ],
    solution: () =>
      rgb(
        'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  setColor(255, 0, 0);     // red\n  delay(500);\n  setColor(255, 80, 0);    // orange\n  delay(500);\n  setColor(120, 0, 255);   // purple\n  delay(500);\n}\n\nvoid setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}\n'
      ),
    challenge: {
      text: ['Change slowly from red to green to blue. There must be no jumps.'],
      hint: 'In a for loop, one color goes down while the next color goes up: setColor(255 - i, i, 0);',
      run: true,
      runMs: 8000,
      check: h => {
        const c = color(h).map(x => Math.round(x * 5));
        const s = h.seq('c', c.join(','));
        return new Set(s).size >= 12 || h.fail(`You reached ${new Set(s).size} of 12 color steps.`);
      },
      sol: () =>
        rgb(
          'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i <= 255; i++) {\n    setColor(255 - i, i, 0);\n    delay(5);\n  }\n  for (int i = 0; i <= 255; i++) {\n    setColor(0, 255 - i, i);\n    delay(5);\n  }\n  for (int i = 0; i <= 255; i++) {\n    setColor(i, 0, 255 - i);\n    delay(5);\n  }\n}\n\nvoid setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}\n'
        )
    },
    wrap: ['Functions make a sketch short and clear. Give each function one task.'],
    real: ['The longest leg of the RGB LED is the common cathode. It goes to GND.']
  });

  const bz = b => b.put('buzzer', 'BZ1', 'e18');
  const bzW = b => bz(b).wire('7', 'a18', '#e06a1b').toGnd('a21');
  const NOTES = 'int notes[] = {262, 294, 330, 349, 392};\nint count = sizeof(notes) / sizeof(notes[0]);\n';
  lesson({
    id: 'L12',
    level: 2,
    title: 'Play a melody',
    minutes: 15,
    learn: ['tone', 'Arrays'],
    intro: [
      'Sound is a fast vibration. tone(pin, 440) makes 440 vibrations each second.',
      'An array is a list of values with one name. notes[0] is the first value.'
    ],
    start: () =>
      mk().gnd().done('void setup() {\n  tone(7, 262);\n  delay(300);\n  noTone(7);\n}\n\nvoid loop() {\n\n}\n'),
    steps: [
      { id: 'put', place: ['buzzer'], text: ['Drag the buzzer to the breadboard.'], check: h => !!h.seated('buzzer') },
      {
        id: 'wire',
        text: [
          'Connect the + pin of the buzzer to pin 7.',
          'Connect the other pin to GND.',
          'Click Run. You hear one note.'
        ],
        hint: 'No sound? Click the speaker button at the top.',
        run: true,
        check: h => {
          const s = h.first('buzzer');
          return !!s && s.f > 200;
        },
        sol: () => bzW(mk().gnd()).done('void setup() { tone(7, 262); }\nvoid loop() { }')
      },
      {
        id: 'array',
        text: [
          'Make an array above setup(): int notes[] = {262, 294, 330, 349, 392};',
          'Play all notes with a for loop. Each note is 250 ms long.'
        ],
        hint: 'for (int i = 0; i < 5; i++) {\n  tone(7, notes[i]);\n  delay(250);\n}\nnoTone(7);',
        run: true,
        runMs: 3000,
        check: h => {
          if (!h.declares('array').length) return h.fail('The sketch has no array.');
          const s = h.first('buzzer');
          if (!s) return false;
          const q = h.seq('f', s.f ? Math.round(s.f / 8) : null);
          return new Set(q).size >= 5 || h.fail(`You played ${new Set(q).size} of 5 different notes.`);
        }
      }
    ],
    solution: () =>
      bzW(mk().gnd()).done(
        NOTES +
          '\nvoid setup() {\n  for (int i = 0; i < count; i++) {\n    tone(7, notes[i]);\n    delay(250);\n  }\n  noTone(7);\n}\n\nvoid loop() {\n\n}\n'
      ),
    challenge: {
      text: [
        'Make a doorbell. Add a button on pin 2.',
        'The buzzer is quiet. When you press the button, it plays two notes or more.'
      ],
      hint: 'Use INPUT_PULLUP. Play the notes inside if (digitalRead(2) == LOW).',
      run: true,
      do: [
        [800, 'press', 'BTN1'],
        [1000, 'release', 'BTN1']
      ],
      runMs: 3000,
      check: h => {
        const s = h.first('buzzer'),
          b = h.first('button');
        if (!s || !b) return h.fail('You need a buzzer and a button.');
        if (!b.n) {
          if (s.f) h.data.early = true;
          else if (h.held('q', !s.f) > 300) h.mark('quiet');
        }
        if (h.data.early) return h.fail('The buzzer must be quiet before you press the button. Click Run again.');
        const q = h.seq('f', b.n && s.f ? Math.round(s.f / 8) : null);
        return h.has('quiet') && new Set(q).size >= 2;
      },
      sol: () =>
        bzW(mk().gnd())
          .put('button', 'BTN1', 'f6')
          .wire('2', 'a6')
          .toGnd('a8')
          .done(
            'void setup() {\n  pinMode(2, INPUT_PULLUP);\n}\n\nvoid loop() {\n  if (digitalRead(2) == LOW) {\n    tone(7, 660);\n    delay(400);\n    tone(7, 520);\n    delay(600);\n    noTone(7);\n  }\n}\n'
          )
    },
    wrap: [
      'The first index of an array is 0. The last index of 5 values is 4.',
      'sizeof(notes) / sizeof(notes[0]) gives the number of values.'
    ],
    real: ['Use a passive buzzer. An active buzzer has only one tone.']
  });
})();
