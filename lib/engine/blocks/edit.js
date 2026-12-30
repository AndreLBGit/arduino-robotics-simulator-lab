// Changes a sketch as text. Each function gives { code, key, from, to, text } or { error }, and all other letters stay the same.
import AS from '../../as.js';
import { freeName, missing } from './catalogue.js';
import { COMPARE, LOGIC, MATH, SPECS, TYPES } from './forms.js';
import { findName, Reading, TOP } from './read.js';
import { startOf, stopsNever } from './start.js';
import { hasEnd, isStop, scan } from './tokens.js';
import { mostOf } from './turns.js';
import { levelOf, quote, RESERVED, valueIn } from './values.js';

const END = /\r\n|\n|\r/,
  LEAD_END = /^(\r\n|\n|\r)/;

class Refusal extends Error {}
const refuse = message => {
  throw new Refusal(message);
};
const LOCKED = 'Correct the error in the code first.',
  BREAKS = 'This change breaks the sketch.',
  ENDLESS = 'This loop does not come to its end. Use a different value.';

function open(code, message = BREAKS) {
  const reading = new Reading(code);
  return reading.ok ? reading : refuse(message);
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
/** A repeat block becomes a count block when its counter shows. Then its slot has a different name. */
function sameSlot({ blocks, slots }, key) {
  if (blocks.has(key) || slots.has(key)) return key;
  const names = ['times', 'to'];
  return (
    [names, names.toReversed()]
      .map(([a, b]) => key.replace(new RegExp(`/${a}(?=/|$)`), `/${b}`))
      .find(other => slots.has(other)) ?? key
  );
}

// ---------- The proof ----------
const piece = ({ k, v }) => (/^(note|dir)$/.test(k) ? `${k} ${v.replace(/\s+/g, ' ')}` : v);
/** The words, signs and comments of a text. The spaces between them have no effect. */
function pieces(text) {
  if (/^[(){}]$/.test(text)) return [text];
  try {
    return scan(text).map(piece);
  } catch (error) {
    if (isStop(error)) refuse(BREAKS);
    throw error;
  }
}
/**
 * Compares the full sketch with the old one, piece by piece. Only the patches can make a difference.
 * A patch is { from, to, text } in the old code. The patches include each added { }, ( ) and line at the top.
 */
export function prove({ tokens, code }, next, patches) {
  const want = [];
  let i = 0;
  const keep = to => {
    while (i < tokens.length && tokens[i].from < to) want.push(piece(tokens[i++]));
  };
  for (const { from, to, text } of patches) {
    keep(from);
    for (const added of pieces(text)) want.push(added);
    while (i < tokens.length && tokens[i].from < to) i++;
  }
  keep(Infinity);
  const is = pieces(next);
  if (want.length !== is.length || want.some((piece, n) => piece !== is[n])) refuse(BREAKS);
  return next;
}
/** The new or moved block must be at its place, with all of its words. */
function atPlace(reading, key, text) {
  const { block } = blockAt(reading, key),
    is = pieces(reading.code.slice(block.from, block.to)),
    want = pieces(text);
  if (is.some((p, i) => p !== want[i])) refuse(BREAKS);
}
/** Makes the patches in the text, and nothing else. */
function patch(reading, patches) {
  const { code } = reading;
  let next = '',
    at = 0;
  for (const { from, to, text } of patches) {
    next += code.slice(at, from) + text;
    at = to;
  }
  return prove(reading, next + code.slice(at), patches);
}
const inOrder = patches => patches.toSorted((a, b) => a.from - b.from);

const edit =
  change =>
  (code, ...args) => {
    const old = String(code ?? '');
    try {
      const { code: next, key = null, made } = change(open(old, LOCKED), ...args);
      const reading = new Reading(next);
      if (!reading.ok) refuse(BREAKS);
      if (made) atPlace(reading, key, made);
      return { code: next, key: key && sameSlot(reading, key), ...difference(old, next) };
    } catch (error) {
      if (isStop(error)) return { error: BREAKS };
      if (error instanceof Refusal) return { error: error.message };
      throw error;
    }
  };

// ---------- Lines and indents ----------
const eolOf = code => END.exec(code)?.[0] ?? '\n';
const lineStart = (code, at) => Math.max(code.lastIndexOf('\n', at - 1), code.lastIndexOf('\r', at - 1)) + 1;
const indentAt = (code, at) => /^[ \t\u00a0]*/.exec(code.slice(lineStart(code, at), at))[0];
const startsLine = (code, at) => !code.slice(lineStart(code, at), at).trim();
const unitOf = code =>
  /^([ \t]*)\S[^\r\n]*\{[ \t]*(?:\/\/[^\r\n]{0,200})?[\r\n]+\1([ \t]+)[^\s/]/m.exec(code)?.[2] ?? '  ';
const indented = (text, from, to) =>
  from === to
    ? text
    : text.replace(/(\r\n|\n|\r)([ \t]*)(?=\S)/g, (all, end, space) =>
        space.startsWith(from) ? end + to + space.slice(from.length) : all
      );
/** True if the line must end after this text: a // comment or a # line. */
const endsLine = text => {
  const last = scan(text).at(-1);
  return last?.k === 'dir' || (last?.k === 'note' && last.v.startsWith('//'));
};

/** A body with an empty line around the text of a sketch, so that the first and the last block are not special. */
function room({ code, blocks }, { body, owner }, unit = unitOf(code)) {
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
    return top ? '' : outer + unit;
  };
  const close = next => {
    if (!top) return next;
    const start = next.replace(LEAD_END, '');
    return start.endsWith(eol) ? start.slice(0, -eol.length) : start;
  };
  return { eol, text, from, to, edges, gap, outer, unit, near, close };
}

/** Takes one block out of a body. `item` has all that is necessary to put it back. */
function cut(reading, key) {
  const { block, body, index } = blockAt(reading, key),
    { code } = reading,
    place = bodyAt(reading, body.key),
    r = room(reading, place),
    start = indentAt(code, block.from),
    item = { text: code.slice(block.from, block.to), indent: start, lead: '', unit: unitOf(code) };
  const proved = (next, text = '') => ({
    item,
    code: prove(reading, next, [{ from: block.from, to: block.to, text }])
  });
  if (!body.braces) return proved(`${code.slice(0, body.from)}{}${code.slice(body.to)}`, '{}');
  const before = r.gap(index),
    after = r.gap(index + 1),
    [from, to] = [r.edges[index][0] - before.length, r.edges[index][1] + after.length],
    split = before.search(/[\r\n]/),
    head = split < 0 ? before : before.slice(0, split),
    open = hasEnd(before),
    inline = !hasEnd(r.gap(0)) || !hasEnd(r.gap(body.blocks.length)),
    ends = endsLine(item.text),
    previous = body.blocks[index - 1],
    follows = sign => !!body.blocks[index + 1] && code.startsWith(sign, body.blocks[index + 1].from),
    alone = follows('#') || follows('//'),
    stuck = previous ? endsLine(code.slice(previous.from, previous.to)) : place.lineNote;
  if (open) item.lead = before.slice(split, before.length - /[^\r\n]*$/.exec(before)[0].length);
  let keep;
  if (body.blocks.length === 1) {
    if (open) keep = hasEnd(after) ? head || after : stuck ? before : head + after;
    else keep = ends && hasEnd(after) ? before + after.replace(LEAD_END, '') : hasEnd(after) ? after : before + after;
  } else if (follows('//') && !hasEnd(after)) keep = open ? before : r.eol + r.near(index);
  else if (open && !hasEnd(after)) keep = inline && !stuck ? head + after : before;
  else if (ends && inline && (!open || /^(#|\/\/)/.test(item.text)) && !stuck && !alone)
    keep = after.replace(LEAD_END, '');
  else keep = open ? head + after : after;
  return proved(r.close(r.text.slice(0, from) + keep + r.text.slice(to)));
}

/** Puts an item in a body, in front of the block with this index. */
function paste(reading, bodyKey, index, item) {
  const place = bodyAt(reading, bodyKey),
    { body } = place,
    r = room(reading, place, item.unit),
    { eol } = r;
  if (!body.braces) return wrap(reading, place, index, item, r);
  const indent = r.near(index),
    text = indented(item.text, item.indent, indent),
    after = r.gap(index),
    lead = item.lead || eol,
    far = lead.split(END).length > 2 || /^(#|\/\/)/.test(text),
    close = endsLine(text) || (body.blocks[index] && reading.code.startsWith('//', body.blocks[index].from)) ? eol : '',
    at = r.edges[index - 1]?.[1] ?? r.from,
    spot = body.blocks[index]?.from ?? body.to,
    put = (offset, added, drop = 0) => {
      const rest = r.text.slice(at + offset + drop);
      return prove(reading, r.close(r.text.slice(0, at + offset) + added + rest), [
        { from: spot, to: spot, text: item.text }
      ]);
    };
  if (hasEnd(after)) return put(body.blocks.length ? after.search(/[\r\n]/) : 0, lead + indent + text);
  if (body.blocks.length) {
    const lines = close && hasEnd(r.gap(0)) && index < body.blocks.length;
    return put(0, (far ? lead + indent : ' ') + text + close + (lines ? indent : ''), lines ? after.length : 0);
  }
  if (after.length > 1) return put(1, (far ? lead + indent : '') + text + close);
  return put(after.length, lead + indent + text + eol + r.outer);
}
/** Gives braces to a body of one statement, because it gets a second one. */
function wrap(reading, { body, before }, index, item, { eol, outer, unit }) {
  const { code } = reading,
    indent = outer + unit,
    [only] = body.blocks,
    lines = [indented(code.slice(only.from, only.to), indentAt(code, only.from), indent)];
  lines.splice(index, 0, indented(item.text, item.indent, indent));
  const start = before.k === 'note' && before.v.startsWith('//') ? eol + outer : ' ',
    inner = lines.map(line => eol + indent + line).join('');
  const next = `${code.slice(0, before.to)}${start}{${inner}${eol}${outer}}${code.slice(body.to)}`,
    at = index ? body.to : body.from,
    added = { from: at, to: at, text: item.text },
    ends = [body.from, body.to].map((to, i) => ({ from: to, to, text: '{}'[i] }));
  return prove(reading, next, [ends[0], added, ends[1]]);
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
const isTime = text => {
  const n = Number(text.replace(/[uUlL]+$/, ''));
  return Number.isInteger(n) && n >= 0 && n <= 4294967295;
};
/** Checks a value for a slot. Gives its text, with ( ) if the slot needs them. */
function fit(reading, target, text, extra) {
  const { slot, spec, scope, level = 0, turns, whole } = target,
    most = turns && mostOf(turns),
    clean = String(text ?? '').trim();
  if (reading.value?.text !== clean) reading.value = { text: clean, ...valueIn(clean) };
  if (!clean) refuse('Write a value.');
  const { tokens, node } = reading.value;
  if (!node || node.level < 2) refuse('This is not one value.');
  tokens.forEach((t, i) => {
    if (t.k === 'num' && t.v.length > 9 && +t.v.replace(/[uUlL]+$/, '') > 4294967295)
      refuse('This number is too large.');
    if (t.k !== 'id' || /^(\.|->|::)$/.test(tokens[i - 1]?.v)) return;
    if (!extra?.has(t.v) && !knows(reading, scope, t.v)) refuse(`The sketch does not know the name ${t.v}.`);
  });
  if (tokens.some(t => t.k === 'str') && !spec.takes.includes('text') && slot.type !== 'text' && node.t === 'plain')
    refuse('This place needs a number, not text.');
  const plain = node.t === 'plain' && node.word === 'num' && !node.wrapped;
  if (plain && spec === SPECS.words) refuse('This place needs text, not a number.');
  if (plain && slot.type === 'pin' && !slot.options.includes(clean)) refuse(`Pin ${clean} does not work here.`);
  const number = plain ? clean.replace(/^(-?\s*)0+(?=\d+$)/, '$1') : clean;
  if (plain && whole && !(/^\d+$/.test(number) && +number <= most)) refuse(`Write a whole number from 0 to ${most}.`);
  if (plain && spec === SPECS.duration && !isTime(clean)) refuse('Write a whole number for the time, 0 or more.');
  if (stopsNever(reading, slot.key, `(${number})`))
    refuse(/^(to|times)$/.test(slot.name) && most >= 0 ? `This loop can count only to ${most}.` : ENDLESS);
  if (node.level >= level) return number;
  return `(${number})`;
}
const isSign = c => !!c && /[-+*/&|<>=!%^]/.test(c);
/** The patch that puts a value in a slot. */
function filled(reading, target, text) {
  const { code } = reading,
    { slot, lead = '' } = target,
    { from, to } = slot,
    value = fit(reading, target, text),
    tight = !lead && ((isSign(value[0]) && isSign(code[from - 1])) || (isSign(value.at(-1)) && isSign(code[to]))),
    word = !lead && /\w$/.test(code.slice(0, from)) && /^\w/.test(value) ? ' ' : '';
  return { from, to, text: lead + word + (tight ? `(${value})` : value) };
}
const fill = (reading, target, text) => patch(reading, [filled(reading, target, text)]);

/** Changes the sign of a calculation. The other values keep their order, so some of them get ( ). */
function setSign(reading, { slot, owner }, sign) {
  const { code, slots } = reading,
    change = { from: slot.from, to: slot.to, text: sign },
    a = slots.get(`${owner}/a`)?.slot,
    b = slots.get(`${owner}/b`)?.slot;
  if (!a || !b) return patch(reading, [change]);
  const { block } = blockAt(reading, owner),
    level = levelOf(sign),
    levelIn = s => valueIn(code.slice(s.from, s.to))?.node.level ?? 0,
    inBrackets = ({ from, to }, yes, inner) =>
      yes ? [{ from, to: from, text: '(' }, ...inner, { from: to, to, text: ')' }] : inner,
    closeA = levelIn(a) < level || (a.to === slot.from && isSign(code[a.to - 1])),
    closeB = levelIn(b) <= level || (b.from === slot.to && isSign(code[b.from])),
    open = block.from === a.from && level < (slots.get(owner)?.level ?? 0);
  return patch(reading, inBrackets(block, open, [...inBrackets(a, closeA, []), change, ...inBrackets(b, closeB, [])]));
}

// ---------- Names ----------
/** Words of C++ and of the chip that the compiler of this app does not have. A real board refuses them as a name. */
const BOARD_WORD = new RegExp(
  `^(${[
    'mutable explicit noexcept alignas alignof typeid decltype static_assert thread_local export PROGMEM int64_t uint64_t wchar_t char16_t char32_t',
    'bitand bitor compl and_eq or_eq xor_eq not_eq static_cast const_cast dynamic_cast reinterpret_cast main bit sei cli',
    '\\w*__\\w* _[A-Z]\\w* (PORT|PIN|DDR)[BCD][0-7]? (P|DD)[BCD][0-7] B[01]{1,8}',
    '(TCCR|OCR|TIMSK|TIFR|TCNT|ICR)\\d[AB]?[HL]? (SREG|SPDR|SPCR|SPSR|ADCSR[AB]|ADMUX|ADC[HL]?|UDR0|UBRR0[HL]?|UCSR0[ABC])',
    '(EICRA|EIMSK|EIFR|PCICR|PCIFR|PCMSK[012]|WDTCSR|MCUCR|MCUSR|SMCR|PRR|TW(BR|CR|SR|DR|AR)|ACSR|DIDR[01]|SP[HL]?|EE(CR|DR|AR))'
  ]
    .join(' ')
    .replaceAll(' ', '|')})$`
);
function rename(reading, target, name) {
  const { slot, owner } = target,
    { tokens, code } = reading;
  if (!/^[A-Za-z_]\w*$/.test(name)) refuse('A name has letters, digits and _. It does not start with a digit.');
  if (name === slot.text) return code;
  if (
    RESERVED.has(name) ||
    BOARD_WORD.test(name) ||
    AS.cpp.builtins.keywords.includes(name) ||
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
  if (tokens.some(t => t.k === 'dir' && word.test(t.v))) refuse('A # line uses this name. Change it in the code.');
  const patches = [];
  for (const [i, t] of tokens.entries()) {
    if (t.from < from || t.from >= to) continue;
    if (t.k !== 'id' || t.v !== slot.text) continue;
    if (/^(\.|->|::)$/.test(tokens[i - 1]?.v))
      refuse('A different part of the sketch uses this name. Change it in the code.');
    patches.push({ from: t.from, to: t.to, text: name });
  }
  return patch(reading, patches);
}

/** The type of a variable. A text variable and a number variable cannot keep the same start value. */
function setType(reading, { slot, owner }, type) {
  const value = reading.slots.get(`${owner}/value`)?.slot,
    changes = (slot.text === 'String') !== (type === 'String'),
    patches = [{ from: slot.from, to: slot.to, text: type }];
  if (value && changes) patches.push({ from: value.from, to: value.to, text: type === 'String' ? '""' : '0' });
  return patch(reading, patches);
}

/** A \ at the end of a // comment adds the next line to the comment, so it goes away. */
function withoutEnd(words) {
  let to = words.length;
  while (/[\s\\]/.test(words[to - 1])) to--;
  return words.slice(0, to);
}
function setNote(reading, { slot, closed, glued, start, end }, text) {
  if (text === slot.text) return reading.code;
  const lines = text.trim().split(END),
    words = closed
      ? lines.join(eolOf(reading.code)).replace(/\*\/+/g, '')
      : withoutEnd(lines.map(line => line.trim()).join(' ')),
    space = glued && words && !slot.text ? ' ' : '',
    { code } = reading,
    next = code.slice(0, slot.from) + space + words + code.slice(slot.to);
  return prove(reading, next, [{ from: start, to: end, text: next.slice(start, end + next.length - code.length) }]);
}

function setSlot(reading, target, text) {
  const { slot, spec } = target,
    value = String(text ?? '');
  if (spec === SPECS.note) return setNote(reading, target, value);
  if (spec === SPECS.fixed) refuse('Change this in the code.');
  if (spec === SPECS.newName) return rename(reading, target, value.trim());
  const change = words => patch(reading, [{ from: slot.from, to: slot.to, text: words }]);
  if (slot.type === 'text') return change(quote(value));
  if (spec.takes.length) return fill(reading, target, value);
  const choice = value.trim();
  if (!slot.options.includes(choice)) refuse('Select a value from the list.');
  if (stopsNever(reading, slot.key, choice)) refuse(ENDLESS);
  if ([MATH, COMPARE, LOGIC].includes(spec.list)) return setSign(reading, target, choice);
  if (spec === SPECS.type) return setType(reading, target, choice);
  return change(choice);
}

// ---------- Lines at the top ----------
function topPlace(reading, text) {
  const { tops } = reading,
    last = test => tops.findLastIndex(test) + 1;
  if (text.startsWith('#')) return last(b => b.kind === 'include');
  if (text.endsWith('}')) return tops.length;
  const first = tops.findIndex(
    b =>
      b.bodies.length ||
      (b.kind === 'code' && reading.code[b.to - 1] === '}' && /\)\s*\{/.test(reading.code.slice(b.from, b.to)))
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

function insertAt(reading, place, text, lines) {
  const { code } = reading,
    needs = missing(reading, [lines ?? []].flat().map(String).filter(Boolean)),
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
  return { code: next, key, made: plain };
}
/** The start value that stays when a value leaves its slot. */
const left = (reading, key) => filled(reading, reading.slots.get(key), startOf(reading, key));
const valueText = slot => (slot.type === 'text' ? quote(slot.text) : slot.text);
function removeAt(reading, key) {
  if (isValue(reading, key)) {
    if (!slotAt(reading, key).spec.takes.length) refuse('This part of the block must stay.');
    return { code: patch(reading, [left(reading, key)]) };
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
    const changes = [filled(reading, target, valueText(slot))];
    if (!key.startsWith(place.slot + '/')) changes.push(left(reading, key));
    return { code: patch(reading, inOrder(changes)), key: place.slot };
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
  return { code: paste(open(rest), bodyKey, to, item), key: `${bodyKey}/${to}`, made: item.text };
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
  return { code: patch(twin, [{ from, to, text: freeName(twin, name.slot.text) }]), key: next };
}
function setAt(reading, key, name, text) {
  return { code: setSlot(reading, slotAt(reading, `${key}/${name}`), text), key };
}

export const insert = edit(insertAt),
  remove = edit(removeAt),
  move = edit(moveTo),
  copy = edit(copyOf),
  set = edit(setAt);

const accepts = test => {
  try {
    test();
    return true;
  } catch (error) {
    if (error instanceof Refusal) return false;
    throw error;
  }
};
/**
 * All places that take a block. `item` is an entry of the catalogue, or a block of the sketch.
 * `from` is the key of a block that moves.
 */
export function places(code, item, from) {
  const reading = new Reading(code),
    { shape, kind } = item ?? {},
    inside = key => typeof from === 'string' && (key === from || key.startsWith(from + '/'));
  if (!reading.ok) return [];
  if (/^(value|condition|text)$/.test(shape)) {
    const moving = reading.slots.get(from)?.slot;
    return [...reading.slots].flatMap(([key, target]) => {
      const place = { slot: key },
        text = moving ? valueText(moving) : item.textAt?.(reading, place),
        names = new Set(moving ? [] : item.linesAt?.(reading, place).join(' ').match(/\w+/g));
      return target.spec.takes.includes(shape) &&
        !inside(key) &&
        (text === undefined || accepts(() => fit(reading, target, text, names)))
        ? [place]
        : [];
    });
  }
  if (!/^(statement|any|top)$/.test(shape)) return [];
  const block = reading.blocks.get(from)?.block ?? { shape, kind, bodies: [] };
  return [...reading.bodies].flatMap(([key, place]) =>
    inside(key) || !accepts(() => check(place, [block]))
      ? []
      : Array.from({ length: place.body.blocks.length + 1 }, (_, index) => ({ body: key, index }))
  );
}
