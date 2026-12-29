// Turns sketch text into tokens. Also does the preprocessor work (#define, #include, #if).
import AS from '../../as.js';
AS.cpp = AS.cpp || {};

AS.cpp.CompileError = class extends Error {
  constructor(line, col, message, hint) {
    super(message);
    this.line = line;
    this.col = col;
    this.hint = hint || '';
  }
};

AS.cpp.lex = function (src) {
  const Err = AS.cpp.CompileError;
  const OPS = [
    '<<=',
    '>>=',
    '...',
    '->',
    '++',
    '--',
    '<<',
    '>>',
    '<=',
    '>=',
    '==',
    '!=',
    '&&',
    '||',
    '+=',
    '-=',
    '*=',
    '/=',
    '%=',
    '&=',
    '|=',
    '^=',
    '::',
    '##',
    '+',
    '-',
    '*',
    '/',
    '%',
    '=',
    '<',
    '>',
    '!',
    '~',
    '&',
    '|',
    '^',
    '?',
    ':',
    ';',
    ',',
    '.',
    '(',
    ')',
    '[',
    ']',
    '{',
    '}',
    '#'
  ];
  const ESC = { n: 10, t: 9, r: 13, 0: 0, a: 7, b: 8, f: 12, v: 11, '\\': 92, "'": 39, '"': 34, '?': 63 };
  const includes = [];
  const macros = new Map();
  const out = [];
  const toUtf8 = AS.util.toBytes;

  // --- Scan one piece of text into raw tokens ---
  function scan(text, line0, col0) {
    const toks = [];
    let i = 0,
      line = line0,
      ls = -col0;
    const n = text.length;
    let bol = true;
    const err = (m, h) => {
      throw new Err(line, i - ls, m, h);
    };
    while (i < n) {
      const c = text[i];
      if (c === '\n') {
        line++;
        i++;
        ls = i;
        bol = true;
        continue;
      }
      if (c === ' ' || c === '\t' || c === '\r' || c === '\u00a0') {
        i++;
        continue;
      }
      if (c === '\\' && /^\\\r?\n/.test(text.slice(i, i + 3))) {
        i = text.indexOf('\n', i) + 1;
        line++;
        ls = i;
        continue;
      }
      if (c === '/' && text[i + 1] === '/') {
        while (i < n && text[i] !== '\n') i++;
        continue;
      }
      if (c === '/' && text[i + 1] === '*') {
        const e = text.indexOf('*/', i + 2);
        if (e < 0) err('unterminated comment', 'This comment starts with /* but has no */ at the end.');
        for (; i < e + 2; i++)
          if (text[i] === '\n') {
            line++;
            ls = i + 1;
          }
        continue;
      }
      const tok = { k: '', v: '', line, col: i - ls, end: 0, bol, pos: i };
      bol = false;
      if (/[A-Za-z_]/.test(c)) {
        let j = i + 1;
        while (j < n && /\w/.test(text[j])) j++;
        tok.k = 'id';
        tok.v = text.slice(i, j);
        i = j;
        const m = /^B([01]{1,8})$/.exec(tok.v);
        if (m) {
          tok.k = 'num';
          tok.num = parseInt(m[1], 2);
          tok.ty = 'int';
        }
      } else if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(text[i + 1] || ''))) {
        const rest = text.slice(i);
        let m;
        if ((m = /^0[xX]([0-9a-fA-F]+)([uUlL]*)/.exec(rest))) {
          tok.num = parseInt(m[1], 16);
          tok.ty = intType(tok.num, m[2], false);
        } else if ((m = /^0[bB]([01]+)([uUlL]*)/.exec(rest))) {
          tok.num = parseInt(m[1], 2);
          tok.ty = intType(tok.num, m[2], false);
        } else if ((m = /^(\d+\.\d*|\.\d+|\d+(?=[eE][-+]?\d))([eE][-+]?\d+)?[fFlL]?/.exec(rest))) {
          tok.num = Math.fround(parseFloat(m[0]));
          tok.ty = 'float';
        } else if ((m = /^0([0-7]+)([uUlL]*)/.exec(rest))) {
          tok.num = parseInt(m[1], 8);
          tok.ty = intType(tok.num, m[2], false);
        } else {
          m = /^(\d+)([uUlL]*)/.exec(rest);
          tok.num = parseInt(m[1], 10);
          tok.ty = intType(tok.num, m[2], true);
        }
        if (/[A-Za-z_0-9]/.test(rest[m[0].length] || ''))
          err(`invalid number '${/^[\w.]+/.exec(rest)[0]}'`, 'A name cannot start with a digit. Check this number.');
        if (tok.num > 4294967295 && tok.ty !== 'float')
          err('integer constant is too large for its type', 'The largest whole number on the Uno is 4294967295.');
        tok.k = 'num';
        tok.v = m[0];
        i += m[0].length;
      } else if (c === '"' || c === "'") {
        let j = i + 1,
          s = '';
        for (;;) {
          if (j >= n || text[j] === '\n') err(`missing terminating ${c} character`, `Add ${c} at the end of the text.`);
          if (text[j] === c) break;
          if (text[j] === '\\') {
            const e = text[j + 1];
            if (e === 'x') {
              const m = /^[0-9a-fA-F]{1,2}/.exec(text.slice(j + 2));
              if (!m) err('\\x used with no following hex digits');
              s += String.fromCharCode(parseInt(m[0], 16));
              j += 2 + m[0].length;
            } else if (/[0-7]/.test(e)) {
              const m = /^[0-7]{1,3}/.exec(text.slice(j + 1));
              s += String.fromCharCode(parseInt(m[0], 8) & 255);
              j += 1 + m[0].length;
            } else if (e in ESC) {
              s += String.fromCharCode(ESC[e]);
              j += 2;
            } else err(`unknown escape sequence: '\\${e}'`, 'Use \\n for a new line. Use \\\\ for one \\ character.');
          } else {
            const ch = String.fromCodePoint(text.codePointAt(j));
            s += toUtf8(ch);
            j += ch.length;
          }
        }
        if (c === "'") {
          if (!s.length) err('empty character constant', "Put one character between the ' marks.");
          if (s.length > 1)
            err(
              'character constant is too long',
              `Single quotes hold one character. Use double quotes for text: "${text.slice(i + 1, j)}".`
            );
          tok.k = 'chr';
          tok.num = (s.charCodeAt(0) << 24) >> 24;
        } else tok.k = 'str';
        tok.v = s;
        i = j + 1;
      } else {
        const op = OPS.find(o => text.startsWith(o, i));
        if (!op) {
          const quote = /[\u201c\u201d\u2018\u2019]/.test(c);
          err(
            `stray '${c}' in program`,
            quote ? 'This is a curly quote. Type a straight quote on the keyboard.' : 'Remove this character.'
          );
        }
        tok.k = 'op';
        tok.v = op;
        i += op.length;
      }
      tok.end = i - ls;
      toks.push(tok);
    }
    return toks;
  }

  function intType(v, suf, dec) {
    const u = /u/i.test(suf),
      l = /l/i.test(suf);
    if (!l && !u) {
      if (v <= 32767) return 'int';
      if (!dec && v <= 65535) return 'uint';
      return v <= 2147483647 ? 'long' : 'ulong';
    }
    if (u && !l) return v <= 65535 ? 'uint' : 'ulong';
    if (l && !u) return v <= 2147483647 ? 'long' : 'ulong';
    return 'ulong';
  }

  // The date or the time of this computer, as the C++ compiler writes it: "Dec 28 2026" and "07:30:00".
  const today = new Date();
  function built(name) {
    const [, mon, day, year, time] = today.toString().split(' ');
    return name === '__TIME__' ? time : `${mon} ${day.replace(/^0/, ' ')} ${year}`;
  }

  // --- Macros ---
  const MAX_MACRO = 200000,
    MAX_MACRO_DEPTH = 200;
  let made = 0,
    depth = 0;
  const tooLarge = t => {
    throw new Err(t.line, t.col, `macro "${t.v}" is too large`, 'Make the macro shorter.');
  };
  function expand(list, hide) {
    const res = [];
    depth++;
    for (let i = 0; i < list.length; i++) {
      const t = list[i];
      const m = t.k === 'id' && !hide.has(t.v) && macros.get(t.v);
      if (!m && t.k === 'id' && (t.v === '__DATE__' || t.v === '__TIME__')) {
        res.push({ ...t, k: 'str', v: built(t.v) });
        continue;
      }
      if (!m) {
        res.push(t);
        continue;
      }
      if (depth > MAX_MACRO_DEPTH) tooLarge(t);
      let body = m.body;
      if (m.params) {
        if (!(list[i + 1] && list[i + 1].v === '(' && list[i + 1].k === 'op')) {
          res.push(t);
          continue;
        }
        const args = [[]];
        let d = 1,
          j = i + 2;
        for (; j < list.length; j++) {
          const a = list[j];
          if (a.k === 'op') {
            if (a.v === '(') d++;
            else if (a.v === ')') {
              if (--d === 0) break;
            } else if (a.v === ',' && d === 1) {
              args.push([]);
              continue;
            }
          }
          args[args.length - 1].push(a);
        }
        if (d)
          throw new Err(t.line, t.col, `unterminated argument list for macro "${t.v}"`, 'Add the missing ) character.');
        const real = args.length === 1 && !args[0].length ? 0 : args.length;
        if (real !== m.params.length)
          throw new Err(t.line, t.col, `macro "${t.v}" requires ${m.params.length} arguments, but ${real} given`);
        body = [];
        for (const b of m.body) {
          const p = b.k === 'id' ? m.params.indexOf(b.v) : -1;
          if (p >= 0) for (const t of expand(args[p], hide)) body.push(t);
          else body.push(b);
        }
        i = j;
      }
      const h2 = new Set(hide);
      h2.add(t.v);
      made += body.length + 1;
      if (made > MAX_MACRO) tooLarge(t);
      for (const b of expand(body, h2))
        res.push(Object.assign({}, b, { line: t.line, col: t.col, end: t.end, macro: t.v }));
    }
    depth--;
    return res;
  }

  // --- Lines that start with # ---
  const cond = []; // {on, done}
  const active = () => cond.every(c => c.on);

  function evalIf(toks, line) {
    let i = 0;
    const t2 = [];
    while (i < toks.length) {
      if (toks[i].v === 'defined') {
        const paren = toks[i + 1] && toks[i + 1].v === '(';
        const name = toks[i + (paren ? 2 : 1)];
        t2.push({ k: 'num', num: name && macros.has(name.v) ? 1 : 0 });
        i += paren ? 4 : 2;
      } else t2.push(toks[i++]);
    }
    const js = expand(t2, new Set())
      .map(t =>
        t.k === 'num'
          ? t.num
          : t.k === 'id'
            ? 0
            : /^([-+*\/%()!<>]|<=|>=|==|!=|&&|\|\||<<|>>|&|\|)$/.test(t.v)
              ? t.v
              : '@'
      )
      .join(' ');
    if (js.includes('@')) throw new Err(line, 0, 'this #if condition is not supported');
    try {
      return !!Function('return (' + js + ')')();
    } catch (e) {
      throw new Err(line, 0, '#if with no valid expression');
    }
  }

  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  let chunk = '',
    chunkLine = 1,
    inComment = false;
  const pending = [];
  function flush() {
    if (chunk) for (const t of scan(chunk, chunkLine, 0)) pending.push(t);
    chunk = '';
  }
  function emitPending() {
    if (pending.length) {
      for (const t of expand(pending, new Set())) out.push(t);
      pending.length = 0;
    }
  }

  // Find out if a /* comment is open at the end of this line.
  function commentState(l, open) {
    let q = null;
    for (let i = 0; i < l.length; i++) {
      if (open) {
        if (l[i] === '*' && l[i + 1] === '/') {
          open = false;
          i++;
        }
        continue;
      }
      if (q) {
        if (l[i] === '\\') i++;
        else if (l[i] === q) q = null;
        continue;
      }
      if (l[i] === '"' || l[i] === "'") q = l[i];
      else if (l[i] === '/' && l[i + 1] === '/') break;
      else if (l[i] === '/' && l[i + 1] === '*') {
        open = true;
        i++;
      }
    }
    return open;
  }

  for (let li = 0; li < lines.length; li++) {
    const start = li;
    let l = lines[li];
    if (!inComment && /^\s*#/.test(l)) {
      while (/\\\s*$/.test(l) && li + 1 < lines.length) l = l.replace(/\\\s*$/, ' ') + lines[++li];
      flush();
      emitPending();
      const ln = start + 1;
      const m = /^\s*#\s*(\w+)?\s*(.*)$/.exec(l),
        dir = m[1] || '';
      const inc = m[2];
      if (dir === 'if' || dir === 'ifdef' || dir === 'ifndef') {
        const toks = scan(inc, ln, 0);
        let v = false;
        if (active()) v = dir === 'if' ? evalIf(toks, ln) : macros.has((toks[0] || {}).v) === (dir === 'ifdef');
        cond.push({ on: v, done: v, line: ln });
      } else if (dir === 'elif' || dir === 'else') {
        const c = cond[cond.length - 1];
        if (!c) throw new Err(ln, 0, `#${dir} without #if`);
        const v = !c.done && (dir === 'else' || evalIf(scan(inc, ln, 0), ln));
        c.on = v;
        c.done = c.done || v;
      } else if (dir === 'endif') {
        if (!cond.pop()) throw new Err(ln, 0, '#endif without #if');
      } else if (active()) {
        if (dir === 'include') {
          const h = /^[<"]\s*([^>"]+?)\s*[>"]/.exec(inc);
          if (!h)
            throw new Err(
              ln,
              0,
              '#include expects "FILENAME" or <FILENAME>',
              'Write the line like this: #include <Servo.h>'
            );
          includes.push({ name: h[1], line: ln });
        } else if (dir === 'define') {
          const d = /^([A-Za-z_]\w*)(\(([^)]*)\))?\s*(.*)$/.exec(inc);
          if (!d)
            throw new Err(ln, 0, 'macro names must be identifiers', 'Write the line like this: #define LED_PIN 8');
          const body = scan(d[4], ln, 0);
          const last = body[body.length - 1],
            first = body[0];
          if (!d[2] && last && last.v === ';')
            throw new Err(
              ln,
              0,
              `the #define line for '${d[1]}' ends with ;`,
              'Remove the ; character. A #define line does not need it.'
            );
          if (!d[2] && first && first.v === '=')
            throw new Err(ln, 0, `the #define line for '${d[1]}' has an = character`, 'Remove the = character.');
          macros.set(d[1], {
            params: d[2]
              ? d[3]
                  .split(',')
                  .map(s => s.trim())
                  .filter(Boolean)
              : null,
            body
          });
        } else if (dir === 'undef') macros.delete(inc.trim());
        else if (dir === 'error') throw new Err(ln, 0, '#error ' + inc);
        else if (dir !== 'pragma' && dir !== '') throw new Err(ln, 0, `invalid preprocessing directive #${dir}`);
      }
      chunkLine = li + 2;
      continue;
    }
    inComment = commentState(l, inComment);
    if (!chunk) chunkLine = li + 1;
    chunk += (active() ? l : '') + '\n';
  }
  flush();
  emitPending();
  if (cond.length)
    throw new Err(cond[cond.length - 1].line, 0, 'unterminated #if', 'Add #endif after the last line of this block.');
  if (inComment) scan(src, 1, 0);
  const last = out[out.length - 1];
  out.push({
    k: 'eof',
    v: 'end of file',
    line: last ? last.line : 1,
    col: last ? last.end : 0,
    end: last ? last.end : 0
  });
  return { tokens: out, includes, macros };
};
