// Splits a sketch into tokens and keeps the place of each letter. Comments and # lines are tokens too, and macros stay as they are.
const OPS =
  '<<= >>= ... -> ++ -- << >> <= >= == != && || += -= *= /= %= &= |= ^= :: ## + - * / % = < > ! ~ & | ^ ? : ; , . ( ) [ ] { }'
    .split(' ')
    .map(op => op.replace(/[^\w\s]/g, '\\$&'))
    .join('|');
const TOKEN = new RegExp(
  [
    '(?<space>[ \\t\\u00a0]+)',
    '(?<end>\\r\\n|\\n|\\r)',
    '(?<note>\\/\\/[^\\r\\n]*|\\/\\*[^]*?\\*\\/)',
    '(?<open>\\/\\*)',
    '(?<id>[A-Za-z_]\\w*)',
    '(?<num>0[xX][0-9a-fA-F]+[uUlL]*|0[bB][01]+[uUlL]*|(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?[uUlLfF]*)',
    '(?<str>"(?:[^"\\\\\\r\\n]|\\\\[^\\r\\n])*")',
    "(?<chr>'(?:[^'\\\\\\r\\n]|\\\\[^\\r\\n])*')",
    `(?<op>${OPS})`,
    '(?<bad>[^])'
  ].join('|'),
  'y'
);
const PAIR = new Map([
  [')', '('],
  [']', '['],
  ['}', '{']
]);
const LINE = /[^\r\n]*(?:\r\n|\n|\r|$)/y;

const LINE_END = /\r\n|\n|\r/,
  OPEN_NOTE = ['This comment has no end.', 'Add */ at the end of the comment.'];

export const hasEnd = text => /[\r\n]/.test(text);

class Stop extends Error {
  constructor(token, message, hint) {
    super(message);
    Object.assign(this, { token, hint });
  }
}
export const stop = (token, message, hint = '') => {
  throw new Stop(token, message, hint);
};
export const isStop = error => error instanceof Stop;

const STRING = /"(?:[^"\\]|\\[^])*"/y,
  CHAR = /'(?:[^'\\\r\n]|\\[^\r\n]{1,3})'/y,
  WORDS_END = /[^\r\n]*/y;
const endAt = (rule, text, at) => {
  rule.lastIndex = at;
  return rule.test(text) ? rule.lastIndex : -1;
};
/** The text of a # line without its comments. Each text in quotes becomes 0. An open comment stays. */
export function bare(text) {
  let out = '',
    from = 0,
    quotes = true;
  for (const { 0: sign, index } of text.matchAll(/["']|\/[/*]/g)) {
    if (index < from) continue;
    let to = -1;
    if (sign === '//') to = endAt(WORDS_END, text, index);
    else if (sign === '/*') {
      to = text.indexOf('*/', index + 2) + 2;
      if (to < 2) break;
    } else if (sign === "'") to = endAt(CHAR, text, index);
    else if (quotes) {
      to = endAt(STRING, text, index);
      quotes = to >= 0;
    }
    if (to < 0) continue;
    out += text.slice(from, index) + (/["']/.test(sign) ? '0' : ' ');
    from = to;
  }
  return out + text.slice(from);
}

/** The end of a # line. Lines that end with \ and an open comment belong to it. */
function lineEnd(code, start) {
  let from = start,
    to = start;
  for (;;) {
    LINE.lastIndex = to;
    const line = LINE.exec(code)[0],
      text = line.replace(/[\r\n]+$/, '');
    if (text.trimEnd().endsWith('\\') && to + line.length < code.length) {
      to += line.length;
      continue;
    }
    to += text.length;
    if (!bare(code.slice(from, to)).includes('/*')) return to;
    const close = code.indexOf('*/', to);
    if (close < 0) stop({ from: start, line: code.slice(0, start).split(LINE_END).length }, ...OPEN_NOTE);
    from = to = close + 2;
  }
}

/** The end of the #endif line that closes the #if line at `from`, or -1. */
function groupEnd(code, from) {
  let depth = 0,
    at = from;
  while (at < code.length) {
    const end = lineEnd(code, at),
      word = /^\s*#\s*(\w*)/.exec(code.slice(at, end))?.[1];
    if (/^if(n?def)?$/.test(word)) depth++;
    if (word === 'endif' && !--depth) return end;
    at = end + (code.startsWith('\r\n', end) ? 2 : 1);
  }
  return -1;
}

/** Gives { k, v, from, to, line, endLine, first, mate }. `mate` is the index of the other bracket. */
export function scan(code) {
  const tokens = [],
    open = [];
  let at = 0,
    line = 1,
    first = true;
  const add = (k, to) => {
    const v = code.slice(at, to),
      token = { k, v, from: at, to, line, endLine: line, first };
    if (k === 'note' || k === 'dir') token.endLine = line += v.match(/\r\n|\n|\r/g)?.length ?? 0;
    first = false;
    at = to;
    tokens.push(token);
    return token;
  };
  while (at < code.length) {
    if (first && code[at] === '#') {
      const word = /^#\s*(\w*)/.exec(code.slice(at, at + 40))[1],
        here = { from: at, line };
      if (/^if(n?def)?$/.test(word)) {
        const end = groupEnd(code, at);
        if (end < 0) stop(here, 'This #if has no #endif.', 'Add #endif after the last line of this part.');
        add('dir', end);
      } else if (/^(elif|else|endif)$/.test(word)) stop(here, `This #${word} has no #if.`, 'Remove this line.');
      else add('dir', lineEnd(code, at));
      continue;
    }
    TOKEN.lastIndex = at;
    const { groups } = TOKEN.exec(code),
      kind = Object.keys(groups).find(k => groups[k] !== undefined),
      to = TOKEN.lastIndex;
    if (kind === 'space') at = to;
    else if (kind === 'end') {
      at = to;
      line++;
      first = true;
    } else if (kind === 'open') stop({ from: at, line }, ...OPEN_NOTE);
    else if (kind === 'bad' && /["']/.test(code[at]))
      stop({ from: at, line }, `The second ${code[at]} is missing.`, `Add ${code[at]} at the end of the text.`);
    else {
      const token = add(kind, to);
      if (kind !== 'op') continue;
      if ('([{'.includes(token.v)) open.push(tokens.length - 1);
      else if (PAIR.has(token.v)) {
        const mate = open.pop();
        if (mate === undefined) stop(token, `There is one ${token.v} too many.`, 'Remove it, or add the missing one.');
        if (tokens[mate].v !== PAIR.get(token.v))
          stop(tokens[mate], `This ${tokens[mate].v} has no end.`, 'Each open bracket needs a closed bracket.');
        token.mate = mate;
        tokens[mate].mate = tokens.length - 1;
      }
    }
  }
  if (open.length)
    stop(tokens[open.at(-1)], `This ${tokens[open.at(-1)].v} has no end.`, 'Each open bracket needs a closed bracket.');
  return tokens;
}
