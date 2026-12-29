// Reads one value, for example  analogRead(A0) * 5.0 / 1024,  as a tree. It returns null for text that is not one value.
import AS from '../../as.js';
import { isStop, scan } from './tokens.js';

const BINARY = [
  ['||'],
  ['&&'],
  ['|'],
  ['^'],
  ['&'],
  ['==', '!='],
  ['<', '>', '<=', '>='],
  ['<<', '>>'],
  ['+', '-'],
  '*/%'
];
const LEVEL = new Map(BINARY.flatMap((ops, i) => [...ops].map(op => [op, i + 3])));
const ASSIGN = /^([-+*/%&|^]|<<|>>)?=$/;
const MAX_DEPTH = 60;
export const ASSIGNMENT = 1,
  CHOICE = 2,
  UNARY = 14,
  WHOLE = 16;
export const levelOf = op => LEVEL.get(op);

const TYPE_WORDS = new Set([...Object.keys(AS.cpp.T.names), 'unsigned', 'signed', 'const', 'volatile', 'static']);
export const isType = word => TYPE_WORDS.has(word);
export const RESERVED = new Set(
  `if else for while do switch case default break continue return goto new delete struct class enum union typedef
  template typename namespace using operator public private protected virtual friend sizeof this true false NULL nullptr
  static const volatile extern inline register auto unsigned signed constexpr try catch throw asm and or not xor`.split(
    /\s+/
  )
);
const WORDS = new Set(['sizeof', 'true', 'false', 'NULL', 'nullptr', 'this']);

class NoValue extends Error {}

class Reader {
  constructor(tokens, from, to) {
    Object.assign(this, { tokens, at: from, end: to, nested: 0 });
  }
  peek(n = 0) {
    return this.at + n < this.end ? this.tokens[this.at + n] : undefined;
  }
  is(v) {
    const token = this.peek();
    return token?.k === 'op' && token.v === v;
  }
  eat(v) {
    if (!this.is(v)) return false;
    this.at++;
    return true;
  }
  need(v) {
    if (!this.eat(v)) throw new NoValue();
  }
  node(from, x, inner = []) {
    const depth = 1 + inner.reduce((most, n) => Math.max(most, n.depth), 0);
    if (depth > MAX_DEPTH) throw new NoValue();
    return { from, to: this.at, level: WHOLE, t: 'code', depth, ...x };
  }
  assign() {
    if (++this.nested > MAX_DEPTH) throw new NoValue();
    const from = this.at,
      left = this.choice(),
      op = this.peek();
    let node = left;
    if (op?.k === 'op' && ASSIGN.test(op.v)) {
      this.at++;
      const right = this.assign();
      node = this.node(from, { level: ASSIGNMENT }, [left, right]);
    }
    this.nested--;
    return node;
  }
  choice() {
    const from = this.at,
      test = this.binary(0);
    if (!this.eat('?')) return test;
    const a = this.assign();
    this.need(':');
    const b = this.assign();
    return this.node(from, { level: CHOICE }, [test, a, b]);
  }
  binary(least) {
    const from = this.at;
    let left = this.unary();
    for (;;) {
      const op = this.peek(),
        level = op?.k === 'op' && LEVEL.get(op.v);
      if (!level || level < least) return left;
      const at = this.at++,
        right = this.binary(level + 1);
      left = this.node(from, { t: 'binary', level, op: op.v, at, left, right }, [left, right]);
    }
  }
  unary() {
    const from = this.at,
      token = this.peek();
    if (!token) throw new NoValue();
    if (token.k === 'op' && /^([-+!~*&]|\+\+|--)$/.test(token.v)) {
      if (++this.nested > MAX_DEPTH) throw new NoValue();
      this.at++;
      const inner = this.unary();
      this.nested--;
      if (token.v === '-' && inner.t === 'plain' && inner.word === 'num' && !inner.wrapped)
        return this.node(from, { t: 'plain', word: 'num', level: UNARY });
      return this.node(from, { level: UNARY, ...(token.v === '!' && { t: 'not', inner }) }, [inner]);
    }
    if (this.is('(') && this.isCast()) {
      if (++this.nested > MAX_DEPTH) throw new NoValue();
      this.at = token.mate + 1;
      const inner = this.unary();
      this.nested--;
      return this.node(from, { level: UNARY }, [inner]);
    }
    return this.suffix(from, this.primary());
  }
  isCast() {
    const { mate } = this.peek(),
      words = this.tokens.slice(this.at + 1, mate);
    return words.length && isType(words[0].v) && words.every(w => w.k === 'id' || /^[*&]$/.test(w.v));
  }
  primary() {
    const from = this.at,
      token = this.peek();
    if (token.k === 'str') {
      while (this.peek()?.k === 'str') this.at++;
      return this.node(from, this.at - from === 1 ? { t: 'plain', word: 'str' } : {});
    }
    if (/^(num|chr)$/.test(token.k)) {
      this.at++;
      return this.node(from, { t: 'plain', word: token.k });
    }
    if (this.eat('(')) {
      const inner = this.assign();
      this.need(')');
      return { ...inner, from, to: this.at, level: WHOLE, wrapped: true };
    }
    if (token.k !== 'id' || (RESERVED.has(token.v) && !WORDS.has(token.v) && !isType(token.v))) throw new NoValue();
    this.at++;
    return this.node(from, { t: 'plain', word: 'id' });
  }
  suffix(from, first) {
    let node = first;
    for (;;) {
      if (this.is('(')) {
        const args = this.args();
        node = this.node(from, { t: 'call', target: node, args }, [node, ...args]);
      } else if (this.eat('[')) {
        const index = this.assign();
        this.need(']');
        node = this.node(from, {}, [node, index]);
      } else if (this.is('.') || this.is('->') || this.is('::')) {
        this.at++;
        if (this.peek()?.k !== 'id') throw new NoValue();
        const member = this.peek().v;
        this.at++;
        node = this.node(from, { t: 'member', object: node, member }, [node]);
      } else if (this.eat('++') || this.eat('--')) node = this.node(from, {}, [node]);
      else return node;
    }
  }
  args() {
    const args = [];
    this.need('(');
    if (this.eat(')')) return args;
    do args.push(this.assign());
    while (this.eat(','));
    this.need(')');
    return args;
  }
}

/** The value in tokens[from] to tokens[to - 1], or null. */
export function valueOf(tokens, from, to) {
  try {
    const reader = new Reader(tokens, from, to),
      node = reader.assign();
    return reader.at === to ? node : null;
  } catch (error) {
    if (error instanceof NoValue) return null;
    throw error;
  }
}

/** Reads a separate text as one value. Gives { tokens, node } or null. */
export function valueIn(text) {
  try {
    const tokens = scan(text),
      node = tokens.length ? valueOf(tokens, 0, tokens.length) : null;
    return node && { tokens, node };
  } catch (error) {
    if (isStop(error)) return null;
    throw error;
  }
}

const ESCAPES = new Map([
  ['n', '\n'],
  ['t', '\t'],
  ['r', '\r']
]);
/** The words in a C++ text, or null if it has a sign that this list does not know. */
export function unquote(raw) {
  const inner = raw.slice(1, -1);
  if (/\\[^ntr\\"']/.test(inner.replace(/\\\\/g, ''))) return null;
  return inner.replace(/\\(.)/g, (_, c) => ESCAPES.get(c) ?? c);
}
export const quote = words =>
  `"${words
    .replace(/[\\"]/g, '\\$&')
    .replace(/\r\n|\n|\r/g, '\\n')
    .replace(/\t/g, '\\t')
    .replace(/[\0-\x1f\x7f]/g, '')}"`;
