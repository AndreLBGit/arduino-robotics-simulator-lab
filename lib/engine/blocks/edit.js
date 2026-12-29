// Changes a sketch as text. Each function gives { code, key, from, to, text } or { error }, and all other letters stay the same.
import AS from '../../as.js';
import { freeName, missing } from './catalogue.js';
import { COMPARE, LOGIC, MATH, SPECS, TYPES } from './forms.js';
import { findName, Reading, TOP } from './read.js';
import { hasEnd } from './tokens.js';
import { levelOf, quote, RESERVED, valueIn } from './values.js';

const END = /\r\n|\n|\r/,
  LEAD_END = /^(\r\n|\n|\r)/;

class Refusal extends Error {}
const refuse = message => {
  throw new Refusal(message);
};
const LOCKED = 'Correct the error in the code first.';

function open(code) {
  const reading = new Reading(String(code ?? ''));
  return reading.ok ? reading : refuse(LOCKED);
}
const blockAt = (reading, key) => reading.blocks.get(key) ?? refuse('This block is not in the sketch.');
const slotAt = (reading, key) => reading.slots.get(key) ?? refuse('This place is not in the block.');
const bodyAt = (reading, key) => reading.bodies.get(key) ?? refuse('This place is not in the sketch.');

/** The smallest replacement that makes `code` from `old`. */
function difference(old, code) {
  const most = Math.min(old.length, code.length);
  let from = 0,
    end = 0;
  while (from < most && old[from] === code[from]) from++;
  while (end < most - from && old[old.length - 1 - end] === code[code.length - 1 - end]) end++;
  return { from, to: old.length - end, text: code.slice(from, code.length - end) };
}
const edit =
  change =>
  (code, ...args) => {
    const old = String(code ?? '');
    try {
      const { code: next, key = null } = change(open(old), ...args);
      if (!new Reading(next).ok) refuse('This change breaks the sketch.');
      return { code: next, key, ...difference(old, next) };
    } catch (error) {
      if (error instanceof Refusal) return { error: error.message };
      throw error;
    }
  };

// ---------- Lines and indents ----------
const eolOf = code => END.exec(code)?.[0] ?? '\n';
const lineStart = (code, at) => Math.max(code.lastIndexOf('\n', at - 1), code.lastIndexOf('\r', at - 1)) + 1;
const indentAt = (code, at) => /^[ \t\u00a0]*/.exec(code.slice(lineStart(code, at), at))[0];
const startsLine = (code, at) => !code.slice(lineStart(code, at), at).trim();
const unitOf = code => /\{[ \t]*(?:\/\/[^\r\n]*)?[\r\n]+([ \t]+)[^\s/]/.exec(code)?.[1] ?? '  ';
const indented = (text, from, to) =>
  from === to
    ? text
    : text.replace(/(\r\n|\n|\r)([ \t]*)(?=\S)/g, (all, end, space) =>
        space.startsWith(from) ? end + to + space.slice(from.length) : all
      );
const endsLine = text => /(^|[\r\n])[ \t]*#[^\r\n]*$|\/\/[^\r\n]*$/.test(text) && !/\*\/$/.test(text);

/** A body with an empty line around the text of a sketch, so that the first and the last block are not special. */
function room({ code, blocks }, { body, owner }) {
  const eol = eolOf(code),
    top = body.key === TOP,
    shift = top ? eol.length : 0,
    text = top ? eol + code + eol : code,
    from = top ? 0 : body.from,
    to = top ? text.length : body.to,
    edges = body.blocks.map(b => [b.from + shift, b.to + shift]),
    gap = i => text.slice(i ? edges[i - 1][1] : from, i < edges.length ? edges[i][0] : to),
    outer = top ? '' : indentAt(code, blocks.get(owner).block.from);
  const near = i => {
    for (const n of [i - 1, i, i + 1, i - 2]) {
      const b = body.blocks[n];
      if (b && startsLine(code, b.from) && code[b.from] !== '#') return indentAt(code, b.from);
    }
    return top ? '' : outer + unitOf(code);
  };
  const close = next => {
    if (!top) return next;
    const start = next.replace(LEAD_END, '');
    return start.endsWith(eol) ? start.slice(0, -eol.length) : start;
  };
  return { eol, text, from, to, edges, gap, outer, near, close };
}

/** Takes one block out of a body. `item` has all that is necessary to put it back. */
function cut(reading, key) {
  const { block, body, index } = blockAt(reading, key),
    { code } = reading,
    place = bodyAt(reading, body.key),
    r = room(reading, place),
    start = indentAt(code, block.from),
    item = { text: code.slice(block.from, block.to), indent: start, lead: '' };
  if (!body.braces) return { item, code: `${code.slice(0, body.from)}{}${code.slice(body.to)}` };
  const before = r.gap(index),
    after = r.gap(index + 1),
    [from, to] = [r.edges[index][0] - before.length, r.edges[index][1] + after.length],
    split = before.search(/[\r\n]/),
    head = split < 0 ? before : before.slice(0, split),
    open = hasEnd(before),
    inline = !hasEnd(r.gap(0)) || !hasEnd(r.gap(body.blocks.length)),
    ends = endsLine(item.text),
    previous = index ? body.blocks[index - 1] : null;
  if (open) item.lead = before.slice(split, before.length - /[^\r\n]*$/.exec(before)[0].length);
  let keep;
  if (body.blocks.length === 1) {
    if (open) keep = hasEnd(after) ? head || after : head + after;
    else keep = ends && hasEnd(after) ? before + after.replace(LEAD_END, '') : hasEnd(after) ? after : before + after;
  } else if (open && !hasEnd(after))
    keep = inline && !(previous && endsLine(code.slice(previous.from, previous.to))) ? head + after : before;
  else if (
    ends &&
    inline &&
    (!open || /^(#|\/\/)/.test(item.text)) &&
    !(previous && endsLine(code.slice(previous.from, previous.to)))
  )
    keep = after.replace(LEAD_END, '');
  else keep = open ? head + after : after;
  return { item, code: r.close(r.text.slice(0, from) + keep + r.text.slice(to)) };
}

/** Puts an item in a body, in front of the block with this index. */
function paste(reading, bodyKey, index, item) {
  const place = bodyAt(reading, bodyKey),
    { body } = place,
    r = room(reading, place),
    { eol } = r;
  if (!body.braces) return wrap(reading, place, index, item, r);
  const indent = r.near(index),
    text = indented(item.text, item.indent, indent),
    after = r.gap(index),
    lead = item.lead || eol,
    far = lead.split(END).length > 2 || /^(#|\/\/)/.test(text),
    close = endsLine(text) ? eol : '',
    at = r.edges[index - 1]?.[1] ?? r.from,
    put = (offset, added, drop = 0) => r.close(r.text.slice(0, at + offset) + added + r.text.slice(at + offset + drop));
  if (hasEnd(after)) return put(body.blocks.length ? after.search(/[\r\n]/) : 0, lead + indent + text);
  if (body.blocks.length) return put(0, (far ? lead + indent : ' ') + text + close);
  if (after.length > 1) return put(1, (far ? lead + indent : '') + text + close);
  return put(after.length, lead + indent + text + eol + r.outer);
}
/** Gives braces to a body of one statement, because it gets a second one. */
function wrap({ code }, { body, before }, index, item, { eol, outer }) {
  const indent = outer + unitOf(code),
    [only] = body.blocks,
    lines = [indented(code.slice(only.from, only.to), indentAt(code, only.from), indent)];
  lines.splice(index, 0, indented(item.text, item.indent, indent));
  const start = before.k === 'note' && before.v.startsWith('//') ? eol + outer : ' ',
    inner = lines.map(line => eol + indent + line).join('');
  return `${code.slice(0, before.to)}${start}{${inner}${eol}${outer}}${code.slice(body.to)}`;
}

// ---------- Which block can go where ----------
const LOOPS = /^(while|count|repeat)$/;
const leaves = block =>
  /^(break|continue)$/.test(block.kind) ||
  (!LOOPS.test(block.kind) && block.bodies.some(body => body.blocks.some(leaves)));

function check(place, blocks) {
  const top = place.body.key === TOP;
  for (const block of blocks) {
    if (block.fixed) refuse('A sketch has one setup and one loop.');
    if (top && block.shape === 'statement') refuse('This block goes into setup, loop or your own block.');
    if (!top && block.shape === 'top') refuse('This block goes to the top of the sketch.');
    if (leaves(block) && !place.loop) refuse('This block goes into a repeat block.');
  }
}
/** True for a statement such as delay(5); that cannot be at the top. */
function isStep(text) {
  const [block] = new Reading(`void block() {\n${text}\n}`).tops[0]?.bodies[0]?.blocks ?? [];
  return block?.shape === 'statement' && block.kind !== 'code';
}
/** Reads the text of new blocks for a body. */
function newBlocks(text, top) {
  const reading = new Reading(top ? text : `void block() {\n${text}\n}`);
  if (!reading.ok) refuse(reading.error.message);
  if (!top && (reading.tops.length !== 1 || reading.tops[0].kind !== 'function'))
    refuse('This is not one complete block.');
  if (top && reading.tops.some(b => b.kind === 'code' && isStep(reading.code.slice(b.from, b.to))))
    refuse('This block goes into setup, loop or your own block.');
  const blocks = top ? reading.tops : reading.tops[0].bodies[0].blocks;
  return blocks.length ? blocks : refuse('This block is empty.');
}

// ---------- Values ----------
const BUILTIN = /^(sizeof|true|false|B[01]{1,8}|this|NULL|nullptr)$/;
function knows(reading, scope, word) {
  const { fns, consts, libs } = AS.cpp.builtins;
  return (
    BUILTIN.test(word) ||
    word in fns ||
    word in consts ||
    TYPES.includes(word) ||
    !!findName(scope, word) ||
    reading.functions.has(word) ||
    reading.loose.has(word) ||
    Object.values(libs).some(l => l.global === word)
  );
}
/** Checks a value for a slot. Gives its text, with ( ) if the slot needs them. */
function fit(reading, target, text) {
  const { slot, spec, scope, level = 0 } = target,
    clean = String(text ?? '').trim(),
    value = valueIn(clean);
  if (!clean) refuse('Write a value.');
  if (!value || value.node.level < 2) refuse('This is not one value.');
  const { tokens, node } = value;
  tokens.forEach((t, i) => {
    if (t.k === 'num' && t.v.length > 9 && +t.v.replace(/[uUlL]+$/, '') > 4294967295)
      refuse('This number is too large.');
    if (t.k !== 'id' || /^(\.|->|::)$/.test(tokens[i - 1]?.v)) return;
    if (!knows(reading, scope, t.v)) refuse(`The sketch does not know the name ${t.v}.`);
  });
  if (tokens.some(t => t.k === 'str') && !spec.takes.includes('text') && slot.type !== 'text' && node.t === 'plain')
    refuse('This place needs a number, not text.');
  const plain = node.t === 'plain' && node.word === 'num' && !node.wrapped;
  if (plain && spec === SPECS.words) refuse('This place needs text, not a number.');
  if (plain && slot.type === 'pin' && !slot.options.includes(clean)) refuse(`Pin ${clean} does not work here.`);
  const number = plain ? clean.replace(/^(-?\s*)0+(?=\d+$)/, '$1') : clean;
  if (node.level >= level) return number;
  return `(${number})`;
}
/** Puts a value in a slot. */
function fill(reading, target, text) {
  const { code } = reading,
    { slot, lead = '' } = target,
    value = fit(reading, target, text),
    sign = c => !!c && /[-+*/&|<>=!%^]/.test(c),
    tight = !lead && ((sign(value[0]) && sign(code[slot.from - 1])) || (sign(value.at(-1)) && sign(code[slot.to]))),
    word = !lead && /\w$/.test(code.slice(0, slot.from)) && /^\w/.test(value) ? ' ' : '';
  return code.slice(0, slot.from) + lead + word + (tight ? `(${value})` : value) + code.slice(slot.to);
}

/** Changes the sign of a calculation. The other values keep their order, so some of them get ( ). */
function setSign(reading, target, sign) {
  const { slot, owner } = target,
    { code } = reading,
    { block } = blockAt(reading, owner),
    a = reading.slots.get(`${owner}/a`),
    b = reading.slots.get(`${owner}/b`);
  if (!a || !b) return code.slice(0, slot.from) + sign + code.slice(slot.to);
  const level = levelOf(sign),
    raw = s => code.slice(s.from, s.to),
    keep = (s, least) => (valueIn(raw(s)).node.level < least ? `(${raw(s)})` : raw(s)),
    inner =
      keep(a.slot, level) +
      code.slice(a.slot.to, slot.from) +
      sign +
      code.slice(slot.to, b.slot.from) +
      keep(b.slot, level + 1),
    whole = code.slice(block.from, a.slot.from) + inner + code.slice(b.slot.to, block.to),
    outside = reading.slots.get(owner)?.level ?? 0,
    open = valueIn(whole).node.level < outside;
  return code.slice(0, block.from) + (open ? `(${whole})` : whole) + code.slice(block.to);
}

// ---------- Names ----------
function rename(reading, target, name) {
  const { slot, owner } = target,
    { tokens, code } = reading;
  if (!/^[A-Za-z_]\w*$/.test(name)) refuse('A name has letters, digits and _. It does not start with a digit.');
  if (name === slot.text) return code;
  if (
    RESERVED.has(name) ||
    TYPES.includes(name) ||
    name in AS.cpp.builtins.fns ||
    name in AS.cpp.builtins.consts ||
    /^(setup|loop|Serial|Wire)$/.test(name) ||
    name in AS.cpp.builtins.libs
  )
    refuse(`${name} is a word of the Arduino language. Use a different name.`);
  if (freeName(reading, name) !== name) refuse(`The sketch already uses the name ${name}.`);
  const { block, body } = blockAt(reading, owner),
    loop = block.kind === 'count',
    from = loop ? block.from : body.key === TOP ? 0 : slot.from,
    to = loop ? block.to : body.to,
    word = new RegExp(`\\b${slot.text}\\b`);
  let next = '',
    at = 0;
  for (const [i, t] of tokens.entries()) {
    if (t.from < from || t.from >= to) continue;
    if (t.k === 'dir' && word.test(t.v)) refuse('A # line uses this name. Change it in the code.');
    if (t.k !== 'id' || t.v !== slot.text) continue;
    if (/^(\.|->|::)$/.test(tokens[i - 1]?.v))
      refuse('A different part of the sketch uses this name. Change it in the code.');
    next += code.slice(at, t.from) + name;
    at = t.to;
  }
  return next + code.slice(at);
}

/** The type of a variable. A text variable and a number variable cannot keep the same start value. */
function setType(reading, { slot, owner }, type) {
  const { code } = reading,
    value = reading.slots.get(`${owner}/value`)?.slot,
    changes = (slot.text === 'String') !== (type === 'String');
  const put = (from, to, text, rest) => code.slice(0, from) + text + rest + code.slice(to);
  if (!value || !changes) return put(slot.from, slot.to, type, '');
  return put(slot.from, value.to, type, code.slice(slot.to, value.from) + (type === 'String' ? '""' : '0'));
}

function setNote({ code }, { slot, closed, glued }, text) {
  const line = String(text ?? '')
      .replace(/\s*(\r\n|\n|\r)\s*/g, ' ')
      .trim(),
    words = closed ? line.replace(/\*\/+/g, '') : line.replace(/\\+$/, '').trim();
  const space = glued && words && !slot.text ? ' ' : '';
  return code.slice(0, slot.from) + space + words + code.slice(slot.to);
}

function setSlot(reading, target, text) {
  const { slot, spec } = target,
    value = String(text ?? '');
  if (spec === SPECS.note) return setNote(reading, target, value);
  if (spec === SPECS.fixed) refuse('Change this in the code.');
  if (spec === SPECS.newName) return rename(reading, target, value.trim());
  if (slot.type === 'text') return reading.code.slice(0, slot.from) + quote(value) + reading.code.slice(slot.to);
  if (spec.takes.length) return fill(reading, target, value);
  const choice = value.trim();
  if (!slot.options.includes(choice)) refuse('Select a value from the list.');
  if ([MATH, COMPARE, LOGIC].includes(spec.list)) return setSign(reading, target, choice);
  if (spec === SPECS.type) return setType(reading, target, choice);
  return reading.code.slice(0, slot.from) + choice + reading.code.slice(slot.to);
}

// ---------- Lines at the top ----------
function topPlace(reading, text) {
  const { tops } = reading,
    last = test => tops.findLastIndex(test) + 1;
  if (text.startsWith('#')) return last(b => b.kind === 'include');
  if (text.endsWith('}')) return tops.length;
  const first = tops.findIndex(
    b => b.bodies.length || (b.kind === 'code' && /\)\s*\{[^]*\}$/.test(reading.code.slice(b.from, b.to)))
  );
  let at = first < 0 ? tops.length : first;
  while (at && tops[at - 1].kind === 'note') at--;
  return at;
}
function addTop(code, key, text) {
  const reading = open(code),
    index = Math.min(topPlace(reading, text), +key.split('/')[1]),
    next = reading.tops[index],
    eol = eolOf(code),
    space = next?.bodies.length && !index ? eol : '';
  return {
    code: paste(reading, TOP, index, { text: text + space, indent: '', lead: '' }),
    key: moved(key, TOP, index, 1)
  };
}
/** The key of a block after a change of the number of blocks in a body in front of it. */
function moved(key, bodyKey, index, by) {
  if (!key.startsWith(bodyKey + '/')) return key;
  const [n, ...rest] = key.slice(bodyKey.length + 1).split('/');
  return +n >= index ? [bodyKey, +n + by, ...rest].join('/') : key;
}

// ---------- The five edits ----------
const isValue = (reading, key) => reading.slots.has(key);
const baseIndent = text => {
  const last = text.split(END).at(-1);
  return text.search(END) >= 0 && /^\s*[})]/.test(last) ? /^\s*/.exec(last)[0] : '';
};
function indexIn(body, index) {
  const last = body.blocks.length;
  return Number.isInteger(index) && index >= 0 && index <= last ? index : refuse('This place is not in the sketch.');
}

function insertAt(reading, place, text, lines = []) {
  const { code } = reading,
    needs = missing(reading, lines),
    raw = String(text ?? '').trim(),
    plain = code.includes('\r\n') ? raw.replace(/\r\n|\n|\r/g, '\r\n') : raw;
  let next, key;
  if (place?.slot) {
    const target = slotAt(reading, place.slot);
    if (!target.spec.takes.length) refuse('This place does not take a block.');
    ({ code: next, key } = { code, key: place.slot });
    for (const line of needs) ({ code: next, key } = addTop(next, key, line));
    return { code: fillAgain(next, key, plain), key };
  }
  const target = bodyAt(reading, place?.body);
  check(target, newBlocks(plain, target.body.key === TOP));
  const index = indexIn(target.body, place.index);
  key = `${target.body.key}/${index}`;
  next = paste(reading, target.body.key, index, { text: plain, indent: baseIndent(plain), lead: '' });
  for (const line of needs) ({ code: next, key } = addTop(next, key, line));
  return { code: next, key };
}
const leave = (reading, key) => {
  const target = reading.slots.get(key),
    none = target.spec.none ?? '0';
  return fill(reading, target, target.slot.type === 'text' ? '""' : none);
};
function removeAt(reading, key) {
  if (isValue(reading, key)) {
    if (!slotAt(reading, key).spec.takes.length) refuse('This part of the block must stay.');
    return { code: leave(reading, key) };
  }
  if (blockAt(reading, key).block.fixed) refuse('This block must stay.');
  return { code: cut(reading, key).code };
}
function moveTo(reading, key, place) {
  const { code } = reading;
  if (isValue(reading, key)) {
    const target = slotAt(reading, place?.slot),
      { slot } = slotAt(reading, key);
    if (place.slot === key) return { code, key };
    if (place.slot.startsWith(key + '/')) refuse('A block cannot go into itself.');
    if (!target.spec.takes.length) refuse('This place does not take a block.');
    const value = slot.type === 'text' ? quote(slot.text) : slot.text;
    return { code: fillAgain(leave(reading, key), place.slot, value), key: place.slot };
  }
  const { block, body, index } = blockAt(reading, key),
    target = bodyAt(reading, place?.body);
  if (block.fixed) refuse('This block must stay.');
  if (target.body.key.startsWith(key + '/')) refuse('A block cannot go into itself.');
  check(target, [block]);
  let to = indexIn(target.body, place.index);
  if (target.body === body) {
    if (to === index || to === index + 1) return { code, key };
    if (to > index) to--;
  }
  const { item, code: rest } = cut(reading, key),
    bodyKey = moved(target.body.key, body.key, index + 1, -1);
  return { code: paste(open(rest), bodyKey, to, item), key: `${bodyKey}/${to}` };
}
const fillAgain = (code, key, value) => {
  const reading = open(code);
  return fill(reading, slotAt(reading, key), value);
};
function copyOf(reading, key) {
  if (isValue(reading, key)) refuse('Move this value to a different place.');
  const { block, body, index } = blockAt(reading, key);
  if (block.fixed) refuse('A sketch has one setup and one loop.');
  const { item } = cut(reading, key),
    name = reading.slots.get(`${key}/name`),
    next = `${body.key}/${index + 1}`,
    code = paste(reading, body.key, index + 1, item);
  if (name?.spec !== SPECS.newName || block.kind === 'count') return { code, key: next };
  const twin = open(code),
    { from, to } = slotAt(twin, `${next}/name`).slot;
  return { code: code.slice(0, from) + freeName(twin, name.slot.text) + code.slice(to), key: next };
}
function setAt(reading, key, name, text) {
  return { code: setSlot(reading, slotAt(reading, `${key}/${name}`), text), key };
}

export const insert = edit(insertAt),
  remove = edit(removeAt),
  move = edit(moveTo),
  copy = edit(copyOf),
  set = edit(setAt);

/** All places of a sketch that take a block with this shape and kind. `from` is the key of a block that moves. */
export function places(code, { shape, kind }, from) {
  const reading = new Reading(String(code ?? ''));
  if (!reading.ok) return [];
  const inside = key => from && (key === from || key.startsWith(from + '/'));
  if (/^(value|condition|text)$/.test(shape))
    return [...reading.slots]
      .filter(([key, { spec }]) => spec.takes.includes(shape) && !inside(key))
      .map(([slot]) => ({ slot }));
  const block = (from && reading.blocks.get(from)?.block) || { shape, kind, bodies: [] };
  return [...reading.bodies].flatMap(([key, place]) => {
    if (inside(key)) return [];
    try {
      check(place, [block]);
    } catch (error) {
      if (error instanceof Refusal) return [];
      throw error;
    }
    return Array.from({ length: place.body.blocks.length + 1 }, (_, index) => ({ body: key, index }));
  });
}
