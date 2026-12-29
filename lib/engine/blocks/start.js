// The value that a place gets when its block leaves. It must not make a loop that never ends.
import { valueIn } from './values.js';

const NOT = new Map([
    ['<', '>='],
    ['>=', '<'],
    ['>', '<='],
    ['<=', '>'],
    ['==', '!='],
    ['!=', '==']
  ]),
  MIRROR = new Map([
    ['<', '>'],
    ['>', '<'],
    ['<=', '>='],
    ['>=', '<=']
  ]),
  OTHER = new Map([
    ['HIGH', 'LOW'],
    ['LOW', 'HIGH'],
    ['true', 'false'],
    ['false', 'true']
  ]);
const COUNT = new Map([
  ['+', (a, b) => a + b],
  ['-', (a, b) => a - b],
  ['*', (a, b) => a * b],
  ['/', (a, b) => (b ? a / b : NaN)],
  ['%', (a, b) => (b ? a % b : NaN)],
  ['<', (a, b) => +(a < b)],
  ['>', (a, b) => +(a > b)],
  ['<=', (a, b) => +(a <= b)],
  ['>=', (a, b) => +(a >= b)],
  ['==', (a, b) => +(a === b)],
  ['!=', (a, b) => +(a !== b)],
  ['&&', (a, b) => +(!!a && !!b)],
  ['||', (a, b) => +(!!a || !!b)]
]);

/** The result of a calculation that has only numbers. NaN for all other values. */
function resultOf(text) {
  const value = valueIn(text);
  if (!value) return NaN;
  const { tokens } = value;
  const count = node => {
    if (node.t === 'binary') return COUNT.get(node.op)?.(count(node.left), count(node.right)) ?? NaN;
    if (node.t === 'not') return +!count(node.inner);
    const words = tokens
      .slice(node.from, node.to)
      .map(t => t.v)
      .filter(v => !/^[()]$/.test(v))
      .join('');
    if (node.t !== 'plain') return NaN;
    return words === 'true' || words === 'HIGH' ? 1 : words === 'false' || words === 'LOW' ? 0 : Number(words);
  };
  const known = tokens.every(t => t.k === 'num' || t.k === 'op' || OTHER.has(t.v));
  return known ? count(value.node) : NaN;
}

/** Goes from a value to the statement around it. Gives that statement, the slot in it, and the blocks between them. */
function pathOf(reading, key) {
  const between = [];
  let at = key;
  for (;;) {
    const owner = reading.slots.get(at)?.owner,
      block = reading.blocks.get(owner)?.block;
    if (!block) return null;
    if (!reading.slots.has(owner)) return { block, slot: at, between };
    between.push(block);
    at = owner;
  }
}
const isWhile = path => path?.block.kind === 'while';

/** The answer that a condition needs, so that the loop around it ends. null: this place does not control a loop. */
export function answerFor(reading, key) {
  const path = pathOf(reading, key);
  if (!isWhile(path) || path.between.some(b => !/^(logic|not)$/.test(b.kind))) return null;
  return path.between.filter(b => b.kind === 'not').length % 2 === 1;
}

/** A value that gives the needed answer in a comparison, for example MAX in  MAX < MAX. */
function inComparison(reading, key) {
  const { owner, slot } = reading.slots.get(key),
    block = reading.blocks.get(owner)?.block,
    answer = block?.kind === 'compare' ? answerFor(reading, owner) : null;
  if (answer === null) return null;
  const { text, block: inner } = block.slots.find(s => /^[ab]$/.test(s.name) && s !== slot),
    sign = block.slots.find(s => s.name === 'op').text;
  if (inner || !/^\w+$/.test(text)) return null;
  const wrong = answer ? NOT.get(sign) : sign,
    op = slot.name === 'b' ? (MIRROR.get(wrong) ?? wrong) : wrong;
  if (/^(<|>|!=)$/.test(op)) return text;
  if (OTHER.has(text)) return op === '==' ? OTHER.get(text) : null;
  const by = op === '>=' ? -1 : 1;
  return /^\d+$/.test(text) ? String(+text + by) : `${text} ${by > 0 ? '+' : '-'} 1`;
}

/** The start value of a place. */
export function startOf(reading, key) {
  const { slot, spec, none } = reading.slots.get(key),
    path = pathOf(reading, key),
    normal = none ?? spec.none ?? '0';
  if (slot.type === 'text') return '""';
  if (path?.block.kind === 'count' && path.slot.endsWith('/step')) return '1';
  if (!isWhile(path)) return normal;
  const answer = answerFor(reading, key);
  if (answer !== null) return String(answer);
  const { from, to } = reading.slots.get(path.slot).slot,
    { code } = reading,
    first = inComparison(reading, key) ?? normal,
    numbers = (code.slice(from, to).match(/\d+/g) ?? []).slice(0, 5).map(Number),
    more = numbers.flatMap(n => [n, -n, n + 1, -n - 1]).map(String),
    ends = text => !(resultOf(`${code.slice(from, slot.from)}(${text})${code.slice(slot.to, to)}`) || 0);
  return [first, '0', '1', ...more].find(ends) ?? first;
}
