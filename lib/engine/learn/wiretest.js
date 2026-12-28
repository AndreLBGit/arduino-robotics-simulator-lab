// Makes a small sketch that tests the wires of a circuit on a real Uno, one part after the other.
// It needs no library. The result comes as text through Serial.
import AS from '../../as.js';

const PINS = [...Array(14).keys()].map(String).concat(['A0', 'A1', 'A2', 'A3', 'A4', 'A5']);

// The helper functions of the test sketch. Only the functions that the circuit needs go into the sketch.
const HELP = {
  look: `// The person looks at the part or listens to it.
void say(const char *name, const char *text) {
  Serial.print(name);
  Serial.print(": ");
  Serial.println(text);
  delay(500);
}
`,
  result: `// Counts the parts that give a signal.
void result(const char *name, bool ok) {
  all++;
  if (ok) good++;
  say(name, ok ? "OK" : "NO SIGNAL. Check its wires.");
}
`,
  blink: `void blink(int pin) {
  pinMode(pin, OUTPUT);
  for (int i = 0; i < 3; i++) {
    digitalWrite(pin, HIGH);
    delay(300);
    digitalWrite(pin, LOW);
    delay(300);
  }
  pinMode(pin, INPUT);
}
`,
  change: `// Waits up to 8 seconds until the pin changes its level.
bool change(int pin, int mode) {
  pinMode(pin, mode);
  delay(20);
  int start = digitalRead(pin);
  unsigned long from = millis();
  while (millis() - from < 8000) {
    if (digitalRead(pin) != start) return true;
  }
  return false;
}
`,
  pressed: `// Waits until a key connects its row to its column.
bool pressed(int row, int column) {
  pinMode(column, OUTPUT);
  digitalWrite(column, LOW);
  bool ok = change(row, INPUT_PULLUP);
  pinMode(column, INPUT);
  return ok;
}
`,
  turn: `// Turns on two coils of the stepper motor at a time.
void turn(int in1, int in2, int in3, int in4) {
  int pins[4] = {in1, in2, in3, in4};
  for (int i = 0; i < 4; i++) pinMode(pins[i], OUTPUT);
  for (int n = 0; n < 512; n++) {
    for (int i = 0; i < 4; i++) {
      digitalWrite(pins[i], i == n % 4 || i == (n + 1) % 4);
    }
    delay(3);
  }
  for (int i = 0; i < 4; i++) digitalWrite(pins[i], LOW);
}
`,
  move: `// Waits up to 8 seconds until the value changes by the given amount.
bool move(int pin, int amount) {
  int low = analogRead(pin);
  int high = low;
  unsigned long from = millis();
  while (millis() - from < 8000) {
    int value = analogRead(pin);
    low = min(low, value);
    high = max(high, value);
    if (high - low > amount) return true;
  }
  return false;
}
`,
  value: `// A sensor with power gives a value between the two ends.
bool value(int pin) {
  int v = analogRead(pin);
  Serial.print("Value: ");
  Serial.println(v);
  return v > 10 && v < 1010;
}
`,
  echo: `bool echo(int trig, int in) {
  pinMode(trig, OUTPUT);
  pinMode(in, INPUT);
  digitalWrite(trig, HIGH);
  delayMicroseconds(10);
  digitalWrite(trig, LOW);
  long time = pulseIn(in, HIGH, 40000);
  Serial.print("Distance in cm: ");
  Serial.println(time / 58);
  return time > 0;
}
`,
  arm: `// Moves the servo arm to one side and to the other side.
void arm(int pin) {
  pinMode(pin, OUTPUT);
  for (int k = 0; k < 3; k++) {
    for (int i = 0; i < 30; i++) {
      int pulse = k == 1 ? 2000 : 1000;
      digitalWrite(pin, HIGH);
      delayMicroseconds(pulse);
      digitalWrite(pin, LOW);
      delay(18);
    }
  }
}
`,
  power: `void power(int pin) {
  pinMode(pin, OUTPUT);
  digitalWrite(pin, HIGH);
  delay(1000);
  digitalWrite(pin, LOW);
}
`,
  wheel: `// Turns one motor forward for one second.
void wheel(int enable, int forward, int back) {
  pinMode(enable, OUTPUT);
  pinMode(forward, OUTPUT);
  pinMode(back, OUTPUT);
  digitalWrite(back, LOW);
  digitalWrite(forward, HIGH);
  digitalWrite(enable, HIGH);
  delay(1000);
  digitalWrite(enable, LOW);
  digitalWrite(forward, LOW);
}
`,
  i2c: `bool answers(int address) {
  Wire.beginTransmission(address);
  return Wire.endTransmission() == 0;
}
`
};

AS.wireTest = function (project) {
  const h = new AS.Checks({ project }),
    nl = h.nl,
    reach = new Map(PINS.map(p => [p, h.reach(p)])),
    items = [],
    skipped = [],
    need = new Set();
  // The Uno pin that reaches a pin of the part, directly or through a resistor.
  const uno = (p, pin) => {
    const n = nl.netOf(p.id, pin);
    return PINS.find(u => reach.get(u).has(n) && !nl.railOf(n));
  };
  const add = (p, code, ...helpers) => {
    items.push({ id: p.id, code });
    helpers.forEach(k => need.add(k));
  };
  const T = {
    led(p) {
      const u = uno(p, 'A') || uno(p, 'K');
      return u && [`say("${p.id}", "The light on pin ${u} blinks three times now.");`, `blink(${u});`, 'blink'];
    },
    rgb(p) {
      const c = ['R', 'G', 'B'].map(k => [k, uno(p, k)]).filter(q => q[1]);
      return (
        c.length && [
          `say("${p.id}", "The light blinks in ${c.length === 1 ? 'one color' : c.length + ' colors'} now.");`,
          c.map(q => `blink(${q[1]});`).join('\n  '),
          'blink'
        ]
      );
    },
    button(p) {
      const pins = AS.parts.get(p.kind).pins.map(q => q.name),
        k = pins.find(q => uno(p, q)),
        u = k && uno(p, k),
        low = pins.some(q => nl.netOf(p.id, q) === nl.gnd);
      return (
        u && [
          `say("${p.id}", "Press the button now.");`,
          `result("${p.id}", change(${u}, ${low ? 'INPUT_PULLUP' : 'INPUT'}));`,
          'change'
        ]
      );
    },
    switch(p) {
      const r = T.button(p);
      return r && [`say("${p.id}", "Move the switch now.");`, r[1], 'change'];
    },
    pir(p) {
      const u = uno(p, 'OUT');
      return (
        u && [
          `say("${p.id}", "Move your hand in front of the sensor now.");`,
          `result("${p.id}", change(${u}, INPUT));`,
          'change'
        ]
      );
    },
    pot(p) {
      const u = uno(p, 'W');
      return /^A/.test(u) && [`say("${p.id}", "Turn the knob now.");`, `result("${p.id}", move(${u}, 200));`, 'move'];
    },
    joystick(p) {
      const [x, y, s] = ['VRX', 'VRY', 'SW'].map(k => uno(p, k)),
        out = [],
        need = [];
      for (const [u, name, how] of [
        [x, 'left and right', 'Move the stick to the left and to the right now.'],
        [y, 'up and down', 'Move the stick up and down now.']
      ])
        if (/^A/.test(u)) {
          out.push(`say("${p.id}", "${how}");`, `result("${p.id} ${name}", move(${u}, 200));`);
          need.push('move');
        }
      if (s) {
        out.push(`say("${p.id}", "Push the stick now.");`, `result("${p.id} switch", change(${s}, INPUT_PULLUP));`);
        need.push('change');
      }
      return out.length && [null, out.join('\n  '), ...need];
    },
    keypad(p) {
      const out = [1, 2, 3, 4]
        .map(n => [uno(p, 'R' + n), uno(p, 'C' + n), '159D'[n - 1]])
        .filter(([r, c]) => r && c)
        .map(
          ([r, c, k]) =>
            `say("${p.id}", "Press the key ${k} now.");\n  result("${p.id} key ${k}", pressed(${r}, ${c}));`
        );
      return out.length && [null, out.join('\n  '), 'change', 'pressed'];
    },
    stepper(p) {
      const u = ['IN1', 'IN2', 'IN3', 'IN4'].map(k => uno(p, k));
      return (
        u.every(Boolean) && [`say("${p.id}", "The motor makes a quarter turn now.");`, `turn(${u.join(', ')});`, 'turn']
      );
    },
    'ir-receiver'(p) {
      const u = uno(p, 'OUT');
      return (
        u && [
          `say("${p.id}", "Press a key on the remote control now.");`,
          `result("${p.id}", change(${u}, INPUT_PULLUP));`,
          'change'
        ]
      );
    },
    'relay-module'(p) {
      const u = uno(p, 'IN');
      return u && [`say("${p.id}", "The relay clicks on and off now.");`, `power(${u});`, 'power'];
    },
    ldr(p) {
      const u = AS.parts
        .get('ldr')
        .pins.map(q => uno(p, q.name))
        .find(q => /^A/.test(q));
      return (
        u && [
          `say("${p.id}", "Cover the light sensor with your hand now.");`,
          `result("${p.id}", move(${u}, 60));`,
          'move'
        ]
      );
    },
    sonar(p) {
      const a = uno(p, 'TRIG'),
        b = uno(p, 'ECHO');
      return a && b && [null, `result("${p.id}", echo(${a}, ${b}));`, 'echo'];
    },
    buzzer(p) {
      const u = AS.parts
        .get('buzzer')
        .pins.map(q => uno(p, q.name))
        .find(Boolean);
      return u && [`say("${p.id}", "You hear a tone of one second now.");`, `tone(${u}, 1000, 1000);\n  delay(1200);`];
    },
    servo(p) {
      const u = uno(p, 'SIG');
      return u && [`say("${p.id}", "The arm moves to one side and back now.");`, `arm(${u});`, 'arm'];
    },
    npn(p) {
      const u = uno(p, 'B'),
        m = project.parts.find(q => q.kind === 'motor');
      return (
        u && [
          `say("${m ? m.id : p.id}", "${m ? 'The motor turns' : 'The transistor is on'} for one second now.");`,
          `power(${u});`,
          'power'
        ]
      );
    },
    robot(p) {
      const u = k => uno(p, k),
        all = (...k) => k.every(u),
        out = [],
        need = [];
      for (const [name, en, a, b] of [
        ['left', 'ENA', 'IN1', 'IN2'],
        ['right', 'ENB', 'IN3', 'IN4']
      ])
        if (all(en, a, b)) {
          out.push(
            `say("${p.id}", "Lift the car. The ${name} wheel turns forward now.");`,
            `wheel(${u(en)}, ${u(a)}, ${u(b)});`
          );
          need.push('wheel');
        }
      if (all('TRIG', 'ECHO')) {
        out.push(`result("Distance sensor", echo(${u('TRIG')}, ${u('ECHO')}));`);
        need.push('echo');
      }
      for (const [name, k] of [
        ['Left', 'LEFT'],
        ['Middle', 'MID'],
        ['Right', 'RIGHT']
      ])
        if (u(k)) {
          out.push(
            `say("${name} line sensor", "Move black tape below the sensor now.");`,
            `result("${name} line sensor", change(${u(k)}, INPUT));`
          );
          need.push('change');
        }
      return out.length && [null, out.join('\n  '), ...need];
    },
    lcd(p) {
      const net = k => nl.netOf(p.id, k);
      return (
        net('SDA') === h.net('A4') &&
        net('SCL') === h.net('A5') && [null, `result("${p.id}", answers(0x27) || answers(0x3F));`, 'i2c']
      );
    },
    ds3231(p) {
      const net = k => nl.netOf(p.id, k);
      return (
        net('SDA') === h.net('A4') && net('SCL') === h.net('A5') && [null, `result("${p.id}", answers(0x68));`, 'i2c']
      );
    },
    oled(p) {
      const net = k => nl.netOf(p.id, k);
      return (
        net('SDA') === h.net('A4') &&
        net('SCL') === h.net('A5') && [null, `result("${p.id}", answers(0x3C) || answers(0x3D));`, 'i2c']
      );
    }
  };
  const sensor = p => {
    const k = AS.parts.get(p.kind).pins.find(q => /^A/.test(uno(p, q.name)));
    return k && [null, `result("${p.id}", value(${uno(p, k.name)}));`, 'value'];
  };
  T.tmp36 = T.lm35 = T.soil = sensor;
  for (const p of project.parts) {
    if (AS.geom.isSocket(p.kind) || /^(uno|note|remote|resistor|capacitor|diode|battery|motor)$/.test(p.kind)) continue;
    const r = T[p.kind] && T[p.kind](p);
    if (r) add(p, [r[0], r[1]].filter(Boolean), ...r.slice(2));
    else skipped.push(p.id);
  }
  const counted = items.some(i => i.code.some(c => c.includes('result('))),
    lines = items.flatMap(i => i.code.map(c => '  ' + c));
  const code = `// Wire test. It checks the parts one after the other. Read the text in the Serial tab.
${need.has('i2c') ? '#include <Wire.h>\n\n' : ''}${counted ? 'int good = 0;   // parts with a signal\nint all = 0;\n\n' : ''}void setup() {
  Serial.begin(9600);
${need.has('i2c') ? '  Wire.begin();\n' : ''}  delay(1000);
  Serial.println("The wire test starts.");

${lines.join('\n')}

${skipped.map(id => `  say("${id}", "The test cannot check this part. Compare its wires with the list.");\n`).join('')}${
    counted
      ? '  Serial.print("Parts with a signal: ");\n  Serial.print(good);\n  Serial.print(" of ");\n  Serial.println(all);\n'
      : ''
  }  Serial.println("The wire test is complete.");
}

void loop() {
}

${[HELP.look, counted ? HELP.result : '', ...[...need].map(k => HELP[k])].filter(Boolean).join('\n')}`;
  return { code, items: items.map(i => i.id), skipped };
};
