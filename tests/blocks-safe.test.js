// The blocks with text from a stranger: names that each object has, very deep text and very long text. PART=0/6 runs one sixth.
import { inLoop, lost, walk } from './block-sketches.js';

const NAMES = [...Object.getOwnPropertyNames(Object.prototype), 'prototype'];
const ROLES = {
  'a call': n => inLoop(`  ${n}();\n  delay(${n}(5));`),
  'a function': n => `int ${n}() {\n  return 1;\n}\n` + inLoop(`  ${n}();`),
  'a parameter': n => `void f(int ${n}) {\n  delay(${n});\n}\n` + inLoop('  f(5); // hello'),
  'a type': n =>
    `${n} a;\nvoid f(${n} b) {\n}\n${n} g() {\n}\n` + inLoop(`  ${n} c = 1;\n  c.write(5);\n  g();\n  f(c);`),
  'a variable': n => `const int ${n} = 1;\n` + inLoop(`  ${n} = 2;\n  for (int i = 0; i < ${n}; i++) {\n  }`),
  'a counter': n => inLoop(`  for (int ${n} = 0; ${n} < 5; ${n}++) {\n    delay(${n});\n  }`),
  'a macro': n => `#define ${n} 5\n` + inLoop(`  delay(${n});\n  for (int i = 0; i < ${n}; i++) {\n  }`),
  'an object': n => `Servo ${n};\n` + inLoop(`  ${n}.write(5);\n  ${n}.attach(9);`),
  'a member': n => inLoop(`  Serial.${n}(5);\n  a.${n}();\n  delay(a.${n});`),
  'a # line': n => `#${n}\n#include <${n}>\n` + inLoop('')
};
const DEEP = 10000,
  LONG = 400000,
  many = (text, n = DEEP) => text.repeat(n),
  long = text => text.repeat(Math.ceil(LONG / text.length));
const HARD = {
  '( )': inLoop(`  delay(${many('(')}1${many(')')});`),
  '[ ]': inLoop(`  ${many('a[')}1${many(']')} = 1;`),
  '{ }': inLoop(many('{') + many('}')),
  'if in if': inLoop(many('if (a) {') + many('}')),
  'if without braces': inLoop(many('if (a) ') + ';'),
  'else if': inLoop('if (a) {}' + many(' else if (a) {}')),
  'do in do': inLoop(many('do ') + ';' + many(' while (a);')),
  'calls in calls': inLoop(`  delay(${many('f(')}1${many(')')});`),
  casts: inLoop(`  delay(${many('(int)')}1);`),
  signs: inLoop(`  delay(${many('- ')}1);`),
  'comments in a # line': `#define A 1${many(' /*\n*/')}\n` + inLoop(''),
  'open comments in # lines': long('#/*\n'),
  comments: inLoop(long('/* a */')),
  'a long sum': inLoop(`  delay(${long('1+')}1);`),
  'many arguments': inLoop(`  f(${long('1,')}1);`),
  'a long list': `int a[] = {${long('1,')}1};`,
  'bodies with no name': `a${long('{}')};`,
  'quotes in a # line': `#define A ${long('\\"')}\n` + inLoop(''),
  'one long line': inLoop(long('{//')),
  statements: inLoop(long('  delay(1);\n')),
  'variables and uses': inLoop(
    Array.from({ length: LONG / 28 }, (_, i) => `  int v${i} = 1;\n  v${i} = 2;\n`).join('')
  ),
  objects: inLoop(Array.from({ length: LONG / 32 }, (_, i) => `  Servo s${i};\n  s${i}.write(1);\n`).join(''))
};

export default ({ AS, test, ok, eq }) => {
  const B = AS.blocks,
    [part, parts] = (process.env.PART || '0/1').split('/').map(Number),
    entry = kind => B.catalogue.find(e => e.kind === kind);
  /** Uses each function one time. An error that is not a text goes to the test. */
  const tryAll = (code, name) => {
    const { ok: good, tops } = B.read(code),
      body = tops.findLast(b => b.bodies.length)?.bodies[0].key ?? 'top',
      first = `${body}/0`,
      results = [];
    for (const e of [entry('repeat'), entry('variable'), ...B.calls(code).slice(0, 3)]) {
      const [place = { body, index: 0 }] = B.places(code, e);
      results.push(B.insert(code, place, e.make(code, place), e.needs(code, place)));
    }
    results.push(B.remove(code, first), B.copy(code, first), B.move(code, first, { body, index: 2 }));
    for (const slot of ['name', 'time', 'text', '-note']) results.push(B.set(code, first, slot, '5'));
    for (const r of results) ok(typeof r.error === 'string' || (good && B.read(r.code).ok), name);
  };

  test('Blocks: a sketch can use the names that each object has', () => {
    for (const n of NAMES.filter((_, i) => i % parts === part))
      for (const [role, make] of Object.entries(ROLES)) {
        const code = make(n),
          name = `${n} as ${role}`,
          { ok: good, error, tops } = B.read(code);
        ok(good, `${name}: ${error?.message}`);
        eq(lost(code, tops), '', name);
        walk(tops, b => {
          for (const text of [b.label, b.say, ...b.slots.flatMap(s => [s.text, ...s.options])])
            ok(typeof text === 'string' && !text.includes('native code'), name);
        });
        for (const e of B.calls(code)) ok(!/native|undefined/.test(e.make(code) + e.label), name);
        tryAll(code, name);
      }
    eq(B.read(ROLES['a function']('toString')).tops[0].kind, 'function');
  });
  test('Blocks: a new name can be a name that each object has', () => {
    for (const n of NAMES) {
      const r = B.set('int a = 1;\n' + inLoop('  a = 2;'), 'top/0', 'name', n);
      if (n.startsWith('__')) ok(/word of the Arduino language/.test(r.error), n);
      else eq(r.code, `int ${n} = 1;\n` + inLoop(`  ${n} = 2;`), n);
    }
  });
  test('Blocks: very deep and very long text gives an answer, and no function throws', () => {
    for (const [name, code] of Object.entries(HARD).filter((_, i) => i % parts === part)) {
      const { ok: good, error, tops } = B.read(code);
      if (good) eq(lost(code, tops), '', name);
      else ok(error.message.endsWith('.') && error.line > 0, name);
      tryAll(code, name);
    }
  });
  test('Blocks: the places for a value come quickly in a sketch with 2000 variables', () => {
    const lines = make => Array.from({ length: 2000 }, (_, i) => make(i)).join('\n'),
      code = `${lines(i => `int v${i} = 1;`)}\n${inLoop(lines(() => '  delay(v1);'))}`;
    const flags = code.replace(/int v/g, 'bool v');
    for (const [kind, text] of [
      ['millis', code],
      ['variable', code],
      ['set', code],
      ['variable', flags]
    ]) {
      const times = [1, 2, 3, 4, 5].map(() => {
        const start = performance.now();
        ok(B.places(text, entry(kind)).length >= 2000, kind);
        return performance.now() - start;
      });
      // The normal time is about 40 ms. A computer for the checks on GitHub is slower, so the limit is higher.
      ok(Math.min(...times) < 400, `${kind}: ${Math.min(...times)} ms`);
      if (process.env.SHOW) console.log(kind, times.map(Math.round));
    }
  });
  test('Blocks: a note cannot take the next line', () => {
    for (const words of ['C:\\', 'C:\\ \\', 'C:\\ \\ \t\\ ', 'C: \n\\ \n\\'])
      eq(
        B.set(inLoop('  // a\n  delay(1);'), 'top/1/body/0', 'text', words).code,
        inLoop('  // C:\n  delay(1);'),
        JSON.stringify(words)
      );
  });
  test('Blocks: a parameter with the name note is not the comment', () => {
    const code = 'void f(int note) {\n}\n' + inLoop('  f(5); // hello'),
      [block] = B.read(code).tops[2].bodies[0].blocks;
    ok(B.set(code, block.key, 'note', '7').code.includes('f(7); // hello'));
    ok(B.set(code, block.key, block.note.name, 'yes').code.includes('f(5); // yes'));
  });
};
