// The numbers that a count block goes through. The answer: does the loop come to its end?
import { valueIn } from './values.js';

/** The smallest and the largest number of each whole type on an Uno. */
export const RANGE = new Map(
  [
    [-128, 127, ['char', 'int8_t', 'signed char']],
    [0, 255, ['byte', 'uint8_t', 'unsigned char']],
    [-32768, 32767, ['int', 'short', 'int16_t']],
    [0, 65535, ['unsigned int', 'unsigned', 'word', 'uint16_t']],
    [-2147483648, 2147483647, ['long', 'int32_t']],
    [0, 4294967295, ['unsigned long', 'uint32_t']]
  ].flatMap(([first, last, types]) => types.map(type => [type, [first, last]]))
);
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
const WORDS = new Map([
  ['true', 1],
  ['HIGH', 1],
  ['false', 0],
  ['LOW', 0]
]);

/** The result of a calculation that has only numbers. NaN for all other values. */
export function resultOf(text) {
  if (/^-?(0|[1-9]\d*)$/.test(text)) return +text;
  const value = valueIn(text);
  if (!value) return NaN;
  const { tokens } = value,
    whole = !tokens.some(t => t.v.includes('.'));
  if (!tokens.every(t => t.k === 'num' || t.k === 'op' || WORDS.has(t.v))) return NaN;
  const count = node => {
    if (node.t === 'binary') {
      const n = COUNT.get(node.op)?.(count(node.left), count(node.right)) ?? NaN;
      return whole ? Math.trunc(n) : n;
    }
    if (node.t === 'not') return +!count(node.inner);
    if (node.t !== 'plain') return NaN;
    const word = tokens
      .slice(node.from, node.to)
      .map(t => t.v)
      .filter(v => !/^[()]$/.test(v))
      .join('');
    return WORDS.get(word) ?? Number(word.replace(/^(-?[\d.]+)[uUlLfF]+$/, '$1'));
  };
  return count(value.node);
}

/** The numbers of a loop. by: the change in each turn, with its sign. */
function numbersOf({ range, up, from, to, step }) {
  const first = resultOf(from),
    by = (up ? 1 : -1) * resultOf(step);
  return {
    first: range && (first < range[0] || first > range[1]) ? NaN : first,
    last: resultOf(to),
    by: range ? Math.trunc(by) : by
  };
}
/** The last limit that the counter can go past before its type is full. The engine does not always know the first number. */
function limitOf({ range, op }, first, by) {
  const end = range[by > 0 ? 1 : 0],
    size = Math.abs(by),
    past = Number.isNaN(first) ? end - by + Math.sign(by) : first + Math.floor(Math.abs(end - first) / size) * by;
  return op.length > 1 ? past - Math.sign(by) : past;
}
/** The largest limit that lets a loop come to its end, or undefined if the engine cannot know it. */
export function mostOf(turns) {
  const { first, by } = numbersOf(turns);
  return turns.range && by > 0 && /^<=?$/.test(turns.op) ? limitOf(turns, first, by) : undefined;
}
/** True for a loop that never comes to its end. A counter that is too large for its type starts again, so this is also true. */
export function isEndless(turns) {
  const { first, last, by } = numbersOf(turns),
    { op, range, to } = turns;
  if (Number.isNaN(by) || op === '==' || /&&|\|\||\?/.test(to)) return false;
  if (op === '!=')
    return by === 0
      ? first !== last
      : (last - first) / by < 0 || ((last - first) % by !== 0 && !Number.isNaN(last - first));
  if (by === 0) return true;
  const up = op.startsWith('<');
  if (up !== by > 0)
    return Number.isNaN(first - last) || (up ? first < last : first > last) || (op.length > 1 && first === last);
  if (!range || Number.isNaN(last)) return false;
  const limit = limitOf(turns, first, by);
  return up ? last > limit : last < limit;
}
