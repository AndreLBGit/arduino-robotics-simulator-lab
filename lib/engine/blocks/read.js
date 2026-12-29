// Reads a sketch as blocks. Each letter of the sketch belongs to one block, or to the frame of the block around it.
import AS from '../../as.js';
import { COMPARE, formOf, LOGIC, MATH, OBJECTS, sayOf, SPECS, TYPES } from './forms.js';
import { bare, isStop, scan, stop } from './tokens.js';
import { CHOICE, isType, levelOf, RESERVED, unquote, UNARY, valueOf } from './values.js';

const MAX_DEPTH = 80;
export const TOP = 'top';
const FIXED = new Map([
  ['setup', 'setup: do this one time at the start'],
  ['loop', 'loop: do this again and again']
]);
const CONTROL = new Map([
  ['if', 'readIf'],
  ['for', 'readFor'],
  ['while', 'readWhile']
]);
/** The shape of a call, from the type of the function. */
const ANSWER = new Map([
  ['bool', 'condition'],
  ['String', 'text']
]);
const EXTRA = /^(const|volatile|static)$/;
const WILD = /[{};]|\b(if|else|for|while|do|switch|case|return|break|continue)\b/;
/** The smallest and the largest number of each whole type on an Uno. */
const RANGE = new Map(
  [
    [-128, 127, ['char', 'int8_t', 'signed char']],
    [0, 255, ['byte', 'uint8_t', 'unsigned char']],
    [-32768, 32767, ['int', 'short', 'int16_t']],
    [0, 65535, ['unsigned int', 'unsigned', 'word', 'uint16_t']],
    [-2147483648, 2147483647, ['long', 'int32_t']],
    [0, 4294967295, ['unsigned long', 'uint32_t']]
  ].flatMap(([first, last, types]) => types.map(type => [type, [first, last]]))
);
/** The largest limit that lets a loop come to its end, or undefined if the engine cannot know it. */
export function mostOf({ range, up, op, step }) {
  if (!range || !up || !(+step > 0) || !/^<=?$/.test(op)) return undefined;
  return range[1] - +step + (op === '<' ? 1 : 0);
}
/** True for a loop of numbers that never comes to its end. */
export function isEndless(turns) {
  const { range, up, op, to, step } = turns;
  if (/^-?[\d.]+$/.test(step) && !(range ? /^\d+$/.test(step) && +step > 0 : +step > 0)) return true;
  if (!range || !/^-?\d+$/.test(to) || !/^\d+$/.test(step)) return false;
  if (up) return +to > mostOf(turns);
  return /^>=?$/.test(op) && +to < range[0] + +step - (op === '>' ? 1 : 0);
}
export const WANTED = {
  any: v => !v.array && !v.hidden,
  number: v => !v.array && !v.hidden && v.type !== 'String',
  words: v => !v.array && v.type.includes('String'),
  whole: v => !v.array && !v.hidden && !/String|float|double/.test(v.type),
  changing: v => !v.array && !v.fixed && !v.counter && !OBJECTS.has(v.type)
};

/** The names that a place can use. A scope is a chain, from the newest name to the oldest name. */
export function namesIn(scope, want) {
  if (!scope) return [];
  scope.lists ??= {};
  if (!scope.lists[want]) {
    const seen = new Set(),
      list = [];
    for (let v = scope; v; v = v.up) {
      if (!seen.has(v.name) && WANTED[want](v)) list.push(v.name);
      seen.add(v.name);
    }
    scope.lists[want] = list.reverse();
  }
  return scope.lists[want];
}
const STEP = 256;
const grow = (up, v) => ({ ...v, up, depth: up ? up.depth + 1 : 1 });
/** The names of the next 256 variables of a long chain. */
function indexOf(scope) {
  const names = new Map();
  let end = scope;
  for (let v = scope; v && v.depth > scope.depth - STEP; v = v.up) {
    if (!names.has(v.name)) names.set(v.name, v);
    end = v;
  }
  return { names, end };
}
export function findName(scope, name) {
  for (let v = scope; v; v = v.up) {
    if (v.name === name) return v;
    if (v.depth % STEP) continue;
    v.index ??= indexOf(v);
    const hit = v.index.names.get(name);
    if (hit) return hit;
    v = v.index.end;
  }
  return null;
}

export class Reading {
  constructor(text) {
    const code = String(text ?? '');
    this.code = code;
    this.tokens = [];
    this.scope = null;
    this.ok = false;
    this.error = null;
    this.tops = [];
    this.blocks = new Map();
    this.slots = new Map();
    this.bodies = new Map();
    this.functions = new Map();
    this.macros = new Map();
    this.loose = new Set();
    try {
      this.tokens = scan(code);
      this.readTop();
      this.ok = true;
    } catch (error) {
      if (!isStop(error)) throw error;
      const { from, line } = error.token,
        col = from - (Math.max(code.lastIndexOf('\n', from - 1), code.lastIndexOf('\r', from - 1)) + 1);
      this.error = { line, col, message: error.message, hint: error.hint };
      this.tops = [];
    }
  }

  /** The names that a place can use. With no place: the names at the top. */
  scopeAt(place) {
    if (place?.slot) return this.slots.get(place.slot)?.scope ?? null;
    const target = place?.body !== TOP && this.bodies.get(place?.body);
    if (!target) return this.scope;
    const next = target.body.blocks[place.index];
    return next ? this.blocks.get(next.key).scope : target.scope;
  }

  // ---------- Small helpers ----------
  is(i, v) {
    return this.tokens[i]?.v === v && /^(op|id)$/.test(this.tokens[i].k);
  }
  text(from, to) {
    return to > from ? this.code.slice(this.tokens[from].from, this.tokens[to - 1].to) : '';
  }
  has(from, to, test) {
    for (let i = from; i < to; i++) if (test(this.tokens[i])) return true;
    return false;
  }
  /** Splits tokens at a sign that is not in brackets. */
  split(from, to, sign) {
    const parts = [];
    let start = from;
    for (let i = from; i < to; i++) {
      if (this.is(i, sign)) {
        parts.push([start, i]);
        start = i + 1;
      } else if (this.tokens[i].mate > i) i = this.tokens[i].mate;
    }
    return [...parts, [start, to]];
  }
  /** The text of a value without the ( ) around it. */
  inBrackets(from, to) {
    while (this.is(from, '(') && this.tokens[from].mate === to - 1) {
      from++;
      to--;
    }
    return this.text(from, to);
  }
  noEnd(i) {
    const { from, line } = this.tokens[i];
    stop({ from, line }, 'The ; at the end is missing.', `Add ; at the end of line ${this.tokens[i].endLine}.`);
  }
  block(key, from, to, x) {
    const a = this.tokens[from],
      b = this.tokens[to - 1],
      block = {
        key,
        kind: 'code',
        group: 'code',
        shape: 'statement',
        label: '',
        say: '',
        from: a.from,
        to: b.to,
        line: a.line,
        endLine: b.endLine,
        slots: [],
        bodies: [],
        ...x
      };
    this.blocks.set(key, { block });
    return block;
  }

  // ---------- Slots and values ----------
  slot(owner, name, specName, from, to, scope, more = {}) {
    const key = `${owner}/${name}`,
      spec = SPECS[specName],
      { tokens, code } = this,
      node = more.node ?? (from < to ? valueOf(tokens, from, to) : null),
      start = from < to ? tokens[from].from : tokens[from - 1].to,
      end = from < to ? tokens[to - 1].to : start,
      raw = code.slice(start, end),
      word = node?.t === 'plain' ? node.word : '',
      inner = word ? this.inBrackets(from, to) : raw,
      words = word === 'str' ? unquote(inner) : null,
      free = /^(number|value)$/.test(spec.type),
      list = more.list ?? spec.list ?? [];
    const slot = {
      key,
      name,
      type: !free ? spec.type : words !== null ? 'text' : word === 'num' ? 'number' : 'value',
      from: start,
      to: end,
      text: words ?? inner,
      takes: spec.takes,
      get options() {
        return more.options?.() ?? (spec.names ? [...list, ...namesIn(scope, spec.names)] : list);
      },
      block:
        spec.takes.length && raw && !(word && (word !== 'str' || words !== null))
          ? this.value(key, node, from, to, scope)
          : null
    };
    this.slots.set(key, { slot, owner, scope, spec, level: CHOICE, ...more });
    return slot;
  }
  value(key, node, from, to, scope) {
    const make = x => this.block(key, from, to, { shape: 'value', ...x });
    if (!node) return make({ say: 'This value has no block.' });
    if (node.t === 'binary') {
      const [kind, list, shape, say] = MATH.includes(node.op)
        ? ['math', 'math', 'value', 'math']
        : COMPARE.includes(node.op)
          ? ['compare', 'compare', 'condition', 'compare']
          : LOGIC.includes(node.op)
            ? ['logic', 'logic', 'condition', 'logic']
            : [];
      if (kind) {
        const { left, right, at, op } = node,
          level = levelOf(op),
          spec = kind === 'logic' ? 'condition' : 'value';
        return make({
          kind,
          group: 'values',
          shape,
          label: '[a] [op] [b]',
          say: sayOf(say),
          slots: [
            this.slot(key, 'a', spec, left.from, left.to, scope, { level, node: left }),
            this.slot(key, 'op', list, at, at + 1, scope),
            this.slot(key, 'b', spec, right.from, right.to, scope, {
              level: level + 1,
              node: right,
              none: /[/%]/.test(op) ? '1' : undefined
            })
          ]
        });
      }
    }
    if (node.t === 'not')
      return make({
        kind: 'not',
        group: 'values',
        shape: 'condition',
        label: 'not [a]',
        say: sayOf('logic'),
        slots: [
          this.slot(key, 'a', 'condition', node.inner.from, node.inner.to, scope, { level: UNARY, node: node.inner })
        ]
      });
    const call = node.t === 'call' && this.call(key, node, scope, true);
    return make(call || { say: 'This value has no block.' });
  }
  /** The parts of a block for a call that has one, or null. */
  call(key, { target, args }, scope, asValue) {
    let name = '',
      object = null;
    if (target.t === 'plain' && target.word === 'id' && !target.wrapped) name = this.tokens[target.from].v;
    else if (target.t === 'member' && target.object.t === 'plain' && this.is(target.from + 1, '.')) {
      object = this.tokens[target.from].v;
      const variable = findName(scope, object),
        type = variable ? !variable.array && variable.type : object === 'Serial' && object;
      if (type) name = `${type}.${target.member}`;
    }
    if (!name || this.macros.has(name)) return null;
    const slotFor = (slotName, spec, arg) => this.slot(key, slotName, spec, arg.from, arg.to, scope, { node: arg }),
      own = this.functions.get(name);
    if (own) {
      if (own.params.length !== args.length) return null;
      return {
        kind: 'call',
        group: 'functions',
        shape: !asValue ? 'statement' : (ANSWER.get(own.type) ?? 'value'),
        label: [name, ...own.params.map(p => `${p.name} [${p.name}]`)].join(' '),
        say: 'This block runs your own function.',
        slots: own.params.map((p, i) => slotFor(p.name, p.type === 'String' ? 'words' : 'value', args[i]))
      };
    }
    const form = formOf(name, args.length);
    if (!form || (form.shape === 'value') !== asValue) return null;
    const slots = form.slots.map(([slotName, spec], i) => slotFor(slotName, spec, args[i])),
      part = object && OBJECTS.get(findName(scope, object)?.type);
    if (part) slots.unshift(this.objectSlot(key, part.slot, target.from, scope));
    return { kind: form.kind, group: form.group, shape: form.shape, label: form.label, say: sayOf(name), slots };
  }
  objectSlot(key, name, at, scope) {
    const { type } = findName(scope, this.tokens[at].v),
      options = () => {
        const list = [];
        for (let v = scope; v; v = v.up) if (v.type === type && !v.array) list.push(v.name);
        return list.reverse();
      };
    return this.slot(key, name, 'variable', at, at + 1, null, { options });
  }

  // ---------- The top of the sketch ----------
  readTop() {
    const { tokens } = this,
      items = [];
    for (const token of tokens) if (token.k === 'dir') this.readMacros(token);
    for (let i = 0; i < tokens.length;) {
      const item = this.topItem(i);
      items.push(item);
      i = item.to;
    }
    for (const { fn } of items) if (fn) this.functions.set(fn.name, fn);
    const body = {
      key: TOP,
      name: TOP,
      label: '',
      from: 0,
      to: this.code.length,
      blocks: this.tops,
      braces: true,
      note: ''
    };
    this.bodies.set(TOP, { body, owner: null, loop: false });
    let scope = null;
    for (const item of items) {
      const key = `${TOP}/${this.tops.length}`,
        end = item.noted ? item.to - 1 : item.to,
        { block, scope: next } = item.fn
          ? { block: this.define(key, item, end, scope), scope }
          : this.plain(key, item.from, end, scope, true);
      scope = next;
      if (block.kind === 'code') for (let i = item.from; i < item.to; i++) this.collect(tokens[i]);
      this.place(body, block, item.to);
      if (item.noted) this.addNote(block, item.to - 1);
    }
    this.scope = scope;
  }
  collect({ k, v }) {
    if (k === 'id') this.loose.add(v);
    if (k === 'dir') for (const word of v.match(/[A-Za-z_]\w*/g) ?? []) this.loose.add(word);
  }
  /** Reads the macros of a # line, or of all lines from #if to #endif. */
  readMacros(token) {
    if (!/^#\s*if/.test(token.v)) return this.readMacro(token, token.v);
    let line = '';
    for (const part of token.v.split(/\r\n|\n|\r/)) {
      line += part + '\n';
      if (part.trimEnd().endsWith('\\')) continue;
      this.readMacro(token, line.trim());
      line = '';
    }
  }
  readMacro(token, text) {
    const define = /^#\s*define\s+([A-Za-z_]\w*)(\([^)]*\))?([^]*)$/.exec(text);
    if (!define) return;
    const body = bare(define[3]),
      count = sign => body.split(sign).length;
    if (count('{') !== count('}') || count('(') !== count(')') || count('[') !== count(']'))
      stop(
        token,
        `The brackets of ${define[1]} are not in pairs.`,
        'The blocks cannot show this sketch. Use the code.'
      );
    const other = this.macros.get(define[1]);
    this.macros.set(define[1], {
      wild: WILD.test(body) || !!other?.wild,
      whole: !body.trim() || /[;}]\s*$/.test(body) || !!other?.whole,
      text: body.trim(),
      call: !!define[2],
      words: new Set(body.match(/[A-Za-z_]\w*/g))
    });
  }
  /** Finds the end of one piece at the top: a comment, a # line, a function or a declaration. */
  topItem(from) {
    const { tokens } = this;
    if (/^(note|dir)$/.test(tokens[from].k)) return this.withNote(from, from + 1);
    const macro = this.macroEnd(from);
    if (macro?.whole && !this.is(macro.to, ';')) return this.withNote(from, macro.to);
    for (let i = from; i < tokens.length; i++) {
      if (this.is(i, ';')) return this.withNote(from, i + 1);
      if (this.is(i, '{')) {
        const fn = this.header(from, i);
        if (fn || this.is(i - 1, ')') || /^(namespace|extern)$/.test(tokens[from].v))
          return { ...this.withNote(from, tokens[i].mate + 1), fn };
      }
      if (tokens[i].mate > i) i = tokens[i].mate;
    }
    return this.noEnd(tokens.length - 1);
  }
  /** Adds a // comment on the same line. A comment with an end can have more statements behind it, so it is a block. */
  withNote(from, to) {
    const { tokens } = this,
      note = tokens[to],
      last = tokens[to - 1];
    const noted =
      note?.k === 'note' && note.v.startsWith('//') && !/^(note|dir)$/.test(last.k) && note.line === last.endLine;
    return { from, to: noted ? to + 1 : to, noted };
  }
  /** Reads `long readDistance(int pin)`. Returns null if this is not a function with a block. */
  header(from, brace) {
    const { tokens } = this;
    let open = from;
    while (tokens[open].k === 'id') open++;
    const at = open - 1,
      close = tokens[open].mate;
    let end = close + 1;
    while (tokens[end]?.k === 'note') end++;
    if (!this.is(open, '(') || at <= from || end !== brace) {
      if (
        this.is(brace - 1, ')') &&
        this.split(from, brace, '=').length > 1 &&
        !this.has(from, brace, t => t.v === 'operator')
      )
        this.noEnd(this.lineBreak(from, brace));
      return null;
    }
    const name = tokens[at].v,
      type = this.text(from, at);
    if (FIXED.has(name) && type !== 'void') this.noEnd(this.lineBreak(from, at));
    if (RESERVED.has(name) || this.has(open, close, t => /^(note|dir|bad)$/.test(t.k))) return null;
    const params = this.params(open + 1, close);
    return params && { name, type, params, at, open, close, brace };
  }
  lineBreak(from, to) {
    for (let i = to - 1; i > from; i--) if (this.tokens[i].first) return i - 1;
    return from;
  }
  params(from, to) {
    if (from === to || (to - from === 1 && this.is(from, 'void'))) return [];
    const params = this.split(from, to, ',').map(([a, b]) => {
      let i = a;
      while (i < b && (this.tokens[i].k === 'id' || /^[*&]$/.test(this.tokens[i].v))) i++;
      const last = this.tokens[i - 1];
      if (i - a < 2 || last.k !== 'id') return null;
      return { name: last.v, type: this.text(a, i - 1), array: this.is(i, '[') || this.has(a, i, t => t.v === '*') };
    });
    return params.every(Boolean) && new Set(params.map(p => p.name)).size === params.length ? params : null;
  }
  define(key, { from, fn }, end, scope) {
    const fixed = FIXED.has(fn.name) && !fn.params.length;
    let inner = scope;
    for (const p of fn.params) inner = grow(inner, p);
    const slots = fixed ? [] : [this.slot(key, 'name', 'newName', fn.at, fn.at + 1, scope)];
    if (fn.params.length) slots.push(this.slot(key, 'params', 'fixed', fn.open + 1, fn.close, scope));
    if (!fixed && fn.type !== 'void') slots.push(this.slot(key, 'type', 'fixed', from, fn.at, scope));
    const block = this.block(key, from, end, {
      kind: fixed ? fn.name : 'function',
      group: fixed ? 'control' : 'functions',
      shape: 'top',
      fixed,
      label: fixed
        ? FIXED.get(fn.name)
        : `my block [name]${fn.params.length ? ' with [params]' : ''}${fn.type !== 'void' ? ', gives [type]' : ''}`,
      say: sayOf(fixed ? fn.name : 'void'),
      slots
    });
    block.bodies = [this.branch(key, 'body', '', fn.close + 1, end, inner, false, 1).body];
    return block;
  }

  // ---------- Bodies ----------
  place(body, block, to) {
    const index = body.blocks.length;
    Object.assign(this.blocks.get(block.key), { body, index });
    body.blocks.push(block);
    return to;
  }
  /** The key has a - sign, so a parameter with the name note has a different key. */
  addNote(block, at) {
    const key = `${block.key}/-note`,
      note = this.note(key, at);
    block.note = note;
    block.to = this.tokens[at].to;
  }
  /** The words of a comment, as a slot. */
  note(key, at) {
    const { v, from, to } = this.tokens[at],
      closed = v.startsWith('/*'),
      inner = closed ? v.slice(2, -2) : v.slice(2),
      text = inner.trim(),
      start = from + 2 + (text ? inner.indexOf(text) : inner.length),
      slot = {
        key,
        name: key.split('/').at(-1),
        type: 'text',
        from: start,
        to: start + text.length,
        text,
        takes: [],
        options: [],
        block: null
      };
    this.slots.set(key, { slot, spec: SPECS.note, closed, glued: start === from + 2, start: from, end: to });
    return slot;
  }
  /** The block after if (...), else, for (...) and so on. It has braces, or it is one statement. */
  branch(owner, name, label, from, end, scope, loop, depth) {
    const { tokens } = this,
      key = `${owner}/${name}`,
      notes = [];
    let i = from;
    while (i < end && tokens[i].k === 'note') notes.push(tokens[i++].v);
    if (i >= end) this.noEnd(i - 1);
    if (tokens[i].k === 'dir')
      stop(tokens[i], 'This # line is in a difficult place.', 'The blocks cannot show this sketch. Use the code.');
    const braces = this.is(i, '{'),
      body = { key, name, label, from: tokens[i].from, to: 0, blocks: [], braces, note: '' };
    this.bodies.set(key, { body, owner, loop, before: tokens[i - 1] });
    let to;
    if (braces) {
      const close = tokens[i].mate;
      body.from = tokens[i].to;
      let first = i + 1;
      const { noted } = this.withNote(i, first);
      if (noted) {
        notes.push(tokens[first].v);
        this.bodies.get(key).lineNote = true;
        body.from = tokens[first++].to;
      }
      this.fill(body, first, close, scope, loop, depth);
      body.to = tokens[close].from;
      to = close + 1;
    } else {
      Object.assign(this.bodies.get(key), { scope });
      const { block, to: next } = this.statement(`${key}/0`, i, end, scope, loop, depth);
      this.place(body, block, next);
      body.to = block.to;
      to = next;
    }
    body.note = notes.join('\n');
    return { body, to };
  }
  fill(body, from, end, scope, loop, depth) {
    for (let i = from; i < end;) {
      const r = this.statement(`${body.key}/${body.blocks.length}`, i, end, scope, loop, depth);
      i = this.place(body, r.block, r.to);
      this.blocks.get(r.block.key).scope = scope;
      scope = r.scope;
      const { noted } = this.withNote(r.from, i);
      if (noted) this.addNote(r.block, i++);
    }
    this.bodies.get(body.key).scope = scope;
  }

  // ---------- Statements ----------
  statement(key, from, end, scope, loop, depth) {
    if (depth > MAX_DEPTH) stop(this.tokens[from], 'This sketch has too many blocks in blocks.', 'Use the code.');
    const { tokens } = this,
      token = tokens[from],
      control = token.k === 'id' && !this.macros.has(token.v) && CONTROL.get(token.v);
    if (control && this.is(from + 1, '(')) {
      const r = this[control](key, from, end, scope, loop, depth);
      if (r) return { from, scope, ...r };
    }
    const to = this.endOf(from, end, depth);
    return { from, to, ...this.plain(key, from, to, scope, false) };
  }
  /** The end of a statement that shows as one block. */
  endOf(from, end, depth) {
    if (depth > MAX_DEPTH) stop(this.tokens[from], 'This sketch has too many blocks in blocks.', 'Use the code.');
    const { tokens } = this,
      token = tokens[from],
      skip = i => {
        while (i < end && tokens[i].k === 'note') i++;
        if (i >= end) this.noEnd(end - 1);
        return i;
      };
    if (/^(note|dir)$/.test(token.k)) return from + 1;
    if (this.is(from, '{')) return token.mate + 1;
    const macro = token.k === 'id' && this.macroEnd(from);
    if (macro?.whole && macro.to <= end && !this.is(macro.to, ';')) return macro.to;
    if (macro?.head) {
      const to = this.endOf(skip(macro.to), end, depth + 1);
      return to < end && this.is(to, 'else') ? this.endOf(skip(to + 1), end, depth + 1) : to;
    }
    if (/^(if|for|while|switch)$/.test(token.v) && this.is(from + 1, '(')) {
      const to = this.endOf(skip(tokens[from + 1].mate + 1), end, depth + 1);
      let other = to;
      while (token.v === 'if' && other < end && tokens[other].k === 'note') other++;
      return token.v === 'if' && other < end && this.is(other, 'else')
        ? this.endOf(skip(other + 1), end, depth + 1)
        : to;
    }
    let i = this.is(from, 'do') ? this.endOf(skip(from + 1), end, depth + 1) : from;
    for (; i < end; i++) {
      if (this.is(i, ';')) return i + 1;
      if (this.is(i, 'else')) stop(tokens[i], 'This else has no if.', 'Check the { and } above this line.');
      if (tokens[i].mate > i) i = tokens[i].mate;
    }
    return this.noEnd(end - 1);
  }
  /** The end of a macro at the start of a statement. whole: it is a full statement. head: it needs a statement behind it. */
  macroEnd(at) {
    const macro = this.macros.get(this.tokens[at].v);
    if (!macro) return null;
    const real = this.macros.get(macro.text) ?? macro,
      to = macro.call && this.is(at + 1, '(') ? this.tokens[at + 1].mate + 1 : at + 1,
      next = this.tokens[to];
    return {
      to,
      whole: real.whole && (real.text !== '' || !next || next.first),
      head: /^(if|for|while|switch)\b[^]*\)$|\b(else|do)$/.test(real.text)
    };
  }
  readIf(key, from, end, scope, loop, depth) {
    const slots = [],
      bodies = [];
    let i = from,
      notes = [],
      to;
    const join = body => (body.note = [...notes, body.note].filter(Boolean).join('\n'));
    for (let n = 1; ; n++) {
      const suffix = n > 1 ? n : '',
        close = this.tokens[i + 1].mate;
      slots.push(this.slot(key, 'condition' + suffix, 'condition', i + 2, close, scope));
      const then = this.branch(
        key,
        'then' + suffix,
        n > 1 ? `else if [condition${suffix}]` : '',
        close + 1,
        end,
        scope,
        loop,
        depth + 1
      );
      join(then.body);
      bodies.push(then.body);
      to = then.to;
      let other = to;
      while (other < end && this.tokens[other].k === 'note') other++;
      if (other >= end || !this.is(other, 'else')) break;
      notes = this.tokens.slice(to, other).map(t => t.v);
      if (!this.is(other + 1, 'if') || !this.is(other + 2, '(')) {
        const last = this.branch(key, 'else', 'else', other + 1, end, scope, loop, depth + 1);
        join(last.body);
        bodies.push(last.body);
        to = last.to;
        break;
      }
      i = other + 1;
    }
    const block = this.block(key, from, to, {
      kind: 'if',
      group: 'control',
      label: 'if [condition]',
      say: sayOf('if'),
      slots,
      bodies
    });
    return { block, to };
  }
  readWhile(key, from, end, scope, loop, depth) {
    const close = this.tokens[from + 1].mate,
      slots = [this.slot(key, 'condition', 'condition', from + 2, close, scope)],
      { body, to } = this.branch(key, 'body', '', close + 1, end, scope, true, depth + 1);
    const block = this.block(key, from, to, {
      kind: 'while',
      group: 'control',
      label: 'repeat while [condition]',
      say: sayOf('while'),
      slots,
      bodies: [body]
    });
    return { block, to };
  }
  readFor(key, from, end, scope, loop, depth) {
    const { tokens } = this,
      close = tokens[from + 1].mate,
      parts = this.split(from + 2, close, ';');
    if (parts.length !== 3 || this.has(from, close, t => /^(note|dir|bad)$/.test(t.k))) return null;
    const [[a, a2], [b, b2], [c, c2]] = parts;
    let at = a;
    while (at < a2 && tokens[at].k === 'id') at++;
    const name = tokens[at - 1]?.v,
      step = this.step(c, c2, name);
    if (at - a < 2 || !isType(tokens[a].v) || !this.is(at, '=') || at + 1 >= a2 || !step) return null;
    if (!this.is(b, name) || !COMPARE.includes(tokens[b + 1]?.v) || b + 2 >= b2) return null;
    if (this.split(at + 1, a2, ',').length > 1 || !valueOf(tokens, b, b2)) return null;
    const inner = grow(scope, { name, type: this.text(a, at - 1), counter: true }),
      { body, to } = this.branch(key, 'body', '', close + 1, end, inner, true, depth + 1),
      used = this.uses(b + 2, b2, name) || this.uses(close + 1, to, name),
      turns = {
        range: RANGE.get(inner.type),
        up: step.up,
        op: tokens[b + 1].v,
        to: this.text(b + 2, b2),
        step: step.one ? '1' : this.text(step.from, step.to)
      },
      most = mostOf(turns),
      plain =
        !used &&
        this.text(at + 1, a2) === '0' &&
        this.is(b + 1, '<') &&
        step.one &&
        step.up &&
        this.isFixedNumber(b + 2, b2, scope, most);
    inner.hidden = plain;
    const limit = level =>
        this.slot(key, plain ? 'times' : 'to', 'number', b + 2, b2, scope, { level, turns, whole: plain }),
      shape = plain
        ? { kind: 'repeat', label: 'repeat [times] times', slots: [limit(10)] }
        : {
            kind: 'count',
            label: `count [name] from [from] while it is [op] [to], ${step.up ? 'add' : 'take away'} [step]`,
            slots: [
              this.slot(key, 'name', 'newName', at - 1, at, scope),
              this.slot(key, 'from', 'number', at + 1, a2, scope),
              this.slot(key, 'op', 'compare', b + 1, b + 2, scope, { turns }),
              limit(10),
              this.stepSlot(key, 'step', step, inner, { turns, none: '1' })
            ]
          };
    const block = this.block(key, from, to, { group: 'control', say: sayOf('for'), bodies: [body], ...shape });
    return { block, to };
  }
  uses(from, to, name) {
    return this.has(from, to, t => t.k === 'id' && (t.v === name || this.macros.get(t.v)?.words.has(name)));
  }
  /** True for a number that stays the same in the loop and that the counter can reach. */
  isFixedNumber(from, to, scope, most) {
    if (to - from !== 1 || !most) return false;
    const { v } = this.tokens[from],
      text = this.macros.get(v)?.text ?? v,
      variable = findName(scope, v);
    if (/^(0|[1-9]\d*)$/.test(text)) return +text <= most;
    return (
      !!variable?.fixed &&
      !variable.array &&
      RANGE.get(variable.type.replace(/\b(const|static)\b/g, '').trim())?.[1] <= most
    );
  }
  /** Reads i++, ++i, i--, i += 2 and i -= 2. */
  step(from, to, name) {
    const { tokens } = this,
      op = tokens[from + 1]?.v;
    if (to - from === 2) {
      const [a, b] = [tokens[from].v, tokens[from + 1].v];
      if (a === name && /^(\+\+|--)$/.test(b))
        return { from: from + 1, to, one: true, up: b === '++', lead: ` ${b[0]}= ` };
      if (b === name && /^(\+\+|--)$/.test(a))
        return { from, to, one: true, up: a === '++', lead: `${name} ${a[0]}= ` };
      return null;
    }
    if (!this.is(from, name) || !/^[-+]=$/.test(op) || to - from < 3) return null;
    return valueOf(tokens, from + 2, to) && { from: from + 2, to, one: false, up: op === '+=' };
  }
  stepSlot(key, name, step, scope, more) {
    if (!step.one) return this.slot(key, name, 'number', step.from, step.to, scope, more);
    const { from } = this.tokens[step.from],
      { to } = this.tokens[step.to - 1],
      slot = {
        key: `${key}/${name}`,
        name,
        type: 'number',
        from,
        to,
        text: '1',
        takes: SPECS.number.takes,
        block: null
      };
    Object.defineProperty(slot, 'options', { enumerable: true, get: () => namesIn(scope, 'number') });
    this.slots.set(slot.key, { slot, owner: key, scope, spec: SPECS.number, level: CHOICE, lead: step.lead, ...more });
    return slot;
  }

  // ---------- Statements without a body ----------
  /** Gives the block and the names that the next statement can use. */
  plain(key, from, to, scope, top) {
    const { tokens } = this,
      token = tokens[from],
      shape = top ? 'top' : 'statement',
      make = x => this.block(key, from, to, { shape, ...x }),
      code = () => make({ say: 'This code has no block. It stays as it is.' });
    if (token.k === 'note')
      return {
        block: make({
          kind: 'note',
          group: 'notes',
          shape: 'any',
          label: 'note: [text]',
          say: sayOf('comment'),
          slots: [this.note(`${key}/text`, from)]
        }),
        scope
      };
    if (token.k === 'dir') return { block: this.include(key, from, make) ?? code(), scope };
    const names = this.declared(from, to - 1);
    let next = scope;
    for (const v of names) next = grow(next, v);
    const odd = t => /^(note|dir|bad)$/.test(t.k) || (t.k === 'id' && this.macros.get(t.v)?.wild);
    if (!this.is(to - 1, ';') || this.has(from, to, odd)) return { block: code(), scope: next };
    const x = names.length
      ? this.variable(key, from, to - 1, names, scope)
      : !top && this.action(key, from, to - 1, scope);
    return { block: x ? make(x) : code(), scope: next };
  }
  include(key, at, make) {
    const { v, from } = this.tokens[at],
      file = /^#\s*include\s*([<"][^>"]+[>"])\s*$/.exec(v)?.[1];
    if (!file) return null;
    const start = from + v.indexOf(file),
      slot = {
        key: `${key}/file`,
        name: 'file',
        type: 'fixed',
        from: start,
        to: start + file.length,
        text: file.slice(1, -1),
        takes: [],
        options: [],
        block: null
      };
    this.slots.set(slot.key, { slot, spec: SPECS.fixed });
    return make({
      kind: 'include',
      group: 'parts',
      shape: 'top',
      label: 'use the library [file]',
      say: sayOf('include'),
      slots: [slot]
    });
  }
  /** The names that a statement declares, for example  int a = 1, b[3];  gives a and b. */
  declared(from, end) {
    const { tokens } = this,
      first = tokens[from];
    if (first.k !== 'id' || (RESERVED.has(first.v) && !isType(first.v))) return [];
    let i = from;
    while (i < end && tokens[i].k === 'id') i++;
    let at = i - 1;
    if (i < end && /^[*&]$/.test(tokens[i].v) && isType(first.v)) at = i;
    else if (i - from < 2) return [];
    const type = this.text(from, at),
      fixed = this.has(from, at, t => t.v === 'const');
    if (this.is(at + 1, '(') && this.prototype(at + 1)) return [];
    return this.split(at, end, ',').flatMap(([a, b]) => {
      let n = a;
      while (n < b && /^[*&]$/.test(tokens[n].v)) n++;
      return tokens[n]?.k === 'id'
        ? [{ name: tokens[n].v, type, fixed, array: n > a || this.is(n + 1, '['), at: n }]
        : [];
    });
  }
  prototype(open) {
    const { mate } = this.tokens[open];
    return mate === open + 1 || isType(this.tokens[open + 1].v);
  }
  variable(key, from, end, names, scope) {
    const [{ type, array, at }] = names;
    if (names.length > 1 || array || at < from + 1) return null;
    if (OBJECTS.has(type)) return this.object(key, type, at, end, scope);
    if (!this.isTypeText(from, at) || (at + 1 < end && !this.is(at + 1, '='))) return null;
    if (at + 2 === end) return null;
    let start = from,
      stop = at;
    while (this.isExtra(start)) start++;
    while (this.isExtra(stop - 1)) stop--;
    for (let i = start; i < stop; i++) if (this.isExtra(i)) return null;
    const extras = [...this.tokens.slice(from, start), ...this.tokens.slice(stop, at)].map(t => t.v),
      fixed = extras.includes('const'),
      typeText = this.text(start, stop),
      list = TYPES.includes(typeText) ? TYPES : [typeText, ...TYPES],
      slots = [
        this.slot(key, 'type', 'type', start, stop, scope, { list }),
        this.slot(key, 'name', 'newName', at, at + 1, scope)
      ];
    if (at + 1 < end) {
      if (this.is(at + 2, '{')) return null;
      slots.push(this.slot(key, 'value', /\bString\b/.test(type) ? 'words' : 'value', at + 2, end, scope));
    }
    const words = extras.map(word => (word === 'const' ? 'fixed ' : `${word} `)).join(''),
      box = `make ${words}[type] [name]`;
    return {
      kind: fixed ? 'const' : 'make',
      group: 'variables',
      shape: 'any',
      label: at + 1 < end ? `${box} = [value]` : box,
      say: sayOf(fixed ? 'const' : AS.lookup.of(typeText) ? typeText : 'int'),
      slots
    };
  }
  isTypeText(from, to) {
    return !this.has(from, to, t => !isType(t.v)) && this.has(from, to, t => !EXTRA.test(t.v));
  }
  isExtra(i) {
    return EXTRA.test(this.tokens[i].v);
  }
  object(key, type, at, end, scope) {
    const name = this.slot(key, 'name', 'newName', at, at + 1, scope),
      base = { group: 'parts', shape: 'any' };
    if (type === 'Servo' && at + 1 === end)
      return { ...base, kind: 'servo', label: 'make servo [name]', say: sayOf('Servo'), slots: [name] };
    if (type !== 'LiquidCrystal_I2C' || !this.is(at + 1, '(') || this.tokens[at + 1].mate !== end - 1) return null;
    const args = this.split(at + 2, end - 1, ',');
    if (args.length !== 3) return null;
    return {
      ...base,
      kind: 'lcd',
      label: 'make LCD [name] with address [address], [columns] columns and [rows] rows',
      say: sayOf('LCD'),
      slots: [name, ...['address', 'columns', 'rows'].map((n, i) => this.slot(key, n, 'number', ...args[i], scope))]
    };
  }
  action(key, from, end, scope) {
    const { tokens } = this,
      word = tokens[from].v,
      next = tokens[from + 1]?.v;
    if (/^(break|continue)$/.test(word) && end === from + 1)
      return {
        kind: word,
        group: 'control',
        label: word === 'break' ? 'leave the loop' : 'go to the next turn of the loop',
        say: sayOf(word) || 'Goes to the next turn of the loop.'
      };
    if (word === 'return') {
      const slots = end > from + 1 ? [this.slot(key, 'value', 'print', from + 1, end, scope)] : [];
      return {
        kind: 'return',
        group: 'functions',
        label: slots.length ? 'give back [value]' : 'leave this block',
        say: sayOf('return'),
        slots
      };
    }
    if (tokens[from].k !== 'id' || RESERVED.has(word)) return null;
    const known = findName(scope, word),
      target = () => this.slot(key, 'name', 'variable', from, from + 1, scope);
    if (next === '=' && end > from + 2 && !this.is(from + 2, '{'))
      return {
        kind: 'set',
        group: 'variables',
        label: 'set [name] to [value]',
        say: 'Puts a new value in the variable.',
        slots: [
          target(),
          this.slot(key, 'value', /\bString\b/.test(known?.type) ? 'words' : 'value', from + 2, end, scope)
        ]
      };
    const step = this.step(from, end, word);
    if (step)
      return {
        kind: 'change',
        group: 'variables',
        label: step.up ? 'add [by] to [name]' : 'take [by] away from [name]',
        say: sayOf('++'),
        slots: [
          target(),
          known?.type === 'String'
            ? this.slot(key, 'by', 'words', step.from, step.to, scope)
            : this.stepSlot(key, 'by', step, scope)
        ]
      };
    const node = valueOf(tokens, from, end);
    return node?.t === 'call' && !node.wrapped ? this.call(key, node, scope, false) : null;
  }
}

export function read(code) {
  const { ok, error, tops } = new Reading(code);
  return { ok, error, tops };
}
