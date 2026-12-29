// Blocks: the reader and the rules of each edit. tests/blocks-edit.test.js makes many random edits.
import { lost, sketches, walk } from './block-sketches.js';

export default ({ AS, test, ok, eq }) => {
  const B = AS.blocks,
    all = sketches(AS);
  const body = text => `void setup() {\n}\n\nvoid loop() {\n${text}\n}\n`;
  const FIRST = 'top/1/body/0';
  const kinds = code => {
    const list = [];
    walk(B.read(code).tops, b => list.push(b.kind));
    return list.join(' ');
  };
  const done = r => {
    ok(!r.error, r.error);
    return r;
  };
  const inLoop = r =>
    done(r)
      .code.split('void loop() {\n')[1]
      .replace(/\n\}\n$/, '');

  // ---------- Reading ----------
  test('Blocks: each letter of each sketch belongs to one block', () => {
    ok(all.length > 150, 'too few sketches');
    for (const { name, code } of all) {
      const r = B.read(code);
      ok(r.ok, `${name}: ${r.error?.message}`);
      eq(lost(code, r.tops), '', name);
      eq(JSON.stringify(B.read(code)), JSON.stringify(r), name + ' has stable keys');
    }
  });
  test('Blocks: each comment of each sketch shows in a block', () => {
    let count = 0;
    for (const { name, code } of [
      ...all,
      { name: 'headers', code: body('  if (a) /* 1 */ { // 2\n  } // 3\n  else { // 4\n  }') }
    ]) {
      const shown = [];
      walk(B.read(code).tops, b => {
        if (/^(note|code)$/.test(b.kind)) shown.push(code.slice(b.from, b.to));
        if (b.note) shown.push(b.note.text);
        for (const x of b.bodies) shown.push(x.note);
      });
      const words = shown.join('\n');
      for (const [text] of code.matchAll(/"(?:[^"\\\n]|\\.)*"|\/\/.*|\/\*[^]*?\*\//g)) {
        if (text[0] === '"') continue;
        count++;
        ok(words.includes(text.replace(/^\/[/*]|\*\/$/g, '').trim()), `${name}: ${text}`);
      }
    }
    ok(count > 300, `only ${count} comments`);
  });
  test('Blocks: the same sketches with CRLF, with tabs and with no line end at the end', () => {
    for (const { name, code } of all) {
      for (const other of [
        code.replace(/\n/g, '\r\n'),
        code.replace(/^( {2})+/gm, s => '\t'.repeat(s.length / 2)),
        code.trim()
      ]) {
        const r = B.read(other);
        ok(r.ok, name);
        eq(lost(other, r.tops), '', name);
        eq(kinds(other), kinds(code), name);
      }
    }
  });
  test('Blocks: most statements of the sketches have a real block', () => {
    for (const [group, least] of Object.entries({ lessons: 0.95, projects: 0.93, challenges: 0.99, examples: 0.89 })) {
      let real = 0,
        n = 0;
      for (const s of all.filter(x => x.group === group))
        walk(B.read(s.code).tops, b => {
          if (/^(value|condition|text)$/.test(b.shape)) return;
          n++;
          if (b.kind !== 'code') real++;
        });
      ok(real / n >= least, `${group}: ${real} of ${n}`);
    }
  });

  const UNUSUAL = {
    'an empty text': ['', ''],
    'only spaces': [' \r\n\t\n', ''],
    'two statements on one line': [body('  delay(1); delay(2); // two'), 'setup loop delay delay'],
    'if without braces': [
      body('  if (a) delay(1);\n  else if (b) delay(2);\n  else delay(3);'),
      'setup loop if delay delay delay'
    ],
    'a comment between if and else': [body('  if (a) {\n  }\n  // other\n  else {\n  }'), 'setup loop if'],
    'an if in an if without braces': [body('  if (a) if (b) delay(1); else delay(2);'), 'setup loop if if delay delay'],
    '#if around statements': [body('#if FAST\n  delay(1); }\n#else\n  delay(2);\n#endif'), 'setup loop code'],
    '#if in a call': [body('  delay(\n#if FAST\n  1\n#else\n  2\n#endif\n  );'), 'setup loop code'],
    'a macro with a semicolon': [
      '#define STOP delay(5); delay(6)\n' + body('  STOP;\n  if (a) STOP;'),
      'code setup loop code if code'
    ],
    'a macro with the name of a block': ['#define delay(x) wait(x)\n' + body('  delay(5);'), 'code setup loop code'],
    'a macro on two lines': ['#define A \\\n  5\n' + body('  delay(A);'), 'code setup loop delay'],
    'a comment in a call': [body('  digitalWrite(13, /* on */ HIGH);'), 'setup loop code'],
    'do and switch': [
      body('  do { delay(1); } while (a);\n  switch (a) { case 1: delay(1); break; default: delay(2); }'),
      'setup loop code code'
    ],
    'a class with setup': ['class A {\n public:\n  void setup() { delay(1); }\n};\n' + body(''), 'code setup loop'],
    'brackets in texts and comments': [
      body('  Serial.print("}{ // \\" /*");  // } {\n  /* } */'),
      'setup loop Serial.print note'
    ],
    'a character': [body("  if (c == '\\'') delay(1);"), 'setup loop if compare delay'],
    'a cast': [body('  delay((int)a * 2);'), 'setup loop delay math code'],
    'a list, two names and a pointer': [
      body('  int a[] = {1, 2}, b = 3;\n  int *p = a;\n  int c;'),
      'setup loop code code make'
    ],
    'a sign that C++ does not know': [body('  delay(5 @ 3);'), 'setup loop code'],
    'a semicolon after a function': ['void setup() {};\nvoid loop() {}', 'setup code loop']
  };
  test('Blocks: unusual text', () => {
    for (const [name, [code, want]] of Object.entries(UNUSUAL)) {
      const r = B.read(code);
      ok(r.ok, `${name}: ${r.error?.message}`);
      eq(lost(code, r.tops), '', name);
      eq(kinds(code), want, name);
    }
    eq(
      B.read(body('  if (a) {\n  }\n  // other\n  else {\n  }')).tops[1].bodies[0].blocks[0].bodies[1].note,
      '// other'
    );
  });
  const DAMAGED = {
    'void setup() {\n  delay(1);\n': [1, 'has no end'],
    'void setup() {\n}\n}\n': [3, 'too many'],
    'void setup() {\n  delay(1;\n}': [2, 'has no end'],
    'void setup() {\n  delay(1)\n}': [2, '; at the end is missing'],
    'int a = 5\nvoid setup() {\n}': [1, '; at the end is missing'],
    'Servo arm\nvoid setup() {\n}': [1, '; at the end is missing'],
    'void setup() {\n  Serial.print("a);\n}': [2, '" is missing'],
    'void setup() {\n  /* a\n}': [2, 'comment has no end'],
    'void setup() {\n  else {\n  }\n}': [2, 'else has no if'],
    '#if A\nint b;\n': [1, 'no #endif'],
    '#endif\n': [1, 'no #if'],
    '#define A {\nvoid setup() A }': [2, 'too many'],
    '#define A {\nvoid setup() {\n}': [1, 'not in pairs']
  };
  test('Blocks: damaged text gives a line and a reason, and it refuses each edit', () => {
    for (const [code, [line, message]] of Object.entries(DAMAGED)) {
      const { ok: fine, error, tops } = B.read(code);
      ok(!fine && !tops.length, code);
      ok(error.message.includes(message) && error.line === line && error.hint, `${code}: ${JSON.stringify(error)}`);
      ok(B.insert(code, { body: 'top', index: 0 }, 'int a;').error, code);
      ok(B.set(code, FIRST, 'time', '5').error && B.remove(code, FIRST).error && B.move(code, FIRST, {}).error, code);
      eq(B.places(code, { shape: 'statement' }), []);
    }
  });
  test('Blocks: random damage never stops the reader', () => {
    let seed = 7;
    const random = n => (seed = (seed * 48271) % 2147483647) % n;
    const JUNK = [
      '{',
      '}',
      '(',
      ')',
      ';',
      '"',
      "'",
      '/*',
      '*/',
      '//',
      '#if',
      '#',
      '\\',
      'else ',
      '\r',
      '\u2028',
      '😀',
      '\0'
    ];
    for (const { name, code } of all)
      for (let i = 0; i < 12; i++) {
        const at = random(code.length),
          text =
            code.slice(0, at) + (i % 2 ? JUNK[random(JUNK.length)] : '') + code.slice(at + (i % 3 ? random(9) : 0)),
          r = B.read(text);
        if (r.ok) eq(lost(text, r.tops), '', `${name} ${JSON.stringify(text)}`);
        else ok(r.error.line > 0 && r.error.col >= 0 && r.error.message, name);
      }
    for (const other of [null, undefined, 5, {}]) ok(typeof B.read(other).ok === 'boolean');
  });
  test('Blocks: 400 000 letters and deep brackets', () => {
    for (const line of [
      '  digitalWrite(13, HIGH);\n',
      '  if (a > 1 + b) { x = a * 2; }\n',
      '  int a;\n',
      '// x\n',
      'if (a) {',
      'x = (((',
      'if (a) b(); else ',
      '- ',
      'a + ',
      '"',
      '/*',
      '#if\n'
    ]) {
      const code = body(line.repeat(Math.ceil(400000 / line.length))),
        from = performance.now(),
        r = B.read(code);
      if (r.ok) eq(lost(code, r.tops), '', line);
      ok(performance.now() - from < 8000, `${line}: ${performance.now() - from} ms`);
    }
    const deep = n => body('if (a) { '.repeat(n) + '}'.repeat(n));
    ok(B.read(deep(70)).ok, '70 blocks');
    ok(/too many blocks/.test(B.read(deep(5000)).error.message), '5000 blocks');
    ok(B.read(body(`  x = ${'('.repeat(5000)}1${')'.repeat(5000)};`)).ok, '5000 brackets');
  });
  test('Blocks: the largest project sketch takes less than 20 ms', () => {
    const { code } = all.filter(s => s.group === 'projects').reduce((a, b) => (a.code.length > b.code.length ? a : b)),
      times = Array.from({ length: 15 }, () => {
        const from = performance.now();
        B.read(code);
        return performance.now() - from;
      }).sort((a, b) => a - b);
    if (process.env.SHOW) console.log(`${code.length} letters: ${times[7].toFixed(2)} ms`);
    ok(times[7] < 20, `${times[7]} ms`);
  });

  // ---------- The catalogue ----------
  test('Blocks: each new block has words, and its text gives the same kind of block', () => {
    for (const e of B.catalogue) {
      const name = `${e.group} ${e.label}`,
        text = e.make('');
      ok(e.say.endsWith('.') && !/;(?! )/.test(e.say.replace(/ ;/g, '')), `${name}: ${e.say}`);
      for (const s of e.say.split(/\.\s+/)) ok(s.split(/\s+/).length <= 25, `${name}: "${s}" is too long`);
      ok(
        B.groups.some(g => g.id === e.group),
        name
      );
      if (/^(number|text|level|variable)$/.test(e.kind)) continue;
      const code = body(e.kind === 'break' ? '  while (true) {\n  }' : ''),
        place = B.places(code, e)[0],
        slot = !place && 'top/1/body/0/value';
      const r = slot
        ? B.insert(body('  Serial.print(1);'), { slot }, text, e.needs(''))
        : B.insert(code, place, text, e.needs(''));
      done(r);
      let hit;
      walk(B.read(r.code).tops, b => b.key === r.key && (hit = b));
      eq([hit.kind, hit.shape, hit.group], [e.kind, e.shape, e.group], name);
    }
  });
  test('Blocks: each new block goes to each allowed place of some sketches, and it compiles', () => {
    for (const id of ['L05 solution', 'L16 solution', 'b-reaction start']) {
      const { code } = all.find(s => s.name === id);
      for (const e of B.catalogue) {
        for (const place of B.places(code, e)) {
          const text = e.make(code, place),
            needs = e.needs(code, place);
          const r = B.insert(code, place, text, needs);
          // The number 0 is not a pin with a ~ mark.
          if (e.kind === 'number' && /^Pin 0/.test(r.error)) continue;
          done(r);
          eq(lost(r.code, B.read(r.code).tops), '', `${id} ${text}`);
          const c = AS.cpp.compile(r.code);
          ok(c.ok || place.slot, `${id}: ${text} at ${JSON.stringify(place)}: ${c.diagnostics[0]?.message}\n${r.code}`);
        }
      }
    }
  });
  test('Blocks: the lines at the top come one time', () => {
    const e = B.catalogue.find(x => x.kind === 'servo.write');
    let code = body('');
    eq(e.needs(code), ['#include <Servo.h>', 'Servo servo;']);
    for (let i = 0; i < 2; i++)
      ({ code } = done(
        B.insert(code, { body: 'top/' + (i ? 3 : 1) + '/body', index: 0 }, e.make(code), [
          '#include <Servo.h>',
          'Servo servo;'
        ])
      ));
    eq(
      code,
      '#include <Servo.h>\nServo servo;\n\nvoid setup() {\n}\n\nvoid loop() {\n  servo.write(90);\n  servo.write(90);\n\n}\n'
    );
    eq(e.needs(code), []);
    eq(e.make('Servo arm;\n' + body('')), 'arm.write(90);');
  });
  test('Blocks: a new block uses a variable that its place can see', () => {
    const code = 'void setup() {\n}\n\nvoid loop() {\n  int light = 5;\n  if (light > 3) {\n  }\n}\n',
      set = B.catalogue.find(e => e.kind === 'set'),
      at = place => [set.make(code, place), set.needs(code, place).length];
    eq(at({ body: 'top/1/body', index: 1 }), ['light = 0;', 0]);
    eq(at({ body: 'top/1/body/1/then', index: 0 }), ['light = 0;', 0]);
    eq(at({ slot: 'top/1/body/1/condition/b' }), ['light = 0;', 0]);
    eq(at({ body: 'top/1/body', index: 0 }), ['number = 0;', 1]);
    eq(at({ body: 'top/0/body', index: 0 }), ['number = 0;', 1]);
    eq(at(), ['number = 0;', 1]);
  });
  test('Blocks: your own functions give new blocks', () => {
    const code = body('') + 'void beep(int note, String name) {\n}\nbool ready() {\n  return true;\n}\n';
    eq(
      B.calls(code).map(c => [c.shape, c.label, c.make(code)]),
      [
        ['statement', 'beep note [note] name [name]', 'beep(0, "");'],
        ['condition', 'ready', 'ready()']
      ]
    );
  });

  // ---------- Edits ----------
  test('Blocks: a new block gets the indent and the line end of its place', () => {
    const at = (code, place) => done(B.insert(code, place, 'if (true) {\n} else {\n}')).code;
    eq(
      at('void loop()\r\n{\r\n\tdelay(1);\r\n}\r\n', { body: 'top/0/body', index: 1 }),
      'void loop()\r\n{\r\n\tdelay(1);\r\n\tif (true) {\r\n\t} else {\r\n\t}\r\n}\r\n'
    );
    eq(
      at('void loop() {\n    while (true) {\n    }\n}', { body: 'top/0/body/0/body', index: 0 }),
      'void loop() {\n    while (true) {\n        if (true) {\n        } else {\n        }\n    }\n}'
    );
    eq(at('void loop() {}', { body: 'top/0/body', index: 0 }), 'void loop() {\n  if (true) {\n  } else {\n  }\n}');
    eq(
      inLoop(B.insert(body('  if (a) delay(1);  // one'), { body: `${FIRST}/then`, index: 1 }, 'delay(2);')),
      '  if (a) {\n    delay(1);\n    delay(2);\n  }  // one'
    );
  });
  test('Blocks: a comment on the same line moves with its block', () => {
    eq(
      inLoop(B.move(body('  delay(1);  // one\n\n  delay(2);'), FIRST, { body: 'top/1/body', index: 2 })),
      '\n  delay(2);\n  delay(1);  // one'
    );
    eq(inLoop(B.set(body('  delay(1);  // one'), FIRST, 'note', 'two \\')), '  delay(1);  // two');
    eq(inLoop(B.set(body('  /* one */'), FIRST, 'text', 'two */ delay(1);')), '  /* two  delay(1); */');
    eq(inLoop(B.set(body('  //'), FIRST, 'text', 'two\nlines')), '  // two lines');
  });
  test('Blocks: a wrong value gives a reason, and it does not change the sketch', () => {
    const no = (text, slot, value, reason) => {
      const r = B.set(body(text), FIRST, slot, value);
      ok(r.error?.includes(reason) && !('code' in r), `${text} ${value}: ${JSON.stringify(r)}`);
    };
    for (const bad of [
      ');',
      '',
      '1, 2',
      '13); delay(5',
      '1 // x',
      '1 /* x',
      '"',
      'a = 5',
      '}',
      '#define A',
      'x++; y',
      '\\',
      '1\n#if A'
    ])
      for (const [text, slot] of [
        ['digitalWrite(13, HIGH);', 'pin'],
        ['digitalWrite(13, HIGH);', 'value'],
        ['delay(5);', 'time'],
        ['while (true) {}', 'condition'],
        ['int a = 5;', 'value'],
        ['repeat', 'times']
      ])
        no(text === 'repeat' ? 'for (int i = 0; i < 5; i++) {}' : text, slot, bad, '');
    no('digitalWrite(13, HIGH);', 'pin', '99', 'Pin 99');
    no('analogRead(A0);\ndelay(1);', 'pin', '3', '');
    no('delay(5);', 'time', 'speed', 'does not know the name speed');
    no('delay(5);', 'time', '"five"', 'not text');
    no('delay(5);', 'time', '99999999999', 'too large');
    no('pinMode(13, OUTPUT);', 'mode', 'HIGH', 'from the list');
    no('int a = 5;', 'name', 'delay', 'word of the Arduino language');
    no('int a = 5;', 'name', '2a', 'does not start with a digit');
    no('int a = 5; int b;', 'name', 'b', 'already uses');
    no('String a = b;', 'value', '5', 'needs text');
    eq(inLoop(B.set(body('  delay(5);'), FIRST, 'time', '010')), '  delay(10);');
  });
  test('Blocks: a text keeps quotes and backslashes', () => {
    for (const words of ['say "hi"', 'C:\\new', '\\', '"', '");}', 'a\nb\tc', '%d // /* √ 😀']) {
      const { code } = done(B.set(body('  Serial.println("a");'), FIRST, 'value', words)),
        slot = B.read(code).tops[1].bodies[0].blocks[0].slots[0];
      eq([slot.type, slot.text], ['text', words]);
      const c = AS.cpp.compile(code);
      ok(c.ok, c.diagnostics[0]?.message);
    }
  });
  test('Blocks: a calculation gets ( ) when it needs them', () => {
    const set = (text, path, slot, value) => inLoop(B.set(body(text), `${FIRST}/${path}`, slot, value));
    const START = '  int x = 1, a = 2;\n';
    const after = (text, path, slot, value) => {
      const code = body(START + text),
        r = done(B.set(code, `top/1/body/1/${path}`, slot, value));
      ok(AS.cpp.compile(r.code).ok, r.code);
      return inLoop(r).slice(START.length);
    };
    eq(after('  delay(2 * 3);', 'time', 'a', 'x + 1'), '  delay((x + 1) * 3);');
    eq(after('  delay(2 * 3);', 'time', 'a', 'x * 1'), '  delay(x * 1 * 3);');
    eq(after('  delay(2 - 3);', 'time', 'b', 'x - 1'), '  delay(2 - (x - 1));');
    eq(after('  delay(2 + 3 - a);', 'time', 'op', '*'), '  delay((2 + 3) * a);');
    eq(after('  delay(2 * 3 * a);', 'time/a', 'op', '+'), '  delay((2 + 3) * a);');
    eq(after('  delay(2 - (3 + a));', 'time', 'op', '+'), '  delay(2 + (3 + a));');
    eq(after('  delay((2 + 3) * a);', 'time/a', 'b', '4'), '  delay((2 + 4) * a);');
    eq(after('  delay(5-3);', 'time', 'b', '-2'), '  delay(5-(-2));');
    eq(set('  while (!true) {}', 'condition', 'a', '1 < 2'), '  while (!(1 < 2)) {}');
    eq(set('  while (1 < 2) {}', 'condition', 'b', 'true || false'), '  while (1 < (true || false)) {}');
  });
  test('Blocks: counters, names and types', () => {
    eq(inLoop(B.set(body('  int n = 0;\n  n++;'), 'top/1/body/1', 'by', '5')), '  int n = 0;\n  n += 5;');
    eq(inLoop(B.set(body('  int n = 0;\n  n--;'), 'top/1/body/1', 'by', '5')), '  int n = 0;\n  n -= 5;');
    eq(kinds(body('  --n;')), 'setup loop code');
    const loop = body('  for (int i = 0; i < 5; i++) {\n    delay(i);\n  }\n  int i = 3;');
    eq(inLoop(B.set(loop, FIRST, 'step', '2')).split('\n')[0], '  for (int i = 0; i < 5; i += 2) {');
    eq(
      inLoop(B.set(loop, FIRST, 'name', 'turn')),
      '  for (int turn = 0; turn < 5; turn++) {\n    delay(turn);\n  }\n  int i = 3;'
    );
    eq(kinds(body('  for (int i = 0; i < 5; i++) {\n    delay(1);\n  }')), 'setup loop repeat delay');
    eq(kinds(loop), 'setup loop count delay make');
    eq(inLoop(B.set(body('  const int a = 5;'), FIRST, 'type', 'String')), '  const String a = "";');
    ok(
      B.set('#define TWO LED + LED\nint LED = 1;\n' + body(''), 'top/1', 'name', 'lamp').error,
      'a macro uses the name'
    );
    ok(
      B.set('struct P { int v; };\nint v = 1;\n' + body('  P p;\n  p.v = 2;'), 'top/1', 'name', 'w').error,
      'a field has the name'
    );
  });
  test('Blocks: a block cannot go to a wrong place', () => {
    const code = body('  if (true) {\n    delay(1);\n  }\n  while (true) {\n    break;\n  }');
    const no = r => ok(r.error && !r.code, JSON.stringify(r));
    no(B.remove(code, 'top/0'));
    no(B.copy(code, 'top/1'));
    no(B.move(code, 'top/1', { body: 'top', index: 0 }));
    no(B.move(code, FIRST, { body: `${FIRST}/then`, index: 0 }));
    no(B.move(code, FIRST, { body: 'top', index: 0 }));
    no(B.move(code, 'top/1/body/1/body/0', { body: 'top/1/body', index: 0 }));
    no(B.insert(code, { body: 'top/1/body', index: 0 }, 'break;'));
    no(B.insert(code, { body: 'top/1/body', index: 9 }, 'delay(1);'));
    no(B.insert(code, { body: 'top/1/body', index: 0 }, 'delay(1); } void x() {'));
    no(B.insert(code, { body: 'top/1/body', index: 0 }, 'delay(1)'));
    no(B.insert(code, { body: 'top/1/body', index: 0 }, ''));
    no(B.insert(code, { body: 'top', index: 0 }, 'delay(1);'));
    no(B.insert(code, { slot: `${FIRST}/condition` }, 'delay(1);'));
    no(B.insert(code, {}, 'delay(1);'));
    no(B.remove(code, 'nothing'));
    no(B.set(code, FIRST, 'nothing', '1'));
    eq(B.move(code, FIRST, { body: 'top/1/body', index: 1 }).code, code);
  });
};
