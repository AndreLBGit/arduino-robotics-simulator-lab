// The list of new blocks. make(code, place) gives the text of a block, and needs(code, place) gives the lines that it needs at the top.
import { FORMS, OBJECTS, sayOf } from './forms.js';
import { findName, namesIn, Reading, WANTED } from './read.js';
import { answerFor, inStep, startOf } from './start.js';

const wordsOf = tokens => {
  const words = new Set();
  for (const { k, v } of tokens) {
    if (k === 'id') words.add(v);
    if (k === 'dir') for (const word of v.match(/[A-Za-z_]\w*/g) ?? []) words.add(word);
  }
  return words;
};
/** The first free name: number, number2, number3. */
export function freeName(reading, name) {
  const { free, words } = (reading.names ??= { free: new Map(), words: wordsOf(reading.tokens) });
  if (!free.has(name)) {
    const base = name.replace(/\d+$/, '') || name;
    let next = name;
    for (let n = 2; words.has(next); n++) next = base + n;
    free.set(name, next);
  }
  return free.get(name);
}
const NUMBER = /^(int|long|unsigned long|float|byte)$/;
const firstIn = scope => namesIn(scope, 'changing').find(name => NUMBER.test(findName(scope, name).type));
/** The oldest number variable of a place. Each scope keeps its answer for the scopes in it. */
const numberIn = (reading, place) => {
  const scope = reading.scopeAt(place),
    chain = [];
  let v = scope;
  for (; v && v.number === undefined; v = v.up) chain.push(v);
  let number = v?.number ?? null;
  for (const next of chain.reverse()) {
    if (number === next.name) number = firstIn(next) ?? null;
    else if (!number && NUMBER.test(next.type) && WANTED.changing(next)) number = next.name;
    next.number = number;
  }
  return number;
};
/** A letter that no name around the place uses. */
const freeCounter = (reading, place) => {
  const taken = new Set([...reading.functions.keys(), ...reading.loose]);
  for (let v = reading.scopeAt(place); v; v = v.up) taken.add(v.name);
  const free = [...'ijkmn'].find(name => (place ? !taken.has(name) : freeName(reading, name) === name));
  return free ?? freeName(reading, 'i');
};
const objectIn = (reading, type) => {
  for (let v = reading.scope; v; v = v.up) if (v.type === type && !v.array) return v.name;
  return null;
};

/** The lines that the top of the sketch does not have yet. */
export const missing = (reading, lines) => {
  if (!lines.length) return [];
  const plain = text => text.replace(/\s+/g, '');
  reading.lines ??= new Set(
    reading.tops
      .filter(b => !b.bodies.length)
      .map(b => plain(reading.code.slice(b.from, b.note ? b.note.from - 2 : b.to)))
  );
  return lines.filter(line => !reading.lines.has(plain(line)));
};

const entry = (group, kind, shape, label, say, make, needs = () => []) => {
  const linesAt = (r, place) => missing(r, needs(r, place));
  return {
    group,
    kind,
    shape,
    label,
    say,
    make: (code, place) => make(new Reading(code), place),
    needs: (code, place) => linesAt(new Reading(code), place),
    textAt: make,
    linesAt
  };
};
const entries = FORMS.filter(f => !f.hidden).map(f => {
  const [type] = f.name.split('.'),
    part = OBJECTS.get(type);
  if (!part)
    return entry(f.group, f.kind, f.shape, f.label, sayOf(f.name), (r, place) =>
      f.one && inStep(r, place?.slot) ? f.one : f.make
    );
  const name = r => objectIn(r, type) ?? freeName(r, part.slot);
  return entry(
    f.group,
    f.kind,
    f.shape,
    f.label,
    sayOf(f.name),
    r => f.make.replace(part.slot, name(r)),
    r => (objectIn(r, type) ? [] : [`#include ${part.header}`, part.make(name(r))])
  );
});

const control = (kind, label, text) => entry('control', kind, 'statement', label, sayOf(kind), () => text);
/** `no` and `yes` are for a loop. In a condition, they give the answer that ends the loop. A step gets `yes`, which is 1. */
const value = (kind, shape, label, say, text, no = text, yes = text) =>
  entry('values', kind, shape, label, say, (r, place) => {
    const answer = place?.slot ? answerFor(r, place.slot) : null;
    return (answer ?? inStep(r, place?.slot)) ? yes : answer === null ? text : no;
  });
const change = (kind, label, say, text) =>
  entry(
    'variables',
    kind,
    kind === 'variable' ? 'value' : 'statement',
    label,
    say,
    (r, place) => text(numberIn(r, place) ?? freeName(r, 'number')),
    (r, place) => (numberIn(r, place) ? [] : [`int ${freeName(r, 'number')} = 0;`])
  );
const box = (type, name, start, kind = 'make') =>
  entry(
    'variables',
    kind,
    'any',
    `make ${kind === 'const' ? 'fixed ' : ''}[type] [name] = [value]`,
    sayOf(kind === 'const' ? kind : type),
    r => `${kind === 'const' ? 'const ' : ''}${type} ${freeName(r, name)} = ${start};`
  );

export const catalogue = [
  ...entries,
  control('if', 'if [condition]', 'if (digitalRead(2) == LOW) {\n}'),
  control('if', 'if [condition], else', 'if (digitalRead(2) == LOW) {\n} else {\n}'),
  control(
    'if',
    'if [condition], else if, else',
    'if (analogRead(A0) < 300) {\n} else if (analogRead(A0) < 600) {\n} else {\n}'
  ),
  entry('control', 'repeat', 'statement', 'repeat [times] times', sayOf('for'), (r, place) => {
    const i = freeCounter(r, place);
    return `for (int ${i} = 0; ${i} < 10; ${i}++) {\n}`;
  }),
  entry(
    'control',
    'count',
    'statement',
    'count [name] from [from] while it is [op] [to], add [step]',
    sayOf('for'),
    r => {
      const name = freeName(r, 'number');
      return `for (int ${name} = 0; ${name} <= 255; ${name} += 5) {\n}`;
    }
  ),
  control('while', 'repeat while [condition]', 'while (digitalRead(2) == HIGH) {\n}'),
  control('break', 'leave the loop', 'break;'),
  entry('values', 'number', 'value', 'number', 'A number, such as 5 or -20.', (r, place) => {
    const target = r.slots.get(place?.slot);
    return target && /^(number|value)$/.test(target.spec.type) && startOf(r, place.slot) === '1' ? '1' : '0';
  }),
  value('text', 'text', 'text', 'Words, such as Hello.', '"Hello"'),
  value('level', 'value', 'HIGH or LOW', sayOf('HIGH'), 'HIGH', 'LOW'),
  value('compare', 'condition', '[a] [op] [b]', sayOf('compare'), '0 < 10', '10 < 0'),
  value('logic', 'condition', '[a] and [b]', sayOf('logic'), 'true && true', 'false && false'),
  value('logic', 'condition', '[a] or [b]', sayOf('logic'), 'true || false', 'false || false'),
  value('not', 'condition', 'not [a]', sayOf('logic'), '!true', '!true', '!false'),
  value('math', 'value', '[a] + [b]', sayOf('math'), '1 + 1', '0 + 0', '1 + 0'),
  value('math', 'value', '[a] - [b]', sayOf('math'), '1 - 1', '1 - 1', '1 - 0'),
  value('math', 'value', '[a] * [b]', sayOf('math'), '2 * 2', '0 * 2', '1 * 1'),
  value('math', 'value', '[a] / [b]', sayOf('math'), '10 / 2', '0 / 2', '2 / 2'),
  value('math', 'value', '[a] % [b]', sayOf('math'), '10 % 3', '0 % 3'),
  box('int', 'number', '0'),
  box('long', 'bigNumber', '0'),
  box('float', 'decimal', '0.5'),
  box('bool', 'flag', 'false'),
  box('String', 'words', '"Hello"'),
  box('int', 'LED', '13', 'const'),
  change('set', 'set [name] to [value]', 'Puts a new value in the variable.', name => `${name} = 0;`),
  change('change', 'add [by] to [name]', sayOf('++'), name => `${name} += 1;`),
  change('variable', 'variable', 'The value that is in a variable now.', name => name),
  entry('functions', 'function', 'top', 'my block [name]', sayOf('void'), r => `void ${freeName(r, 'myBlock')}() {\n}`),
  entry('notes', 'note', 'any', 'note: [text]', sayOf('comment'), () => '// note')
];

const START = new Map([
  ['String', '""'],
  ['bool', 'false'],
  ['float', '0.0'],
  ['char', "'A'"]
]);
/** One new block for each function of this sketch. */
export function calls(code) {
  const r = new Reading(code);
  if (!r.ok) return [];
  return [...r.functions.values()]
    .filter(fn => !/^(setup|loop)$/.test(fn.name) && !fn.params.some(p => p.array))
    .map(({ name, type, params }) => {
      const nothing = type === 'void',
        text = `${name}(${params.map(p => START.get(p.type) ?? '0').join(', ')})${nothing ? ';' : ''}`;
      return {
        group: 'functions',
        kind: 'call',
        shape: nothing ? 'statement' : type === 'bool' ? 'condition' : type === 'String' ? 'text' : 'value',
        label: [name, ...params.map(p => `${p.name} [${p.name}]`)].join(' '),
        say: 'This block runs your own function.',
        make: () => text,
        needs: () => [],
        textAt: () => text,
        linesAt: () => []
      };
    });
}
