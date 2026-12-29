// The value that a place gets when its block leaves. It must not make a loop that never ends.
import { isEndless, resultOf } from './turns.js';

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

/** True if a new text in this place makes a loop endless that comes to its end now. */
export function stopsNever(reading, key, text) {
  const path = pathOf(reading, key);
  if (!/^(count|repeat)$/.test(path?.block.kind)) return false;
  const { slot, turns } = reading.slots.get(path.slot),
    { from, to } = reading.slots.get(key).slot,
    { code } = reading,
    name = slot.name === 'times' ? 'to' : slot.name,
    whole = path.slot === key ? text : `${code.slice(slot.from, from)}${text}${code.slice(to, slot.to)}`;
  return !!turns && isEndless({ ...turns, [name]: whole }) && !isEndless(turns);
}
/** True for a place in the step of a count block. */
export function inStep(reading, key) {
  const path = pathOf(reading, key);
  return path?.block.kind === 'count' && path.slot.endsWith('/step');
}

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
    normal = none ?? spec.none ?? '0',
    loop = isWhile(path) || path?.block.kind === 'count';
  if (slot.type === 'text') return '""';
  if (!loop) return normal;
  const answer = answerFor(reading, key);
  if (answer !== null) return String(answer);
  const { slot: control, turns } = reading.slots.get(path.slot),
    { from, to } = control,
    { code } = reading,
    numbers = (code.slice(from, to).match(/\d+/g) ?? []).slice(0, 5).map(Number),
    more = numbers.flatMap(n => [n, -n, n + 1, -n - 1]).map(String);
  const start = (list, ends) => list.find(text => text && ends(text)) ?? list[0];
  if (!isWhile(path))
    return start(
      inStep(reading, key) ? ['1', '2', ...more] : [normal, '0', '1', turns?.from, turns?.to, ...more],
      text => !stopsNever(reading, key, `(${text})`)
    );
  const first = inComparison(reading, key) ?? normal;
  return start(
    [first, '0', '1', ...more],
    text => !(resultOf(`${code.slice(from, slot.from)}(${text})${code.slice(slot.to, to)}`) || 0)
  );
}
