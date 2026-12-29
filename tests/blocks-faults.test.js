// One test for each fault that a review found in the blocks.
import { prove } from '../lib/engine/blocks/edit.js';
import { Reading } from '../lib/engine/blocks/read.js';
import { sketches, walk } from './block-sketches.js';

export default ({ AS, test, ok, eq, run }) => {
  const B = AS.blocks,
    all = sketches(AS);
  const loop = text => `void setup() {\n}\n\nvoid loop() {\n${text}\n}\n`;
  const FIRST = 'top/1/body/0';
  const done = r => {
    ok(!r.error, r.error);
    return r.code;
  };
  const inLoop = r =>
    done(r)
      .split('void loop() {\n')[1]
      .replace(/\n\}\n$/, '');
  const kinds = code => {
    const list = [];
    walk(B.read(code).tops, b => list.push(b.kind));
    return list.join(' ');
  };
  const optionsAt = (code, key) => {
    let hit;
    walk(B.read(code).tops, b => b.slots.forEach(s => s.key === key && (hit = s.options)));
    return hit;
  };
  /** The code with no comments, so a statement in a comment is not there. */
  const live = code => code.replace(/\/\/[^\r\n]*/g, '').replace(/\s+/g, ' ');

  test('Fault 1: code does not go into the comment after {', () => {
    const code =
        'void setup() {\n}\nvoid loop() { // blink\n  digitalWrite(13, HIGH); delay(500);\n  digitalWrite(13, LOW); delay(501); }',
      r = done(B.remove(code, FIRST));
    ok(live(r).includes('{ delay(500); digitalWrite(13, LOW); delay(501); }'), r);
    const m = done(B.move(code, FIRST, { body: 'top/0/body', index: 0 }));
    ok(live(m).includes('{ delay(500); digitalWrite(13, LOW);'), m);
    const one = done(B.remove('void setup() { // blink\n  delay(1); }', 'top/0/body/0'));
    eq(live(one), 'void setup() { }');
  });
  test('Fault 2: a line comment can end with */', () => {
    for (const note of ['// digitalWrite(13, HIGH); /* on */', '// */']) {
      const code = loop(`  ${note}\n  delay(1); delay(2);`);
      const r = done(B.move(code, FIRST, { body: 'top/1/body', index: 2 }));
      ok(live(r).includes('delay(1); delay(2);'), r);
      ok(r.includes(note), r);
      const back = done(B.insert(loop('  delay(1); delay(2);'), { body: 'top/1/body', index: 1 }, note));
      ok(live(back).includes('delay(1); delay(2);'), back);
    }
    const red = '#define LED 13 /* red */',
      r = done(B.insert(loop('  delay(1); delay(2);'), { body: 'top/1/body', index: 1 }, red));
    ok(live(r).endsWith(`delay(1); ${red} delay(2); } `) && r.includes(red + '\n'), r);
  });
  test('Faults 1 and 2: the proof stops a change outside the block', () => {
    const code = loop('  delay(1); // one\n  delay(2);'),
      at = code.indexOf('delay(2)'),
      patches = [{ from: at, to: at, text: 'delay(3);' }],
      stops = next => {
        try {
          prove(new Reading(code), next, patches);
          return false;
        } catch {
          return true;
        }
      };
    const add = text => code.slice(0, at) + text + code.slice(at);
    ok(!stops(add('delay(3);\n  ')), 'a correct change');
    for (const [name, next] of [
      ['a lost block', add('delay(3);').replace('  delay(1);', ' ')],
      ['a changed comment', add('delay(3);').replace('// one', '// two')],
      ['a block in a comment', code.replace('// one\n  ', '// one delay(3); ')],
      ['a new { }', add('{ delay(3); }')],
      ['no change', code]
    ])
      ok(stops(next), name);
  });
  test('Faults 1 and 2: a # line keeps its own line', () => {
    const code = 'void setup() {}\nvoid loop() {\n  #define X 5\n#define Y 6\n  delay(X); delay(Y); }\n';
    for (const r of [B.remove(code, FIRST), B.move(code, FIRST, { body: 'top/1/body', index: 3 })])
      ok(/\n[ \t]*#define Y 6\n/.test(done(r)), r.code);
  });
  test('Fault 3: a new block does not select the counter of a loop', () => {
    const code = loop('  for (int i = 0; i < 10; i++) {\n  }'),
      place = { body: `${FIRST}/body`, index: 0 };
    for (const kind of ['set', 'change', 'variable']) {
      const e = B.catalogue.find(x => x.kind === kind);
      ok(!/\bi\b/.test(e.make(code, place)) && e.needs(code, place).length === 1, `${kind}: ${e.make(code, place)}`);
    }
    const named = loop(
      '  for (int i = 0; i < 10; i++) {\n    delay(5);\n    delay(i);\n  }\n  for (int i = 0; i < 10; i++) {\n    delay(5);\n  }'
    );
    ok(optionsAt(named, `${FIRST}/body/0/time`).includes('i'), 'a count block shows its counter');
    ok(!optionsAt(named, 'top/1/body/1/body/0/time').includes('i'), 'a repeat block has no counter in its lists');
    const set = 'int a;\n' + loop('  for (int i = 0; i < 10; i++) {\n    a = i;\n  }');
    eq(optionsAt(set, 'top/2/body/0/body/0/name'), ['a'], 'the names that a set block can change');
  });
  test('Fault 3: a sketch with loops comes to its end with each new block in it', () => {
    const top = 'int total = 0;',
      hosts = [
        'for (int i = 0; i < 3; i++) {\n}',
        'for (byte i = 0; i < 3; i++) {\n  total += i;\n}',
        'for (int i = 3; i > 0; i--) {\n  for (int j = 0; j < 2; j++) {\n  }\n}'
      ];
    for (const host of hosts)
      for (const withTotal of [true, false]) {
        const inner = withTotal ? host : host.replace('  total += i;\n', ''),
          code = `${withTotal ? top : ''}\nvoid setup() {\n${inner}\n}\nvoid loop() {\n}\n`;
        for (const e of B.catalogue) {
          if (!/^(statement|any)$/.test(e.shape) || e.kind === 'while') continue;
          for (const place of B.places(code, e)) {
            if (!place.body.startsWith(`top/${withTotal ? 1 : 0}/body/`)) continue;
            const r = done(B.insert(code, place, e.make(code, place), e.needs(code, place))),
              end = r.indexOf('\n}\nvoid loop');
            const ending = r.slice(0, end) + '\nSerial.println("the end");' + r.slice(end),
              sim = run(ending.replace('void setup() {', 'void setup() {\nSerial.begin(9600);'), 0);
            while (sim.ms < 30000 && !sim.serial.includes('the end')) sim.runFor(200);
            const printed = sim.serial.trim();
            ok(printed.endsWith('the end'), `${e.label} at ${JSON.stringify(place)}: ${printed}\n${r}`);
          }
        }
      }
  });
  test('Fault 4: each place that places() offers for a value takes it', () => {
    let moves = 0;
    for (const { name, code } of all.filter(
      (_, i) => i % 9 === 0 || /DIGITS\[i\]|notes\[i\]|1 << i/.test(all[i].code)
    )) {
      const slots = [];
      walk(B.read(code).tops, b => b.slots.forEach(s => s.block && slots.push(s)));
      for (const s of slots.slice(0, 12))
        for (const place of B.places(code, s.block, s.key)) {
          const r = B.move(code, s.key, place);
          ok(!r.error, `${name}: move ${s.text} to ${place.slot}: ${r.error}`);
          moves++;
        }
    }
    ok(moves > 2000, `only ${moves} moves`);
  });
  test('Fault 5: a new type keeps volatile, static and const', () => {
    for (const [before, type, after] of [
      ['volatile int a = 1;', 'long', 'volatile long a = 1;'],
      ['static int a = 1;', 'float', 'static float a = 1;'],
      ['static volatile unsigned long a;', 'int', 'static volatile int a;'],
      ['volatile const int a = 1;', 'byte', 'volatile const byte a = 1;'],
      ['static const int a = 1;', 'String', 'static const String a = "";'],
      ['int const a = 1;', 'long', 'long const a = 1;'],
      ['unsigned long volatile a = 1;', 'int', 'int volatile a = 1;']
    ])
      eq(inLoop(B.set(loop('  ' + before), FIRST, 'type', type)), '  ' + after);
    eq(kinds('unsigned volatile long a = 1;'), 'code');
  });
  test('Fault 6: a new sign beside a minus sign', () => {
    const set = (text, sign) =>
      inLoop(B.set(loop(`  int x = 1;\n  delay(${text});`), 'top/1/body/1/time', 'op', sign)).split('\n')[1];
    eq(set('x*-1', '-'), '  delay(x-(-1));');
    eq(set('x*-1', '+'), '  delay(x+(-1));');
    eq(set('x++*2', '+'), '  delay((x++)+2);');
  });
  const HARD = [
    '',
    'int',
    'void loop() {',
    '"',
    '#if A',
    '#define A {',
    '/*',
    '\\',
    loop('  delay(x*-1);'),
    'int a = ;',
    'for (;;)',
    loop('  if () {}\n  delay();\n  for (int i = 0; i < ; i++) {}'),
    null,
    undefined,
    7,
    {},
    []
  ];
  test('Fault 6: no function throws, for any text', () => {
    const odd = [undefined, null, '', 'x', 5, {}, [], 'top/1', FIRST, `${FIRST}/time`];
    for (const code of HARD) {
      B.read(code);
      B.calls(code).forEach(e => e.make(code));
      for (const e of B.catalogue) {
        ok(typeof e.make(code) === 'string' && Array.isArray(e.needs(code)));
        B.places(code, e);
      }
      for (const a of odd) {
        B.places(code, a);
        B.places(code, { shape: a }, a);
        B.remove(code, a);
        B.copy(code, a);
        for (const b of odd) {
          B.catalogue.find(e => e.kind === 'set').make(code, { body: a, index: b });
          for (const place of [b, { body: b, index: 0 }, { slot: b }, { body: 'top', index: b }]) {
            B.move(code, a, place);
            B.insert(code, place, a, b);
          }
          for (const c of ['time', 'op', 'name', b]) B.set(code, a, c, b);
        }
      }
    }
  });
  test('Fault 7: a name cannot be a type', () => {
    for (const name of ['double', 'short', 'word', 'void', 'boolean', 'uint8_t', 'int', 'auto', 'class'])
      ok(B.set(loop('  int a = 0;'), FIRST, 'name', name).error, name);
  });
  test('Fault 8: a macro above uses the name of a local variable', () => {
    const code = '#define SHOW Serial.println(n)\n' + loop('  int n = 0;\n  SHOW;');
    ok(/# line/.test(B.set(code, 'top/2/body/0', 'name', 'm').error));
  });
  test('Fault 9: a new repeat block has a different counter than the loop around it', () => {
    const e = B.catalogue.find(x => x.kind === 'repeat'),
      code = loop('  for (int i = 0; i < 5; i++) {\n    delay(i);\n  }');
    const make = (body, index) => /int (\w+)/.exec(e.make(code, { body, index }))[1];
    eq([make('top/1/body', 0), make(`${FIRST}/body`, 0), make('top/1/body', 1)], ['i', 'j', 'i']);
    eq(/int (\w+)/.exec(e.make(code))[1], 'j', 'with no place');
  });
  test('Fault 10: repeat N times turns N times', () => {
    const kind = (type, n, more = '') =>
      kinds(more + loop(`  for (${type} i = 0; i < ${n}; i++) {\n  }`)).match(/repeat|count/)[0];
    for (const [type, n, want] of [
      ['int', '10', 'repeat'],
      ['int', '32767', 'repeat'],
      ['int', '40000', 'count'],
      ['byte', '255', 'repeat'],
      ['byte', '300', 'count'],
      ['char', '127', 'repeat'],
      ['char', '128', 'count'],
      ['long', '40000', 'repeat'],
      ['unsigned int', '65535', 'repeat'],
      ['float', '10', 'count'],
      ['bool', '2', 'count'],
      ['int', '2.5', 'count'],
      ['int', 'random(5)', 'count'],
      ['int', '-5', 'count']
    ])
      eq(kind(type, n), want, `${type} ${n}`);
    eq(kind('int', 'N', 'const int N = 5;\n'), 'repeat');
    eq(kind('int', 'N', 'const byte N = 5;\n'), 'repeat');
    eq(kind('byte', 'N', 'const int N = 500;\n'), 'count');
    eq(kind('int', 'N', 'int N = 5;\n'), 'count');
    const code = loop('  for (int i = 0; i < 10; i++) {\n  }');
    ok(/32767/.test(B.set(code, FIRST, 'times', '40000').error), 'a number that the counter cannot reach');
    eq(B.insert(code, { slot: `${FIRST}/times` }, 'random(5)').key, `${FIRST}/to`);
  });
  test('Fault 11: a note with many lines keeps its lines', () => {
    const note = '  /* one\n     two */';
    const text = B.read(loop(note)).tops[1].bodies[0].blocks[0].slots[0].text;
    eq(inLoop(B.set(loop(note), FIRST, 'text', text)), note);
    eq(inLoop(B.set(loop(note), FIRST, 'text', 'three\nfour')), '  /* three\nfour */');
    eq(inLoop(B.set(loop('  // one'), FIRST, 'text', 'three\nfour')), '  // three four');
  });
  test('Fault 12: a new block and the same block of the sketch have the same words', () => {
    const same = /^(math|count|repeat|while|set|change|note|const|make|servo\..*|lcd\..*)$/;
    for (const e of B.catalogue.filter(x => same.test(x.kind))) {
      const value = e.shape === 'value',
        code = value ? loop('  delay(1);') : loop(''),
        place = value ? { slot: `${FIRST}/time` } : { body: 'top/1/body', index: 0 },
        r = B.insert(code, place, e.make(code, place), e.needs(code, place));
      let hit;
      walk(B.read(done(r)).tops, b => b.key === r.key && (hit = b));
      const words = hit.label.replace('[op]', hit.kind === 'math' ? hit.slots[1].text : '[op]');
      eq(e.label, words);
    }
  });

  // ---------- The second review ----------
  const setFirst = (text, slot, value, more = '') => B.set(more + loop(text), FIRST, slot, value);
  test('Second review 2: the step of a loop is never 0', () => {
    const code = loop('  int gap = 2;\n  for (int i = 0; i < 10; i += abs(gap)) {\n    Serial.println(1);\n  }'),
      step = 'top/1/body/1/step',
      print = 'top/1/body/1/body/0/value';
    for (const r of [B.remove(code, step), B.move(code, step, { slot: print })])
      ok(done(r).includes('i += 1)'), r.code);
    ok(done(B.remove(code.replace('abs(gap)', 'gap * 2'), step + '/a')).includes('i += 1 * 2)'));
    const count = '  for (byte i = 0; i < 250; i += 5) {\n    delay(i);\n  }';
    for (const [slot, value] of [
      ['step', '0'],
      ['step', '-1'],
      ['step', '0.5'],
      ['step', '8'],
      ['to', '256']
    ])
      ok(/^This loop /.test(setFirst(count, slot, value).error), `${slot} ${value}`);
    ok(setFirst(count.replace('250', '255'), 'op', '<=').error, 'a sign that makes the loop endless');
    ok(setFirst('  for (byte i = 9; i > 0; i--) {\n    delay(i);\n  }', 'op', '>=').error, 'byte down to 0');
    done(setFirst(count, 'step', '6'));
    done(setFirst(count.replace('byte', 'float'), 'step', '0.5'));
    const [place] = B.places(
      code,
      B.catalogue.find(e => e.kind === 'number')
    ).filter(p => p.slot === step);
    eq(B.catalogue.find(e => e.kind === 'number').make(code, place), '1');
  });
  test('Second review 2: a value that leaves the condition of a loop does not make it endless', () => {
    const top = 'const int MAX = 5;\nint x = 1;\nint y = 2;\nbool on = true;\n';
    for (const [condition, slot, want] of [
      ['on && x < 5', '', 'false'],
      ['on && x < 5', '/a', 'false && x < 5'],
      ['!(on || x < 5)', '/a/a', '!(true || x < 5)'],
      ['x < 5', '/a', '5 < 5'],
      ['x <= 5', '/a', '6 <= 5'],
      ['x >= 0', '/a', '-1 >= 0'],
      ['x < MAX', '/a', 'MAX < MAX'],
      ['x <= MAX', '/a', 'MAX + 1 <= MAX'],
      ['MAX > x', '/b', 'MAX > MAX'],
      ['x != 0', '/a', '0 != 0'],
      ['x == 0', '/a', '1 == 0'],
      ['digitalRead(2) == LOW', '/a', 'HIGH == LOW'],
      ['!(x < 5)', '/a/a', '!(4 < 5)'],
      ['x + 5 > 0', '/a/a', '-5 + 5 > 0']
    ])
      eq(
        done(B.remove(top + loop(`  while (${condition}) {\n  }`), `top/5/body/0/condition${slot}`))
          .split('while ')[1]
          .split(' {')[0],
        `(${want})`,
        condition + slot
      );
    eq(
      inLoop(B.remove(loop('  delay(9 / abs(2));\n  delay(9 % abs(2));'), `${FIRST}/time/b`)).split('\n')[0],
      '  delay(9 / 1);'
    );
    const wait = loop('  while (digitalRead(2) == LOW) {\n  }');
    for (const e of B.catalogue.filter(x => /^(logic|compare|not|math|level|number)$/.test(x.kind))) {
      const slot = `${FIRST}/condition`,
        r = done(B.insert(wait, { slot }, e.make(wait, { slot }))),
        text = /while \((.*)\) \{/.exec(r)[1];
      ok(!Function(`const HIGH = 1, LOW = 0; return ${text};`)(), `${e.label}: ${text}`);
    }
  });
  test('Second review 5: a macro without a semicolon does not lock the blocks', () => {
    const top = '#define FOREVER while (1)\n#define NEXT x++;\n#define WHEN(a) if (a)\n#define MANY FOREVER\n';
    for (const [text, want] of [
      ['  FOREVER {\n    delay(1);\n  }', 'code'],
      ['  FOREVER {\n    delay(1);\n  }\n  delay(2);', 'code delay'],
      ['  MANY delay(1);\n  delay(2);', 'code delay'],
      ['  NEXT\n  if (x) {\n  } else {\n  }', 'code if'],
      ['  NEXT;\n  delay(1);', 'code delay'],
      ['  WHEN(x) delay(1);\n  else delay(3);\n  delay(2);', 'code delay'],
      ['  if (x) NEXT\n  delay(2);', 'if code delay']
    ])
      eq(kinds(top + loop(text)), 'code code code code setup loop ' + want, text);
    eq(kinds('#define PINS const int A = 1;\nPINS\nint b = 1;'), 'code code make');
    const log = '#ifdef DEBUG\n#define LOG(x) Serial.println(x);\n#else\n#define LOG(x)\n#endif\n';
    eq(kinds(log + loop('  LOG(5)\n  delay(1);\n  LOG(6);\n  delay(2);')), 'code setup loop code delay code delay');
  });
  test('Second review 6: a statement goes between two comments of one line', () => {
    const code = loop('  delay(1); /* a */ // b');
    for (const place of B.places(code, { shape: 'statement', kind: 'delay' })) {
      const r = done(B.insert(code, place, 'delay(9);'));
      ok(live(r.replace('/* a */', '')).includes('delay(9);') && /\/\/ b\n/.test(r) && r.includes('/* a */'), r);
    }
  });
  test('Second review 8: a name must also work on a real board', () => {
    for (const name of 'mutable explicit noexcept alignas typeid bitand xor_eq PORTB DDRD PINC PB5 B1 B0101 TCNT1 OCR1A SREG UDR0 main __x _X PROGMEM int64_t'.split(
      ' '
    ))
      ok(setFirst('  int a = 0;', 'name', name).error, name);
    for (const name of ['mutableSpeed', 'portB', 'PORT', 'B2', 'BOX', 'pin_', 'bits', 'SPEED', 'PIN', 'TIMER'])
      done(setFirst('  int a = 0;', 'name', name));
  });
  test('Second review 10: a comment on its own line stays on its own line', () => {
    const code = "void setup() {}\nvoid loop() {\n  delay(1);\n#define X 5\n  // it's\n  delay(X); }\n";
    ok(/delay\(1\);\n\s*\/\/ it's\n/.test(done(B.remove(code, 'top/1/body/1'))), 'the comment moved');
  });
  test('Second review 11: a new name changes only in its own function', () => {
    const f = name => `void ${name}(int n) {\n  int a = n;\n  delay(a);\n}\n`,
      code = f('one') + f('two') + 'void setup() {}\nvoid loop() {}\n';
    eq(
      done(B.set(code, 'top/0/body/0', 'name', 'b')),
      code.replace('int a = n;\n  delay(a);', 'int b = n;\n  delay(b);')
    );
    eq(
      done(B.set(code, 'top/1/body/0', 'name', 'b')),
      f('one') + f('two').replace('int a', 'int b').replace('(a)', '(b)') + 'void setup() {}\nvoid loop() {}\n'
    );
  });
  test('A // comment stays separate when the block in front of it leaves', () => {
    const code = 'int a = 1; /* n */ // m\nint b = 2;\nvoid setup() { /* n */ // on\n  delay(1); }\nvoid loop() {}\n';
    for (const [key, body, index] of [
      ['top/1', 'top/4/body', 0],
      ['top/1', 'top', 6],
      ['top/4/body/0', 'top/4/body', 3],
      ['top/4/body/0', 'top/5/body', 0]
    ]) {
      const r = B.move(code, key, { body, index });
      eq(kinds(done(r)).split(' ').sort(), kinds(code).split(' ').sort(), r.code);
      ok(/\n[ \t]*\/\/ (m|on)\n/.test(r.code), r.code);
    }
  });
  test('No loop of the app keeps going when its step leaves', () => {
    let count = 0;
    for (const { name, code } of all)
      walk(B.read(code).tops, b => {
        if (b.kind !== 'count') return;
        count++;
        const r = B.remove(code, `${b.key}/step`);
        ok(/(\+\+|--|[-+]= *1)\)/.test(done(r).slice(b.from).split('{')[0]), name);
      });
    ok(count > 50, `only ${count} loops`);
  });

  // ---------- The third review ----------
  const SIZE = { byte: [0, 255], char: [-128, 127], int: [-32768, 32767] };
  /** Counts the turns of a loop as the Uno does it. A number that is too large starts again. */
  const ends = (type, from, op, to, step) => {
    const [low, high] = SIZE[type],
      goesOn = Function('i', `return i ${op} ${to};`);
    if (op === '==') return true;
    let i = from;
    for (let turn = 0; goesOn(i); turn++) {
      i += step;
      if (turn > 70000 || i < low || i > high) return false;
    }
    return true;
  };
  test('Third review 1 and 4: set refuses exactly the loops that do not come to their end', () => {
    let refused = 0,
      accepted = 0;
    for (const [type, starts, limits] of [
      ['byte', [0, 5, 100], [0, 5, 250, 252, 254, 255]],
      ['char', [-128, 0, 100], [-128, -120, 0, 120, 127]],
      ['int', [0, 32000], [-32768, 0, 5, 32765, 32767]]
    ])
      for (const from of starts)
        for (const to of limits)
          for (const step of [-7, -5, -2, -1, 1, 2, 5, 7])
            for (const op of ['<', '<=', '>', '>=', '==', '!=']) {
              const text = (a, o, b, s) =>
                  `  for (${type} i = ${a}; i ${o} ${b}; i ${step < 0 ? '-' : '+'}= ${s}) {\n    delay(i);\n  }`,
                end = ends(type, from, op, to, step),
                wants = [
                  [text(from, '==', to, Math.abs(step)), 'op', op],
                  [text(from, op, to, 'abs(1)'), 'step', String(Math.abs(step))]
                ];
              if (ends(type, from, op, from, step))
                wants.push([text(from, op, from, Math.abs(step)), 'to', String(to)]);
              if (ends(type, to, op, to, step)) wants.push([text(to, op, to, Math.abs(step)), 'from', String(from)]);
              for (const [code, slot, value] of wants) {
                if (op === '==' && slot === 'op') continue;
                const { error } = setFirst(code, slot, value);
                eq(!error, end, `${code}: ${slot} ${value}, ${error}`);
                if (error) refused++;
                else accepted++;
              }
            }
    ok(refused > 1000 && accepted > 1000, `${refused} refused, ${accepted} accepted`);
  });
  test('Third review 2: a new value in the step is 1, and a calculation with the result 0 is refused', () => {
    for (const code of [
      loop('  for (byte i = 0; i < 255; i += 5) {\n    delay(i);\n  }'),
      loop('  for (int i = 9; i > 0; i -= 3) {\n    delay(i);\n  }')
    ]) {
      const step = `${FIRST}/step`;
      let count = 0;
      for (const e of B.catalogue.filter(x => /^(value|condition)$/.test(x.shape))) {
        if (!B.places(code, e).some(p => p.slot === step)) continue;
        const text = e.make(code, { slot: step });
        done(B.insert(code, { slot: step }, text, e.needs(code, { slot: step })));
        if (e.kind === 'variable' || (/[a-z]\w*\(/.test(text) && !/^(map|abs|constrain)\(/.test(text))) continue;
        const names = { HIGH: 1, map: v => v, abs: Math.abs, constrain: v => v };
        eq(+Function(...Object.keys(names), `return ${text};`)(...Object.values(names)), 1, e.label);
        count++;
      }
      ok(count >= 12, `only ${count} values`);
      for (const value of ['1 - 1', '0 * 5', '1 / 2', '!true', 'false', '(2 - 2)'])
        ok(/^This loop /.test(B.set(code, FIRST, 'step', value).error), value);
      done(B.set(code, FIRST, 'step', '2 - 1'));
      const sum = done(B.set(code, FIRST, 'step', '3 - 2'));
      ok(/^This loop /.test(B.set(sum, step, 'a', '2').error), 'a part of the step');
      ok(/= 3 - 2\)/.test(done(B.remove(sum, `${step}/a`))), 'a start value that works');
    }
  });
  test('A loop with a second condition behind its limit takes each step', () => {
    const code = loop('  int d = 1;\n  for (int f = d + 1; f >= 0 && f < 3; f += d) {\n    delay(f);\n  }');
    ok(done(B.remove(code, 'top/1/body/1/step')).includes('f += 1)'));
    done(B.set(code, 'top/1/body/1', 'step', '2'));
  });
  test('Third review 5: a comment behind a macro does not lock the blocks', () => {
    const log = '#ifdef DEBUG\n#define LOG(x) Serial.println(x);\n#else\n#define LOG(x)\n#endif\n';
    eq(
      kinds(log + loop('  LOG(5) // five\n  delay(1);\n  LOG(6) /* six */ // b\n')),
      'code setup loop code delay code note note'
    );
    eq(kinds(log + loop('  LOG(5) // five')), 'code setup loop code');
  });
  test('Third review 6: an edit that breaks a correct sketch does not ask for a correction', () => {
    const code = '#define FOREVER while (1)\nvoid setup() {}\nvoid loop() {\n  FOREVER {\n    delay(1);\n  }\n}\n';
    eq(B.move(code, 'top/0', { body: 'top', index: 3 }).error, 'This change breaks the sketch.');
    eq(B.remove('void loop() {', 'top/0').error, 'Correct the error in the code first.');
  });
};
