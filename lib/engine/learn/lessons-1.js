// Level 1: Start. Level 2: Signals.
// Each step has text for the learner and a check. "run: true" means that the check looks at the running circuit.
// "do" and "sol" are the user actions and the project that solves the step. The guide and the tests use them.
// "person: true" means that only a person can do the actions of the step, for example in a memory game.
// "keeps" lists what the finished work must still do, for the check of a teacher: names of steps, or more steps.
// "play" is a player that looks at the circuit, for a sketch with random times. It replaces "do" in the check of a teacher.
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
    make: 'You make a small light on the board go on and off.',
    made: 'a light that blinks as fast as you want',
    minutes: 5,
    learn: ['setup and loop', 'digitalWrite', 'delay'],
    words: ['uno', 'sketch', 'led', 'pin', 'run'],
    intro: [
      'The Arduino Uno is a small computer.',
      'A sketch is a list of commands for the Uno. It is in the panel on the right.'
    ],
    start: () =>
      bare(
        'void setup() {\n  pinMode(13, OUTPUT);      // Pin 13 is an output.\n}\n\nvoid loop() {\n  digitalWrite(13, HIGH);   // LED on\n  delay(1000);              // Wait 1 second.\n  digitalWrite(13, LOW);    // LED off\n  delay(1000);\n}\n'
      ),
    steps: [
      {
        id: 'run',
        title: 'Start the sketch',
        text: ['Click Run.', 'Then look at the board. Find the small light with the letter L.'],
        see: 'The light L goes on for 1 second. Then it goes off for 1 second.',
        because: 'The sketch switches pin 13 on, waits, switches it off and waits. Then loop() starts again.',
        at: [{ ui: 'run' }, { area: 'L', when: 'running' }],
        run: true,
        check: h => h.edges(13).length >= 3
      },
      {
        id: 'fast',
        title: 'Make it blink faster',
        text: ['Change each 1000 to 200. Then click Run.', 'The number is in two lines. It is the time to wait.'],
        see: 'The light L blinks 5 times faster.',
        because: 'delay(200) waits 200 milliseconds. 1000 milliseconds are 1 second.',
        hint: 'Click behind 1000. Delete it. Type 200. Do this in the two lines.',
        at: [{ code: 'delay(1000)', mark: '1000', all: true }, { ui: 'run' }],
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
      title: 'Two flashes',
      text: ['Make two short flashes. Then make a pause of 1 second.'],
      see: 'The light L goes on two times fast. Then it stays off for 1 second.',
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
      'HIGH switches a pin on. LOW switches it off.',
      'delay() makes the sketch wait. The number is in milliseconds.'
    ],
    more: ['HIGH puts 5 V on the pin. LOW puts 0 V on the pin.', 'setup() runs one time. loop() runs again and again.'],
    real: ['A new Uno often blinks before you upload a sketch. Change the times to see that your sketch runs.']
  });

  const L2 =
    'void setup() {\n  pinMode(8, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(8, HIGH);\n  delay(500);\n  digitalWrite(8, LOW);\n  delay(500);\n}\n';
  lesson({
    id: 'L02',
    level: 1,
    title: 'Your first circuit',
    make: 'You build a circuit with a red LED. Your sketch makes it blink.',
    made: 'a circuit with a red LED that blinks',
    minutes: 15,
    learn: ['Breadboard rows', 'LED direction', 'Resistor'],
    words: ['circuit', 'breadboard', 'row', 'led', 'leg', 'resistor', 'current', 'wire', 'gnd'],
    intro: [
      'A circuit is a closed path for electricity. It goes from a pin, through the parts, to GND.',
      'A breadboard holds the parts. You push their legs into its holes.'
    ],
    start: () => mk().done(L2),
    steps: [
      {
        id: 'led',
        title: 'Put the LED on the breadboard',
        place: ['led'],
        text: [
          'Drag the red LED to the yellow mark on the breadboard.',
          'The LED has two legs. Each leg goes into a different row.'
        ],
        see: 'The LED stays on the breadboard. The yellow mark goes away.',
        because:
          'The 5 holes of one short row are connected inside the breadboard. Legs in the same row touch each other.',
        try: 'Point at a hole. The simulator shows all holes that are connected to it.',
        hint: 'You can also click the LED and then click the yellow mark.',
        check: h => !!h.seated('led')
      },
      {
        id: 'res',
        title: 'Add the resistor',
        place: ['led', 'resistor'],
        text: [
          'Drag the resistor to the yellow mark.',
          'One leg of the resistor goes into the same row as one leg of the LED.'
        ],
        see: 'The resistor and the LED share one row.',
        because:
          'A resistor makes the current small. Current is the flow of electricity. Too much current breaks an LED.',
        hint: 'The same row means the same number, and the same half of the breadboard.',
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
        title: 'Connect two wires',
        text: [
          'Make the two wires in the list below.',
          'Press on the first hole. Drag to the second hole. Then release.'
        ],
        see: 'Each wire in the list gets a tick.',
        because:
          'The path is closed now: pin 8, resistor, LED, GND. Electricity goes into the long leg (+) and out of the short leg (−).',
        hint: 'You can also click the first hole and then the second hole.',
        check: h => !!h.ledOn(8)
      },
      {
        id: 'run',
        title: 'Start the sketch',
        text: ['Click Run.', 'Look at your LED.'],
        see: 'Your LED blinks 1 time each second.',
        because: 'The sketch switches pin 8 on and off. The current goes through the resistor and the LED to GND.',
        try: 'Click the LED. A card shows its current.',
        at: [{ ui: 'run' }, { part: 'LED1', when: 'running' }],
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
        title: 'Experiment: no resistor',
        drop: ['resistor'],
        text: [
          'Do the three actions in the list below.',
          'You remove the resistor. A wire takes its place.',
          'If the sketch does not run, click Run.'
        ],
        see: 'The LED goes dark. It shows a red warning sign.',
        because: 'With no resistor the current is too large. The LED burns. A real LED breaks in the same way.',
        hint: 'To remove the resistor, click it and press Delete. You can also drag it down to the parts list.',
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
        title: 'Repair the circuit',
        text: ['Click Undo until the resistor is back. Then click Run.', 'Undo takes back your last action.'],
        see: 'A new LED blinks again.',
        because: 'In the simulator a burned LED costs nothing. With real parts, always use a resistor.',
        at: [{ ui: 'undo' }, { ui: 'run' }],
        run: true,
        undo: true,
        check: h => {
          const l = h.ledOn(8);
          if (!l) return false;
          h.mark(h.lit(l, 0.3) ? 'on' : 'off');
          return h.has('on', 'off') || h.fail('The LED must blink.');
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
      title: 'A second LED',
      text: ['Add a second LED on pin 9.', 'It must be on when the first LED is off.'],
      see: 'The two LEDs blink in turns.',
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
    wrap: ['An LED always needs a resistor.', 'A circuit needs a closed path from a pin to GND.'],
    more: [
      'The current is the voltage divided by the resistance.',
      'Here: (5 V − 1.8 V) / 220 Ω is about 13 mA.',
      'A pin can break too if the current is too large.'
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
  // The commas keep "red" and "red+yellow" apart.
  const inOrder = (AS.lightsInOrder = (a, want) => `,${a.join()},`.includes(`,${want.join()},`));
  lesson({
    id: 'L03',
    level: 1,
    title: 'Traffic light',
    make: 'You make a traffic light with three LEDs.',
    made: 'a traffic light that goes red, green, yellow',
    minutes: 15,
    learn: ['const int names', 'More outputs', 'Steps in time'],
    words: ['name', 'resistor', 'pin'],
    intro: [
      'The three LEDs and their resistors are on the breadboard already.',
      'In the sketch each pin has a name. RED is the name of pin 10.'
    ],
    start: () =>
      three().done(
        'const int RED = 10;\nconst int YELLOW = 9;\nconst int GREEN = 8;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(YELLOW, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n}\n\nvoid loop() {\n  digitalWrite(RED, HIGH);\n  delay(2000);\n  digitalWrite(RED, LOW);\n\n  // Add the green light here.\n\n  // Add the yellow light here.\n\n}\n'
      ),
    steps: [
      {
        id: 'wire',
        title: 'Connect the three LEDs',
        text: ['Make the three wires in the list below.', 'Each wire goes from a pin to the resistor of one LED.'],
        see: 'Each wire in the list gets a tick.',
        because: 'Each LED has its own pin now. So the sketch can switch each LED alone.',
        hint: 'Pin 10 is for red, pin 9 is for yellow and pin 8 is for green.',
        check: h => !!(h.ledOn(10) && h.ledOn(9) && h.ledOn(8))
      },
      {
        id: 'code',
        title: 'Add green and yellow',
        text: [
          'Copy the three lines of RED to the two marked places. Then click Run.',
          'In the first copy, change RED to GREEN.',
          'In the second copy, change RED to YELLOW and 2000 to 1000.'
        ],
        see: 'The lights go in this order: red, green, yellow, red.',
        because: 'The Uno does the lines from top to bottom. The order of the lines is the order of the lights.',
        hint: 'digitalWrite(GREEN, HIGH);\ndelay(2000);\ndigitalWrite(GREEN, LOW);\n\ndigitalWrite(YELLOW, HIGH);\ndelay(1000);\ndigitalWrite(YELLOW, LOW);',
        at: [
          { code: '// Add the green light here.', until: 'GREEN,\\s*HIGH' },
          { code: '// Add the yellow light here.', until: 'YELLOW,\\s*HIGH' },
          { ui: 'run' }
        ],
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
      title: 'Red and yellow together',
      text: ['Many countries show red and yellow together before green.', 'Add this step for 1 second.'],
      see: 'The order is: red, red with yellow, green, yellow.',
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
    wrap: ['A name for a pin makes the sketch easy to read.', 'To use a different pin, you change one line only.'],
    more: ['const int RED = 10; gives pin 10 the name RED.', 'The word const means that the value cannot change.'],
    real: ['Each LED needs its own resistor.']
  });

  lesson({
    id: 'L04',
    level: 1,
    title: 'Talk to your board',
    make: 'Your board sends text to your screen. Then it counts.',
    made: 'a board that counts on your screen',
    minutes: 10,
    learn: ['Serial Monitor', 'Variables', 'Math'],
    words: ['serial', 'variable', 'uno'],
    intro: [
      'The Uno can send text to your computer. The Serial tab below the sketch shows this text.',
      'Use it to see what your sketch does.'
    ],
    start: () =>
      bare(
        'void setup() {\n  Serial.begin(9600);        // Start the connection.\n  Serial.println("Hello");\n}\n\nvoid loop() {\n\n}\n'
      ),
    steps: [
      {
        id: 'hello',
        title: 'Read the first message',
        text: ['Click Run.', 'Then look at the Serial tab below the sketch.'],
        see: 'The Serial tab shows the word Hello.',
        because:
          'Serial.println("Hello") sends the text between the quote marks. It is in setup(), so it runs one time.',
        at: [{ ui: 'run' }, { ui: 'tab:serial' }],
        run: true,
        check: h => h.lines().length > 0
      },
      {
        id: 'count',
        title: 'Make the board count',
        text: [
          'Type this line above setup().',
          'int count = 1;',
          'Type these three lines in loop(). Then click Run.',
          'Serial.println(count);\ncount = count + 1;\ndelay(500);'
        ],
        see: 'The Serial tab shows 1, 2, 3 and more. Each number is on a new line.',
        because:
          'count is a variable. A variable is a box with a name. It holds a number, and the sketch can change it.',
        hint: 'The three lines go between the { and the } of loop().',
        at: [
          { code: 'void setup()', until: 'int\\s+count' },
          { code: 'void loop() {', until: 'println\\s*\\(\\s*count' },
          { ui: 'run' }
        ],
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
      title: 'The table of 7',
      text: ['Print the table of 7: 7, 14, 21 up to 70.', 'Print each result on its own line.'],
      see: 'The Serial tab shows ten lines. The last number is 70.',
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
      'println() goes to a new line after the text. print() stays on the same line.',
      'A variable holds a value. Your sketch can change it.'
    ],
    more: [
      'int is a type for whole numbers.',
      'An int on the Uno holds −32768 to 32767. A larger number becomes wrong.'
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
    make: 'You make an LED that goes on when you press a button.',
    made: 'an LED that follows a push button',
    minutes: 15,
    learn: ['digitalRead', 'if and else', 'INPUT_PULLUP'],
    words: ['button', 'input', 'gnd', 'high-low'],
    intro: [
      'A push button connects its two sides while you press it.',
      'The LED and its resistor are on the breadboard already.'
    ],
    start: () => mk().gnd().led('LED1', '8', 13, 'red').done(L5('INPUT')),
    steps: [
      {
        id: 'put',
        title: 'Put the button on the breadboard',
        place: ['button'],
        text: [
          'Drag the push button to the yellow mark.',
          'The button sits across the gap in the middle of the breadboard.'
        ],
        see: 'The button stays on the breadboard.',
        because: 'The gap keeps the left legs and the right legs apart. Only a press connects them.',
        check: h => !!h.seated('button')
      },
      {
        id: 'wire',
        title: 'Connect the button',
        text: [
          'Make the two wires in the list below.',
          'One side of the button goes to pin 2. The other side goes to GND.',
          'The − row of the breadboard is connected to GND already.'
        ],
        see: 'Each wire in the list gets a tick.',
        because: 'A press connects pin 2 to GND. GND is 0 V, so the pin reads LOW.',
        hint: 'Use one leg of the left column and one leg of the right column. The two legs of one column are always connected.',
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
        title: 'Find the problem',
        text: ['Click Run. Do not press the button.', 'Look at the LED. Then open the Problems tab.'],
        see: 'The LED flickers. The Problems tab shows a warning about pin 2.',
        because: 'Pin 2 is connected to nothing while the button is open. Then it reads random values.',
        at: [{ ui: 'run' }, { part: 'LED1', when: 'running' }, { ui: 'tab:prob' }],
        run: true,
        repairedBy: 'pull',
        check: h => h.sim.problems().some(p => p.code === 'P_FLOATING'),
        sol: () =>
          btn(mk().gnd().led('LED1', '8', 13, 'red'))
            .wire('2', 'a26')
            .toGnd('a28')
            .done(L5('INPUT'))
      },
      {
        id: 'pull',
        title: 'Repair it with INPUT_PULLUP',
        text: [
          'Change INPUT to INPUT_PULLUP in line 5. Then click Run.',
          'Press the button on the breadboard. Hold it, then release it.'
        ],
        see: 'The LED is on while you hold the button. It goes off when you release it.',
        because: 'INPUT_PULLUP connects pin 2 to 5 V inside the Uno. So the pin reads HIGH until a press makes it LOW.',
        hint: 'pinMode(BUTTON, INPUT_PULLUP);',
        at: [{ code: 'pinMode(BUTTON, INPUT)', mark: 'INPUT' }, { ui: 'run' }],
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
          if (h.held('u', !b.down) > 80 && h.has('on')) {
            if (on) return h.fail('The LED must go off when you release the button.');
            h.mark('off');
          }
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
      title: 'Two buttons',
      text: [
        'Add a second button on pin 3.',
        'The LED is on only when the two buttons are down.',
        'Hold the Shift key and click a button to keep it down.'
      ],
      see: 'One button alone does nothing. The two buttons together switch the LED on.',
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
          h.mark(h.has('two') ? 'off' : 'one');
        }
        if (h.held('two', n === 2) > 80 && on) h.mark('two');
        return h.has('one', 'two', 'off') || h.fail('Press one button, then the two buttons. Then release one.');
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
      'An input pin must always be connected to something. INPUT_PULLUP does this for you.',
      'With INPUT_PULLUP a pressed button reads LOW.'
    ],
    more: [
      'digitalRead() reads a pin. The result is HIGH or LOW.',
      'if runs code only when a condition is true. else runs the other code.',
      'Use == to compare two values. One = gives a value to a variable.'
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
    make: 'You turn a knob, and the numbers on your screen change.',
    made: 'a knob that the Uno can read',
    minutes: 10,
    learn: ['analogRead', 'Voltage divider', 'Plotter'],
    words: ['voltage', 'row', 'analog', 'pin'],
    intro: [
      'A potentiometer is a knob with three pins. The center pin gives a voltage between 0 V and 5 V.',
      'You turn the knob, and this voltage changes. The Uno can measure it.'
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
        title: 'Put the knob on the breadboard',
        place: ['pot'],
        text: ['Drag the potentiometer to the yellow mark.', 'Each of its three pins goes into a different row.'],
        see: 'The knob stays on the breadboard.',
        because: 'Pins in the same row touch each other. So each pin needs its own row.',
        check: h => !!h.seated('pot')
      },
      {
        id: 'wire',
        title: 'Connect three wires',
        text: [
          'Make the three wires in the list below.',
          'The two end pins go to GND and 5V. The center pin goes to A0.'
        ],
        see: 'Each wire in the list gets a tick.',
        because: 'One end of the knob has 0 V now. The other end has 5 V. The center pin gives a voltage between them.',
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
        title: 'Watch the numbers',
        text: [
          'Click Run. Then turn the knob fully left, to the middle and fully right.',
          'To turn the knob, drag its round part in a circle.',
          'The Plotter tab draws the numbers as a line.'
        ],
        see: 'The numbers go from 0 to 1023. The line follows the knob.',
        because: 'analogRead(A0) measures the voltage on pin A0. 0 V gives 0, and 5 V gives 1023.',
        hint: 'Select the knob to get a slider. Move the slider from one end to the other end.',
        at: [{ ui: 'run' }, { ui: 'tab:plot' }],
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
      title: 'A light for the knob',
      text: ['Add an LED with a resistor on pin 8.', 'The LED is on when the knob is past the middle.'],
      see: 'You turn the knob to the right, and the LED goes on.',
      hint: 'Use if (value > 512).',
      run: true,
      keeps: ['read'],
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
    wrap: ['analogRead() gives a number from 0 to 1023.', 'Only the pins A0 to A5 can measure a voltage.'],
    more: ['digitalRead() knows only HIGH and LOW. analogRead() knows 1024 steps.', 'One step is about 0.005 V.'],
    real: ['The numbers move a little on a real board. This is normal.']
  });

  lesson({
    id: 'L07',
    level: 2,
    title: 'Fade an LED',
    make: 'You make an LED that goes slowly from dark to bright.',
    made: 'an LED that gets bright slowly',
    minutes: 10,
    learn: ['PWM', 'analogWrite', 'for loop'],
    words: ['pwm', 'pin', 'loopword'],
    intro: [
      'A pin is on or off. It cannot be half on.',
      'But the Uno can switch a pin on and off very fast. Your eye then sees a light that is less bright.'
    ],
    start: () =>
      mk()
        .gnd()
        .led('LED1', '9', 13, 'blue')
        .done('void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(9, 20);\n}\n'),
    steps: [
      {
        id: 'half',
        title: 'Make it half bright',
        text: [
          'Change 20 to 128. Then click Run.',
          'The number goes from 0 to 255. 0 is off, and 255 is fully bright.'
        ],
        see: 'The LED is on, but it is not fully bright.',
        because: 'analogWrite(9, 128) switches pin 9 on for half of the time. This is called PWM.',
        try: 'Open the Scope tab and select pin 9. You see the short pulses.',
        hint: 'analogWrite(9, 128);',
        at: [{ code: 'analogWrite(9, 20)', mark: '20' }, { ui: 'run' }, { ui: 'tab:scope' }],
        run: true,
        check: h => {
          if (!h.ledOn(9)) return false;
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
        title: 'Make it brighter and brighter',
        text: [
          'Replace the line in loop() with the lines below. Then click Run.',
          'for (int i = 0; i <= 255; i++) {\n  analogWrite(9, i);\n  delay(10);\n}'
        ],
        see: 'The LED starts dark and gets brighter and brighter. Then it starts again.',
        because: 'A for loop repeats its lines and counts. Here i goes from 0 to 255, one step each 10 milliseconds.',
        hint: 'Delete the old line with analogWrite() first. Then type the new lines between the { and the } of loop().',
        at: [{ code: 'analogWrite(9, 128);', until: 'for\\s*\\(' }, { ui: 'run' }],
        run: true,
        runMs: 6000,
        check: h => {
          if (!h.uses('for')) return h.fail('The sketch has no for loop.');
          if (!h.ledOn(9)) return false;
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
      title: 'A breathing light',
      text: ['Make the LED go up and then down again, like a breath.'],
      see: 'The LED gets brighter. Then it gets darker, with no jump.',
      hint: 'for (int i = 255; i >= 0; i--) {   // the second loop counts down\n  analogWrite(9, i);\n  delay(5);\n}',
      run: true,
      runMs: 9000,
      check: h => {
        if (!h.ledOn(9)) return false;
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
    wrap: ['analogWrite() sets the brightness, from 0 to 255.', 'A for loop repeats lines and counts.'],
    more: [
      'A for loop has three parts: start, condition and step.',
      'PWM on pin 9 makes 490 pulses each second.',
      'Only the pins with a ~ mark can do this: 3, 5, 6, 9, 10 and 11.'
    ],
    real: ['The ~ mark on the board shows the PWM pins.']
  });

  const L8c = b => potW(mk().power(), 4).led('LED1', '9', 16, 'yellow').done(b);
  lesson({
    id: 'L08',
    level: 2,
    title: 'A knob for brightness',
    make: 'You build a lamp with a knob for the brightness.',
    made: 'a lamp with a knob',
    minutes: 10,
    learn: ['map', 'Ranges of numbers'],
    words: ['led', 'pwm'],
    intro: [
      'The knob gives a number from 0 to 1023. The LED needs a number from 0 to 255.',
      'The two ranges do not fit together. First you see what happens. Then you repair it.'
    ],
    start: () =>
      L8c(
        'void setup() {\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int value = analogRead(A0);\n  int bright = value;    // Change this line.\n  analogWrite(9, bright);\n  delay(20);\n}\n'
      ),
    steps: [
      {
        id: 'see',
        title: 'See the problem',
        text: [
          'Click Run. Then turn the knob slowly from left to right.',
          'Look at the LED when the knob is in the middle.'
        ],
        see: 'The LED is fully bright long before the knob is at the end.',
        because: 'The number of the knob is soon larger than 255. But 255 is the maximum for the LED.',
        at: [{ ui: 'run' }],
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
        title: 'Repair it with map()',
        text: [
          'Change line 7 to the line below. Then click Run.',
          'int bright = map(value, 0, 1023, 0, 255);',
          'Turn the knob to the left, to the middle and to the right.'
        ],
        see: 'The brightness follows the knob over its full way.',
        because: 'map() changes a number from one range to a different range. 1023 becomes 255, and 512 becomes 127.',
        hint: 'The new part is map(value, 0, 1023, 0, 255). It takes the place of the word value.',
        at: [{ code: 'int bright = value;', until: 'map\\s*\\(' }, { ui: 'run' }],
        run: true,
        do: setPot(0, 0.5, 1),
        runMs: 2000,
        check: h => {
          if (!h.ledOn(9)) return false;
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
      title: 'The other direction',
      text: ['Reverse the knob: left is bright and right is dark.'],
      see: 'You turn the knob to the right, and the LED gets darker.',
      hint: 'map() can also go from 255 to 0.',
      run: true,
      do: setPot(0, 1),
      runMs: 1500,
      check: h => {
        if (!h.ledOn(9)) return false;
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
    wrap: [
      'map() changes a number from one range to a different range.',
      'analogRead() goes to 1023. analogWrite() goes to 255.'
    ],
    more: ['map() uses whole numbers only. It removes the part after the decimal point.'],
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
    make: 'You build a lamp that goes on when it gets dark.',
    made: 'a lamp that goes on in the dark',
    minutes: 15,
    learn: ['Light sensor', 'Threshold', 'Measure first'],
    words: ['sensor', 'resistor', 'row', 'voltage'],
    intro: [
      'A light sensor changes with the light. The Uno can read it as a number.',
      'First you measure this number. Then you tell the sketch when it is dark.'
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
        title: 'Add the light sensor',
        place: ['ldr', 'resistor'],
        text: [
          'Drag the light sensor and the 10 kΩ resistor to the yellow marks.',
          'One leg of each part goes into the same row.'
        ],
        see: 'The two parts share one row.',
        because: 'The Uno measures a voltage. The sensor and the resistor together make a voltage from the light.',
        hint: 'Select the resistor to see its value. It must be 10 kΩ.',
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
        title: 'Connect three wires',
        text: ['Make the three wires in the list below.', 'One wire goes from the shared row to A1.'],
        see: 'Each wire in the list gets a tick.',
        because: 'More light lets more current through the sensor. Then the voltage on A1 goes up.',
        hint: 'The free leg of the light sensor goes to 5V. The free leg of the resistor goes to GND.',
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
        title: 'Measure dark and light',
        text: [
          'Click Run. Then set the light to 20 lux, and after that to 500 lux.',
          'Click the light sensor to get its slider.',
          'Read the numbers in the Serial tab.'
        ],
        see: 'A small number in the dark. A large number in the light.',
        because: 'Each room is different. So you measure first, and then you select the limit.',
        at: [{ ui: 'run' }, { part: 'LDR1', when: 'running' }],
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
        title: 'Light the lamp in the dark',
        text: [
          'Type these lines below line 8. Then click Run.',
          'if (light < 700) {\n  digitalWrite(8, HIGH);\n} else {\n  digitalWrite(8, LOW);\n}',
          'Test with 20 lux and with 500 lux.'
        ],
        see: 'The LED is on at 20 lux. It is off at 500 lux.',
        because: 'The number 700 is the limit between dark and light. It is between your two numbers.',
        hint: 'Line 8 is Serial.println(light). The new lines go between this line and the line with delay.',
        at: [{ code: 'Serial.println(light);', until: 'if\\s*\\(' }, { ui: 'run' }, { part: 'LDR1', when: 'running' }],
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
      title: 'Two limits',
      text: [
        'Turn the LED on below 600. Turn it off above 800. Between them, change nothing.',
        'Test in this order: 20 lux, 54 lux, 500 lux, 54 lux.'
      ],
      see: 'At 54 lux the LED stays as it was before.',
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
      'Measure first. Then select the limit.',
      'A light sensor and a resistor make a voltage that the Uno can read.'
    ],
    more: [
      'At one limit, a light can go on and off again and again. Two limits prevent this.',
      'Two limits are called hysteresis. A heater in a room uses this too.',
      'A limit is also called a threshold.'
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
    make: 'You build a thermometer. It prints the temperature on your screen.',
    made: 'a thermometer',
    minutes: 15,
    learn: ['float', 'Formulas'],
    words: ['sensor', 'voltage', 'serial', 'row'],
    intro: [
      'The temperature sensor gives a voltage. A higher temperature gives a higher voltage.',
      'Your sketch makes a temperature from this voltage.'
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
        title: 'Add the sensor',
        place: ['tmp36'],
        text: ['Drag the temperature sensor to the yellow mark.', 'Each of its three pins goes into a different row.'],
        see: 'The sensor stays on the breadboard.',
        because: 'The sensor has a pin for 5V, a pin for the signal and a pin for GND.',
        check: h => !!h.seated('tmp36')
      },
      {
        id: 'wire',
        title: 'Connect three wires',
        text: [
          'Make the three wires in the list below.',
          'The left pin goes to 5V, the center pin to A2 and the right pin to GND.'
        ],
        see: 'Each wire in the list gets a tick.',
        because: 'The sensor needs power to work. Its center pin gives the voltage that shows the temperature.',
        hint: 'The long rows at the bottom of the breadboard have GND (−) and 5V (+) already.',
        check: h => {
          const s = h.powered('tmp36');
          return s ? h.same(s.id + '.OUT', 'A2') || h.fail('The center pin does not reach A2.') : false;
        }
      },
      {
        id: 'volt',
        title: 'Read the voltage',
        text: ['Click Run.', 'Then look at the Serial tab.'],
        see: 'The Serial tab shows about 0.74 again and again.',
        because: '0.74 V means 24 °C. The sensor gives 0.5 V at 0 °C, and 0.01 V more for each degree.',
        at: [{ ui: 'run' }, { ui: 'tab:serial' }],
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
        title: 'Make degrees from volts',
        text: [
          'Type this line below line 7.',
          'float temperature = (voltage - 0.5) * 100;',
          'In the next line, change voltage to temperature. Then click Run.',
          'Click the sensor and set its temperature. Test with 10 °C and with 35 °C.'
        ],
        see: 'The Serial tab shows the same temperature as the sensor.',
        because: 'The formula removes the 0.5 V and multiplies by 100. float holds numbers with a decimal point.',
        hint: 'float temperature = (voltage - 0.5) * 100;\nSerial.println(temperature);',
        at: [
          { code: 'float voltage = value * 5.0 / 1024;', until: 'float\\s+temperature' },
          { code: 'Serial.println(voltage)', mark: 'voltage' },
          { ui: 'run' },
          { part: 'TMP1', when: 'running' }
        ],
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
      title: 'A heat alarm',
      text: ['Turn on the LED on pin 8 when the temperature is above 30 °C.'],
      see: 'At 40 °C the LED is on. At 20 °C it is off.',
      hint: 'Use if (temperature > 30) and else. Set pin 8 to OUTPUT in setup().',
      run: true,
      keeps: ['temp'],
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
      'A sensor gives a voltage. A formula makes a useful number from it.',
      'float holds numbers with a decimal point.'
    ],
    more: [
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
  const SEEN = 0.1; // A color with less light is not visible.
  const eachColor = h => {
    color(h).forEach((b, i) => b > SEEN && h.mark('color' + i));
    return h.has('color0', 'color1', 'color2') || h.fail('Red, green and blue must each go on.');
  };
  lesson({
    id: 'L11',
    level: 2,
    title: 'Color mixer',
    make: 'You mix red, green and blue light to make new colors.',
    made: 'a lamp with the colors that you want',
    minutes: 15,
    learn: ['Your own function', 'Parameters'],
    words: ['led', 'function'],
    intro: [
      'An RGB LED has a red, a green and a blue LED in one part.',
      'You set the brightness of each one. Together they make a new color.'
    ],
    start: () =>
      rgb(
        'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  analogWrite(RED, 255);\n  analogWrite(GREEN, 0);\n  analogWrite(BLUE, 0);\n  delay(500);\n}\n'
      ),
    steps: [
      {
        id: 'run',
        title: 'Mix orange',
        text: ['In line 13, change 0 to 80. Then click Run.', 'This line sets the brightness of green.'],
        see: 'The LED is orange.',
        because: 'Much red light and a little green light together make orange.',
        try: 'Change the three numbers and find purple. Each number goes from 0 to 255.',
        hint: 'analogWrite(GREEN, 80);',
        at: [{ code: 'analogWrite(GREEN, 0)', mark: '0' }, { ui: 'run' }],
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
        title: 'Make your own command',
        text: [
          'Type this function at the end of the sketch, below the last }.',
          'void setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}',
          'Replace the lines in loop() with the lines below. Then click Run.',
          'setColor(255, 0, 0);\ndelay(500);\nsetColor(0, 255, 0);\ndelay(500);\nsetColor(0, 0, 255);\ndelay(500);'
        ],
        see: 'The LED goes from red to green to blue.',
        because: 'setColor is a function: a group of lines with a name. r, g and b get the numbers that you write.',
        hint: 'Delete the four old lines in loop() first. Then type the new lines between the { and the } of loop().',
        at: [{ code: 'analogWrite(RED, 255);' }, { ui: 'run' }],
        run: true,
        runMs: 4000,
        check: h => {
          if (!h.functions(3).length) return h.fail('The sketch has no function with three parameters.');
          const all = eachColor(h),
            now = color(h)
              .map(x => (x > SEEN ? 1 + Math.round(x * 2) : 0))
              .join(''),
            s = h.seq('c', now === '000' ? null : h.stable('color', now));
          if (!all) return false;
          return new Set(s).size >= 3 || h.fail('Show three different colors.');
        }
      }
    ],
    solution: () =>
      rgb(
        'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  setColor(255, 0, 0);     // red\n  delay(500);\n  setColor(255, 80, 0);    // orange\n  delay(500);\n  setColor(120, 0, 255);   // purple\n  delay(500);\n}\n\nvoid setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}\n'
      ),
    challenge: {
      title: 'No jumps',
      text: ['Change slowly from red to green to blue. There must be no jumps.'],
      see: 'The color changes all the time, but you see no steps.',
      hint: 'In a for loop, one color goes down while the next color goes up: setColor(255 - i, i, 0);',
      run: true,
      runMs: 8000,
      check: h => {
        const all = eachColor(h),
          c = color(h).map(x => Math.round(x * 5));
        const s = h.seq('c', c.join(','));
        if (!all) return false;
        return new Set(s).size >= 12 || h.fail(`You reached ${new Set(s).size} of 12 color steps.`);
      },
      sol: () =>
        rgb(
          'const int RED = 11;\nconst int GREEN = 10;\nconst int BLUE = 9;\n\nvoid setup() {\n  pinMode(RED, OUTPUT);\n  pinMode(GREEN, OUTPUT);\n  pinMode(BLUE, OUTPUT);\n}\n\nvoid loop() {\n  for (int i = 0; i <= 255; i++) {\n    setColor(255 - i, i, 0);\n    delay(5);\n  }\n  for (int i = 0; i <= 255; i++) {\n    setColor(0, 255 - i, i);\n    delay(5);\n  }\n  for (int i = 0; i <= 255; i++) {\n    setColor(i, 0, 255 - i);\n    delay(5);\n  }\n}\n\nvoid setColor(int r, int g, int b) {\n  analogWrite(RED, r);\n  analogWrite(GREEN, g);\n  analogWrite(BLUE, b);\n}\n'
        )
    },
    wrap: [
      'Red, green and blue light together make many colors.',
      'A function is a group of lines with a name. You can use it many times.'
    ],
    more: [
      'The values between ( and ) are parameters. You give them to the function.',
      'Give each function one task. Then a sketch stays easy to read.'
    ],
    real: ['The longest leg of the RGB LED is the common cathode. It goes to GND.']
  });

  const bz = b => b.put('buzzer', 'BZ1', 'e18');
  const bzW = b => bz(b).wire('7', 'a18', '#e06a1b').toGnd('a21');
  const NOTES = 'int notes[] = {262, 294, 330, 349, 392};\nint count = sizeof(notes) / sizeof(notes[0]);\n';
  lesson({
    id: 'L12',
    level: 2,
    title: 'Play a melody',
    make: 'Your board plays five notes.',
    made: 'a board that plays music',
    minutes: 15,
    learn: ['tone', 'Arrays'],
    words: ['array', 'gnd', 'loopword'],
    intro: [
      'Sound is a very fast movement of the air. A buzzer makes this movement.',
      'Each note has a number. A larger number gives a higher note.'
    ],
    start: () =>
      mk().gnd().done('void setup() {\n  tone(7, 262);\n  delay(300);\n  noTone(7);\n}\n\nvoid loop() {\n\n}\n'),
    steps: [
      {
        id: 'put',
        title: 'Add the buzzer',
        place: ['buzzer'],
        text: ['Drag the buzzer to the yellow mark.', 'Each of its two pins goes into a different row.'],
        see: 'The buzzer stays on the breadboard.',
        because: 'A buzzer has a + pin and a − pin, like an LED.',
        check: h => !!h.seated('buzzer')
      },
      {
        id: 'wire',
        title: 'Play one note',
        text: [
          'Make the two wires in the list below. Then click Run.',
          'If you hear nothing, open the File menu and turn on the sound.'
        ],
        see: 'You hear one short note.',
        because: 'tone(7, 262) makes 262 vibrations each second on pin 7. This is the note C.',
        hint: 'The + pin goes to pin 7. The other pin goes to GND.',
        at: [{ ui: 'run' }],
        run: true,
        check: h => {
          const s = h.first('buzzer');
          return !!s && s.f > 200;
        },
        sol: () => bzW(mk().gnd()).done('void setup() { tone(7, 262); }\nvoid loop() { }')
      },
      {
        id: 'array',
        title: 'Play five notes',
        text: [
          'Type this line above setup().',
          'int notes[] = {262, 294, 330, 349, 392};',
          'Replace the lines in setup() with the lines below. Then click Run.',
          'for (int i = 0; i < 5; i++) {\n  tone(7, notes[i]);\n  delay(250);\n}\nnoTone(7);'
        ],
        see: 'You hear five notes. Each note is higher than the last one.',
        because:
          'An array is a list of values with one name. notes[0] is the first value, and notes[4] is the last one.',
        hint: 'Delete the three old lines in setup() first. Then type the new lines between the { and the } of setup().',
        at: [
          { code: 'void setup()', until: 'notes\\s*\\[' },
          { code: 'tone(7, 262);', until: 'for\\s*\\(' },
          { ui: 'run' }
        ],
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
      title: 'A doorbell',
      text: ['Add a push button on pin 2.', 'The buzzer is quiet. When you press the button, it plays two notes.'],
      see: 'You press the button and hear two notes. Then it is quiet again.',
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
    wrap: ['tone() starts a note. noTone() stops it.', 'An array is a list of values with one name.'],
    more: [
      'The first index of an array is 0. The last index of 5 values is 4.',
      'sizeof(notes) / sizeof(notes[0]) gives the number of values.'
    ],
    real: ['Use a passive buzzer. An active buzzer has only one tone.']
  });
})();
