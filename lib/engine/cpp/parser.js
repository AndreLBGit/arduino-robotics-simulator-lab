// Makes a syntax tree from tokens. Reports errors in the style of the Arduino IDE, plus a plain hint.
import AS from '../../as.js';

AS.cpp.T = (function () {
  const num = (n, w, s, f) => ({ k: 'num', n, w, s, f: !!f });
  const T = {
    void: { k: 'void', n: 'void' },
    bool: Object.assign(num('bool', 8, false), { b: true }),
    char: Object.assign(num('char', 8, true), { ch: true }),
    schar: num('int8_t', 8, true),
    byte: num('byte', 8, false),
    int: num('int', 16, true),
    uint: num('unsigned int', 16, false),
    long: num('long', 32, true),
    ulong: num('unsigned long', 32, false),
    float: num('float', 32, true, true),
    String: { k: 'str', n: 'String' },
    null: { k: 'null', n: 'NULL' }
  };
  T.names = {
    void: T.void,
    bool: T.bool,
    boolean: T.bool,
    char: T.char,
    byte: T.byte,
    int: T.int,
    short: T.int,
    long: T.long,
    float: T.float,
    double: T.float,
    word: T.uint,
    size_t: T.uint,
    uint8_t: T.byte,
    int8_t: T.schar,
    uint16_t: T.uint,
    int16_t: T.int,
    uint32_t: T.ulong,
    int32_t: T.long,
    String: T.String
  };
  T.ptr = to => ({ k: 'ptr', to });
  T.arr = (of, n) => ({ k: 'arr', of, len: n });
  T.name = function (t) {
    if (!t) return '?';
    const c = t.c ? 'const ' : '';
    if (t.k === 'ptr') return T.name(t.to) + '*';
    if (t.k === 'arr') {
      let s = '',
        x = t;
      while (x.k === 'arr') {
        s += `[${x.len ?? ''}]`;
        x = x.of;
      }
      return T.name(x) + ' ' + s;
    }
    if (t.k === 'fn') return 'function';
    return c + t.n;
  };
  T.size = function (t) {
    switch (t.k) {
      case 'num':
        return t.w / 8;
      case 'enum':
      case 'ptr':
        return 2;
      case 'arr':
        return (t.len || 0) * T.size(t.of);
      case 'str':
        return 6;
      case 'cls':
        return t.def.fields.reduce((s, f) => s + (f.ref ? 2 : T.size(f.ty)), 0) || 1;
      case 'lib':
        return 4;
    }
    return 0;
  };
  T.konst = t => (t.c ? t : Object.assign({}, t, { c: true }));
  T.plain = t => {
    if (!t.c) return t;
    const r = Object.assign({}, t);
    delete r.c;
    return r;
  };
  T.same = (a, b) =>
    a.k === b.k && (a.k === 'ptr' ? T.same(a.to, b.to) : a.k === 'arr' ? T.same(a.of, b.of) : a.n === b.n);
  return T;
})();

AS.cpp.TOO_DEEP = ['this code has too many levels', 'Use fewer brackets in brackets, or make more and shorter lines.'];
AS.cpp.NO_SPI = ['The SPI bus is not in this simulator.', 'Use a part with an I2C bus or with normal pins.'];

AS.cpp.parse = function (tokens, libTypes, includes = []) {
  const T = AS.cpp.T,
    Err = AS.cpp.CompileError;
  let p = 0;
  const types = new Map(Object.entries(T.names));
  for (const n of Object.keys(libTypes)) types.set(n, { k: 'lib', n, lib: libTypes[n] });
  // Other type names of a library, for example KeyState. They exist only with the #include line.
  for (const l of Object.values(libTypes))
    if (l.types && includes.some(i => i.name === l.header))
      for (const [n, ty] of Object.entries(l.types)) types.set(n, ty);
  const DECL_WORDS = new Set([
    'const',
    'static',
    'volatile',
    'unsigned',
    'signed',
    'extern',
    'inline',
    'constexpr',
    'register',
    'struct',
    'enum',
    'class',
    'PROGMEM'
  ]);
  const NOT_YET = {
    template: 'templates',
    new: 'new',
    delete: 'delete',
    try: 'exceptions',
    throw: 'exceptions',
    namespace: 'namespaces',
    goto: 'goto',
    union: 'union',
    virtual: 'virtual functions',
    operator: 'operator functions',
    friend: 'friend',
    asm: 'asm',
    int64_t: 'the type int64_t',
    uint64_t: 'the type uint64_t'
  };
  const peek = (n = 0) => tokens[Math.min(p + n, tokens.length - 1)];
  const is = (v, n = 0) => {
    const t = peek(n);
    return t.v === v && (t.k === 'op' || t.k === 'id');
  };
  const next = () => tokens[p < tokens.length - 1 ? p++ : p];
  const eat = v => (is(v) ? (next(), true) : false);
  const show = t => (t.k === 'eof' ? 'end of the sketch' : t.k === 'str' ? `"${t.v}"` : `'${t.v}'`);
  const fail = (t, m, h) => {
    throw new Err(t.line, t.col, m, h);
  };
  // Very deep code uses all the memory of the stack, and the app stops. So each level has a cost, with a limit.
  // The program that the compiler makes needs the stack too, and the stack of some browsers is small.
  const MAX_DEPTH = 1000;
  const LEVEL = 10,
    STATEMENT = 3,
    LINK = 4;
  let depth = 0;
  const limit = (cost, t) => {
    if (cost > MAX_DEPTH) fail(t, ...AS.cpp.TOO_DEEP);
  };
  function inside(cost, read) {
    limit((depth += cost), peek());
    const x = read();
    depth -= cost;
    return x;
  }
  const FLAT = { levels: 0 };
  /** The deepest node in a finished part. A long sum is deep too: each + has the part before it inside. */
  function deepestOf(x) {
    if (!x || typeof x !== 'object' || x.k) return FLAT;
    if (x.t) return x;
    let most = FLAT;
    for (const part of Object.values(x)) {
      const n = deepestOf(part);
      if (n.levels > most.levels) most = n;
    }
    return most;
  }
  const COST = { paren: LEVEL, call: LEVEL, idx: LEVEL, make: LEVEL, init: LEVEL };
  const node = (t, tok, x) => {
    const n = Object.assign({ t, line: tok.line, col: tok.col, end: tok.end, levels: 0 }, x);
    if (t === 'func' || t === 'class') return n;
    const inner = deepestOf(x || null);
    n.levels = (COST[t] ?? LINK) + inner.levels;
    n.deepest = inner.deepest ?? tok;
    limit(n.levels, n.deepest);
    return n;
  };
  function unsupported(t) {
    if (t.k === 'id' && Object.prototype.hasOwnProperty.call(NOT_YET, t.v))
      fail(
        t,
        `This simulator does not support ${NOT_YET[t.v]}.`,
        'Small Arduino sketches do not need it. Write this part in a different way.'
      );
  }
  function expect(v, ctx) {
    if (is(v)) return next();
    const t = peek(),
      prev = tokens[Math.max(0, p - 1)];
    unsupported(t);
    if (v === ';')
      throw new Err(prev.line, prev.end, `expected ';' before ${show(t)}`, `Add ; at the end of line ${prev.line}.`);
    if (v === '}')
      fail(
        t,
        `expected '}' before ${show(t)}`,
        'A block starts with { but has no } at the end. Count the { and } characters.'
      );
    if (v === ')')
      throw new Err(prev.line, prev.end, `expected ')' before ${show(t)}`, `Add the missing ) on line ${prev.line}.`);
    if (v === '(' && ctx) fail(t, `expected '(' before ${show(t)}`, `Write ( after ${ctx}.`);
    fail(t, `expected '${v}' before ${show(t)}`);
  }
  function ident(what) {
    const t = peek();
    unsupported(t);
    if (t.k !== 'id') fail(t, `expected ${what || 'a name'} before ${show(t)}`);
    return next();
  }

  // --- Types ---
  function isTypeStart(n = 0) {
    const t = peek(n);
    if (t.k !== 'id') return false;
    if (DECL_WORDS.has(t.v) || t.v === 'auto') return true;
    if (!types.has(t.v)) return false;
    const a = peek(n + 1);
    if (a.k === 'op' && (a.v === '(' || a.v === '.' || a.v === '::')) return false;
    return true;
  }
  function parseType() {
    const t0 = peek();
    let c = false,
      vol = false,
      st = false,
      ext = false,
      base = null,
      sign = null,
      longs = 0,
      short = false,
      auto = false,
      flash = false; // PROGMEM: the data stay in the flash memory and use no RAM.
    for (;;) {
      const t = peek();
      if (t.k !== 'id') break;
      unsupported(t);
      if (t.v === 'PROGMEM') c = flash = true;
      else if (t.v === 'const' || t.v === 'constexpr') c = true;
      else if (t.v === 'volatile') vol = true;
      else if (t.v === 'static') st = true;
      else if (t.v === 'extern') ext = true;
      else if (t.v === 'inline' || t.v === 'register') {
        /* no effect */
      } else if (t.v === 'unsigned' || t.v === 'signed') sign = t.v;
      else if (t.v === 'long') longs++;
      else if (t.v === 'short') short = true;
      else if (t.v === 'auto') auto = true;
      else if (t.v === 'struct' || t.v === 'class' || t.v === 'enum') {
        if (base) break;
        if (peek(1).k === 'id' && types.has(peek(1).v) && !is('{', 2) && !is(':', 2)) {
          next();
          base = types.get(peek().v);
        } else break;
      } else if (!base && !longs && !short && types.has(t.v)) base = types.get(t.v);
      else if ((longs || short || sign) && t.v === 'int') base = base || T.int;
      else if (longs && t.v === 'double') {
        base = T.float;
        longs = 0;
      } else break;
      next();
    }
    if (longs > 1) fail(t0, 'This simulator does not support the type long long.', 'Use long or unsigned long.');
    let ty;
    if (auto) ty = { k: 'auto', n: 'auto' };
    else if (longs) ty = sign === 'unsigned' ? T.ulong : T.long;
    else if (short) ty = sign === 'unsigned' ? T.uint : T.int;
    else if (sign) {
      if (!base || base === T.int) ty = sign === 'unsigned' ? T.uint : T.int;
      else if (base === T.char) ty = sign === 'unsigned' ? T.byte : T.schar;
      else fail(t0, `'${sign}' does not go with type '${T.name(base)}'`);
    } else ty = base;
    if (!ty) {
      const t = peek();
      if (t.k === 'id') unknownType(t);
      fail(t, `expected a type before ${show(t)}`);
    }
    if (c) ty = T.konst(ty);
    if (flash) ty = { ...ty, flash };
    return { ty, static: st, volatile: vol, extern: ext, tok: t0 };
  }
  function unknownType(t) {
    if (/^SPI(Settings|Class|_\w+)?$/.test(t.v)) fail(t, ...AS.cpp.NO_SPI);
    const names = [...types.keys()];
    const near =
      names.find(n => n.toLowerCase() === t.v.toLowerCase()) ||
      names.find(n => n.length > 3 && AS.util.editDistance(n, t.v) === 1);
    fail(
      t,
      `'${t.v}' does not name a type`,
      near
        ? `Did you mean '${near}'? Capital letters are important.`
        : 'Check the spelling. If the name is from a library, add its #include line.'
    );
  }
  // Pointer stars, reference mark, name and array sizes.
  function declarator(ty, needName = true) {
    if (is('(') && is('*', 1))
      fail(peek(), 'This simulator does not support function pointers.', 'Call the function by its name.');
    for (let stars = 1; is('*'); stars++) {
      limit(stars * LINK, next());
      ty = T.ptr(ty);
      while (is('const') || is('volatile')) {
        if (next().v === 'const') ty = T.konst(ty);
      }
    }
    let ref = false;
    if (eat('&')) ref = true;
    let name = null,
      tok = peek();
    if (peek().k === 'id') {
      unsupported(peek());
      if (DECL_WORDS.has(peek().v)) fail(peek(), `expected a name before ${show(peek())}`);
      tok = next();
      name = tok.v;
      while (eat('PROGMEM')) ty = { ...ty, flash: true };
    } else if (needName)
      fail(
        tok,
        `expected a name before ${show(tok)}`,
        tok.k === 'num' ? 'A variable name cannot start with a digit.' : ''
      );
    const dims = [];
    while (is('[')) {
      next();
      dims.push(is(']') ? null : expr());
      limit(dims.length * LEVEL, tok);
      expect(']');
    }
    while (eat('PROGMEM')) ty = { ...ty, flash: true };
    return { ty, ref, name, dims, tok };
  }
  function initializer() {
    if (eat('=')) return is('{') ? braceList() : assign();
    if (is('{')) return braceList();
    return null;
  }
  const braceList = () => inside(LEVEL, readBraceList);
  function readBraceList() {
    const t = expect('{'),
      items = [];
    while (!is('}')) {
      if (peek().k === 'eof') expect('}');
      items.push(is('{') ? braceList() : assign());
      if (!eat(',')) break;
    }
    expect('}');
    return node('init', t, { items });
  }

  // --- Declarations ---
  function varList(spec, first, top) {
    const vars = [];
    let d = first;
    for (;;) {
      const v = {
        name: d.name,
        ty: d.ty,
        ref: d.ref,
        dims: d.dims,
        line: d.tok.line,
        col: d.tok.col,
        end: d.tok.end,
        static: spec.static,
        volatile: spec.volatile,
        extern: spec.extern,
        init: null,
        args: null
      };
      if (is('(')) {
        next();
        v.args = args(')');
      } else v.init = initializer();
      vars.push(v);
      if (!eat(',')) break;
      d = declarator(spec.ty);
    }
    if (is('(') || (peek().k === 'id' && !peek().bol && !top)) {
      /* the next expect gives the message */
    }
    expect(';');
    return node('decl', spec.tok, { vars });
  }
  function enumDecl() {
    const t = next();
    const scoped = eat('class') || eat('struct');
    const name = peek().k === 'id' ? next() : null;
    if (eat(':')) parseType();
    const ty = { k: 'enum', n: name ? name.v : 'enum', scoped };
    if (name) types.set(name.v, ty);
    expect('{');
    const items = [];
    while (!is('}')) {
      const id = ident('an enum name');
      items.push({ name: id.v, line: id.line, col: id.col, e: eat('=') ? ternary() : null });
      if (!eat(',')) break;
    }
    expect('}');
    return node('enum', t, { ty, items, name: name && name.v });
  }
  const classDecl = () => inside(LEVEL, readClass);
  function readClass() {
    const t = next();
    const name = peek().k === 'id' ? next() : null;
    const def = { name: name ? name.v : 'struct', fields: [], methods: [], ctors: [], line: t.line, levels: LEVEL };
    const ty = { k: 'cls', n: def.name, def };
    if (name) types.set(name.v, ty);
    if (is(':'))
      fail(
        peek(),
        'This simulator supports simple classes only.',
        'Remove the base class. Put its fields and functions in this class.'
      );
    if (name && eat(';')) return null;
    expect('{');
    let priv = t.v === 'class';
    while (!is('}')) {
      if (peek().k === 'eof') expect('}');
      if ((is('public') || is('private') || is('protected')) && is(':', 1)) {
        priv = next().v !== 'public';
        next();
        continue;
      }
      if (is('~')) fail(peek(), 'This simulator does not support destructors.', 'Remove this function.');
      if (eat(';')) continue;
      unsupported(peek());
      eat('explicit');
      if (is(def.name) && is('(', 1)) {
        const n = next();
        def.ctors.push(func(n, T.void, false, def, priv, true));
        continue;
      }
      if (is('enum')) {
        nested.push(enumDecl());
        expect(';');
        continue;
      }
      if (is('struct') && is('{', 2)) {
        nested.push(classDecl());
        expect(';');
        continue;
      }
      const spec = parseType();
      let d = declarator(spec.ty);
      if (is('(')) {
        def.methods.push(func(d.tok, d.ty, d.ref, def, priv, false));
        continue;
      }
      for (;;) {
        const f = {
          name: d.name,
          ty: d.ty,
          ref: d.ref,
          dims: d.dims,
          line: d.tok.line,
          col: d.tok.col,
          init: initializer(),
          priv,
          volatile: spec.volatile
        };
        if (d.ty.def === def && spec.static)
          fail(d.tok, 'static fields are not supported', 'Put this variable outside the struct or class.');
        if (d.ty.def === def && !d.ref)
          fail(d.tok, `'${def.name}' cannot contain itself`, `Use a pointer: ${def.name}* ${d.name};`);
        def.fields.push(f);
        def.levels = Math.max(def.levels, LEVEL + (d.ty.k === 'cls' ? d.ty.def.levels : 0));
        limit(def.levels, d.tok);
        if (!eat(',')) break;
        d = declarator(spec.ty);
      }
      expect(';');
    }
    expect('}');
    return node('class', t, { def, ty });
  }
  const nested = [];

  // The name is already read. The next token is '('.
  function func(nameTok, ret, ref, cls, priv, ctor) {
    if (ref) fail(nameTok, 'This simulator does not support functions that return a reference.', 'Return a value.');
    expect('(');
    const params = [];
    if (is('void') && is(')', 1)) next();
    while (!is(')')) {
      if (peek().k === 'eof') expect(')');
      const spec = parseType();
      const d = declarator(spec.ty, false);
      let ty = d.ty;
      if (d.dims.length) ty = { k: 'ptr', to: d.ty, dims: d.dims.slice(1), wasArr: true };
      params.push({ name: d.name, ty, ref: d.ref, line: d.tok.line, col: d.tok.col, def: eat('=') ? ternary() : null });
      if (!eat(',')) break;
    }
    expect(')');
    while (eat('const') || eat('override')) {
      /* no effect */
    }
    const f = node('func', nameTok, {
      name: nameTok.v,
      ret,
      params,
      body: null,
      cls: cls ? cls.name : null,
      clsDef: cls || null,
      priv: !!priv,
      ctor: !!ctor,
      inits: []
    });
    if (ctor && eat(':')) {
      do {
        const n = ident('a field name');
        const brace = is('{');
        if (brace) next();
        else expect('(');
        f.inits.push({ name: n.v, line: n.line, col: n.col, args: args(brace ? '}' : ')') });
      } while (eat(','));
    }
    if (is('{')) {
      f.body = block();
      f.endLine = tokens[p - 1].line;
    } else if (is(';')) next();
    else fail(peek(), `expected '{' before ${show(peek())}`, `The code of '${nameTok.v}' must start with {.`);
    return f;
  }

  function topLevel() {
    const items = [];
    while (peek().k !== 'eof') {
      if (eat(';')) continue;
      const t = peek();
      unsupported(t);
      if (is('using')) {
        next();
        if (is('namespace')) {
          while (!is(';') && peek().k !== 'eof') next();
          expect(';');
          continue;
        }
        const n = ident();
        expect('=');
        types.set(n.v, declarator(parseType().ty, false).ty);
        expect(';');
        continue;
      }
      if (is('typedef')) {
        next();
        if ((is('struct') || is('class')) && (is('{', 1) || is('{', 2))) {
          const c = classDecl();
          items.push(c);
          const n = ident();
          c.def.name = c.ty.n = n.v;
          types.set(n.v, c.ty);
        } else if (is('enum')) {
          const e = enumDecl();
          items.push(e);
          const n = ident();
          e.ty.n = n.v;
          types.set(n.v, e.ty);
        } else {
          const s = parseType();
          const d = declarator(s.ty);
          types.set(d.name, d.ty);
        }
        expect(';');
        continue;
      }
      if (is('enum') && (is('{', 1) || is('{', 2) || is(':', 2) || is('class', 1) || is('struct', 1))) {
        const e = enumDecl();
        items.push(e);
        if (!is(';')) items.push(varList({ ty: e.ty, tok: t }, declarator(e.ty), true));
        else expect(';');
        continue;
      }
      if ((is('struct') || is('class')) && (is('{', 1) || is('{', 2) || is(':', 2) || is(';', 2))) {
        const c = classDecl();
        while (nested.length) items.push(nested.shift());
        if (!c) continue;
        items.push(c);
        if (!is(';')) items.push(varList({ ty: c.ty, tok: t }, declarator(c.ty), true));
        else expect(';');
        continue;
      }
      // Constructor outside its class: Name::Name(...)
      if (t.k === 'id' && is('::', 1) && is(t.v, 2)) {
        const ty = types.get(t.v);
        if (!ty || ty.k !== 'cls') fail(t, `'${t.v}' has not been declared`);
        next();
        next();
        const n = next();
        items.push(func(n, T.void, false, ty.def, false, true));
        continue;
      }
      if (t.k === 'id' && !types.has(t.v) && !DECL_WORDS.has(t.v) && t.v !== 'auto') {
        const a = peek(1);
        if (
          a.v === '(' ||
          a.v === '=' ||
          a.v === '.' ||
          a.v === '[' ||
          a.v === '++' ||
          a.v === '--' ||
          ['if', 'for', 'while', 'return', 'switch'].includes(t.v)
        )
          fail(
            t,
            `'${t.v}' is outside a function`,
            'Put this line inside setup() or loop(). Check for an extra } above this line.'
          );
        unknownType(t);
      }
      if (t.k === 'op' && t.v === '}')
        fail(t, "expected declaration before '}' token", 'There is one } too many. Remove it, or add the missing {.');
      if (t.k !== 'id')
        fail(
          t,
          `expected a declaration before ${show(t)}`,
          'Code must be inside a function such as setup() or loop().'
        );
      const spec = parseType();
      let d = declarator(spec.ty);
      if (is('::')) {
        const ty = types.get(d.name);
        if (!ty || ty.k !== 'cls') fail(d.tok, `'${d.name}' has not been declared`);
        next();
        const n = ident();
        items.push(func(n, d.ty, d.ref, ty.def, false, false));
        continue;
      }
      if (is('(') && !d.dims.length) {
        const a = peek(1);
        const isFn = a.v === ')' && a.k === 'op' ? true : isTypeStart(1) && !(a.k === 'id' && is('(', 2));
        // Servo arm(); is an object with a small mistake. DateTime read(); is a function.
        if (isFn && !(a.v === ')' && spec.ty.k === 'lib' && !spec.ty.lib.copyable && !is('{', 2))) {
          items.push(func(d.tok, d.ty, d.ref, null, false, false));
          continue;
        }
      }
      items.push(varList(spec, d, true));
    }
    return items;
  }

  // --- Statements ---
  function block() {
    const t = expect('{'),
      body = [];
    while (!is('}')) {
      if (peek().k === 'eof')
        fail(t, "this '{' has no matching '}'", `Add } to close the block that starts on line ${t.line}.`);
      body.push(stmt());
    }
    const e = next();
    return node('block', t, { body, endLine: e.line });
  }
  const stmt = () => inside(STATEMENT, readStmt);
  function readStmt() {
    const t = peek();
    if (t.k === 'op') {
      if (t.v === '{') return block();
      if (t.v === ';') {
        next();
        return node('empty', t);
      }
    }
    if (t.k === 'id') {
      unsupported(t);
      switch (t.v) {
        case 'if': {
          next();
          expect('(', 'if');
          const c = expr();
          expect(')');
          if (is(';'))
            fail(
              peek(),
              "suggest braces around empty body in an 'if' statement",
              `Remove the ; after the condition on line ${t.line}. It ends the if too early.`
            );
          const a = stmt();
          let b = null;
          if (eat('else')) b = stmt();
          return node('if', t, { c, a, b });
        }
        case 'else':
          fail(
            t,
            "'else' without a previous 'if'",
            'Check the { and } characters above this line. Also look for a ; after the if condition.'
          );
        case 'while': {
          next();
          expect('(', 'while');
          const c = expr();
          expect(')');
          return node('while', t, { c, body: stmt() });
        }
        case 'do': {
          next();
          const body = stmt();
          if (!is('while')) expect('while');
          next();
          expect('(');
          const c = expr();
          expect(')');
          expect(';');
          return node('do', t, { c, body });
        }
        case 'for': {
          next();
          expect('(', 'for');
          let init = null;
          if (isTypeStart()) {
            const spec = parseType(),
              d = declarator(spec.ty);
            if (eat(':')) {
              const e = expr();
              expect(')');
              return node('rfor', t, {
                v: { name: d.name, ty: d.ty, ref: d.ref, line: d.tok.line, col: d.tok.col },
                e,
                body: stmt()
              });
            }
            init = forPart(() => varList(spec, d));
          } else if (!eat(';')) {
            init = node('expr', peek(), { e: expr() });
            forPart(() => expect(';'));
          }
          const c = is(';') ? null : expr();
          forPart(() => expect(';'));
          const inc = is(')') ? null : expr();
          expect(')');
          return node('for', t, { init, c, inc, body: stmt() });
        }
        case 'switch': {
          next();
          expect('(', 'switch');
          const e = expr();
          expect(')');
          expect('{');
          const cases = [];
          while (!is('}')) {
            if (peek().k === 'eof') expect('}');
            if (is('case') || is('default')) {
              const ct = next();
              const v = ct.v === 'case' ? ternary() : null;
              expect(':');
              cases.push({ v, body: [], line: ct.line, col: ct.col });
            } else {
              if (!cases.length)
                fail(
                  peek(),
                  "expected 'case' in this switch",
                  'Each group of lines in a switch starts with case VALUE:'
                );
              cases[cases.length - 1].body.push(stmt());
            }
          }
          next();
          return node('switch', t, { e, cases });
        }
        case 'break':
          next();
          expect(';');
          return node('break', t);
        case 'continue':
          next();
          expect(';');
          return node('continue', t);
        case 'return': {
          next();
          const e = is(';') ? null : expr();
          expect(';');
          return node('return', t, { e });
        }
        case 'case':
        case 'default':
          fail(t, `'${t.v}' label not within a switch statement`);
      }
      if (t.v === 'enum' && (is('{', 1) || is('{', 2))) {
        const e = enumDecl();
        expect(';');
        return e;
      }
      if ((t.v === 'struct' || t.v === 'class') && is('{', 2))
        fail(t, 'This simulator needs struct and class outside a function.', 'Move it above setup().');
      if (isTypeStart()) {
        const spec = parseType(),
          d = declarator(spec.ty);
        if (is('(') && (is('{', 2) || is(')', 1)))
          fail(
            d.tok,
            "a function-definition is not allowed here before '{' token",
            `Move the function '${d.name}' outside the current function. Check for a missing } above it.`
          );
        return varList(spec, d);
      }
      const a = peek(1);
      if (a.k === 'id' && !types.has(t.v)) unknownType(t);
    }
    const e = expr();
    expect(';');
    return node('expr', t, { e });
  }
  function forPart(f) {
    if (is(',') || is(')'))
      fail(
        peek(),
        `expected ';' before ${show(peek())}`,
        'A for loop has three parts with ; between them: for (int i = 0; i < 10; i++)'
      );
    return f();
  }

  // --- Expressions ---
  function args(end) {
    const a = [];
    while (!is(end)) {
      if (peek().k === 'eof') expect(end);
      a.push(is('{') ? braceList() : assign());
      if (!eat(',')) break;
    }
    expect(end);
    return a;
  }
  function expr() {
    let l = assign();
    while (is(',')) {
      const t = next();
      l = node('comma', t, { l, r: assign() });
    }
    return l;
  }
  const ASSIGN = new Set(['=', '+=', '-=', '*=', '/=', '%=', '&=', '|=', '^=', '<<=', '>>=']);
  const assign = () => inside(LEVEL, readAssign);
  function readAssign() {
    const l = ternary(),
      t = peek();
    if (t.k === 'op' && ASSIGN.has(t.v)) {
      next();
      return node('as', t, { op: t.v, l, r: is('{') ? braceList() : assign() });
    }
    return l;
  }
  function ternary() {
    const c = binary(0),
      t = peek();
    if (is('?')) {
      next();
      const a = assign();
      expect(':');
      return node('cond', t, { c, a, b: assign() });
    }
    return c;
  }
  const PREC = [
    ['||'],
    ['&&'],
    ['|'],
    ['^'],
    ['&'],
    ['==', '!='],
    ['<', '>', '<=', '>='],
    ['<<', '>>'],
    ['+', '-'],
    ['*', '/', '%']
  ];
  function binary(lv) {
    if (lv === PREC.length) return unary();
    let l = binary(lv + 1);
    for (;;) {
      const t = peek();
      if (t.k !== 'op' || !PREC[lv].includes(t.v)) return l;
      next();
      l = node('bin', t, { op: t.v, l, r: binary(lv + 1) });
    }
  }
  function castAhead() {
    // '(' type ')' expression
    if (!is('(')) return false;
    const a = peek(1);
    if (a.k !== 'id' || !(types.has(a.v) || ['unsigned', 'signed', 'const', 'struct'].includes(a.v))) return false;
    let n = 1;
    while (peek(n).k === 'id' || is('*', n) || is('&', n)) n++;
    return is(')', n);
  }
  const unary = () => inside(LINK, readUnary);
  function readUnary() {
    const t = peek();
    if (t.k === 'op') {
      if (['!', '~', '-', '+', '*', '&'].includes(t.v)) {
        next();
        return node('un', t, { op: t.v, e: unary() });
      }
      if (t.v === '++' || t.v === '--') {
        next();
        return node('pre', t, { op: t.v, e: unary() });
      }
      if (castAhead()) {
        next();
        const ty = declarator(parseType().ty, false).ty;
        expect(')');
        return node('cast', t, { ty, e: unary() });
      }
    }
    if (is('sizeof')) {
      next();
      if (castAhead()) {
        next();
        const ty = declarator(parseType().ty, false).ty;
        expect(')');
        return node('sizeof', t, { ty });
      }
      return node('sizeof', t, { e: unary() });
    }
    return postfix(primary());
  }
  function primary() {
    const t = peek();
    if (t.k === 'num') {
      next();
      return node('num', t, { v: t.num, ty: t.ty });
    }
    if (t.k === 'chr') {
      next();
      return node('num', t, { v: t.num, ty: 'char' });
    }
    if (t.k === 'str') {
      next();
      let v = t.v;
      while (peek().k === 'str') v += next().v;
      return node('str', t, { v });
    }
    if (is('(')) {
      next();
      const e = expr();
      expect(')');
      return node('paren', t, { e });
    }
    if (is('['))
      fail(t, 'This simulator does not support lambda functions.', 'Write a normal function and use its name.');
    if (t.k === 'id') {
      unsupported(t);
      if (t.v === 'true' || t.v === 'false') {
        next();
        return node('num', t, { v: t.v === 'true' ? 1 : 0, ty: 'bool' });
      }
      if (t.v === 'NULL' || t.v === 'nullptr') {
        next();
        return node('null', t);
      }
      if (t.v === 'this') {
        next();
        return node('this', t);
      }
      if (/^(static|reinterpret|const)_cast$/.test(t.v)) {
        next();
        expect('<');
        const ty = declarator(parseType().ty, false).ty;
        expect('>');
        expect('(');
        const e = expr();
        expect(')');
        return node('cast', t, { ty, e });
      }
      if ((t.v === 'unsigned' || t.v === 'signed' || types.has(t.v)) && (is('(', 1) || is('{', 1))) {
        const ty = types.get(t.v) || T.uint;
        next();
        if (is('{')) {
          next();
          return node('make', t, { ty, args: args('}') });
        }
        next();
        return node('make', t, { ty, args: args(')') });
      }
      if (['if', 'for', 'while', 'return', 'else', 'switch', 'do', 'break', 'continue', 'case'].includes(t.v))
        fail(t, `expected an expression before '${t.v}'`, 'A value is missing on this line or on the line above.');
      next();
      if (is('::')) {
        next();
        const n = ident();
        return node('scope', t, { cls: t.v, name: n.v, end: n.end });
      }
      return node('id', t, { name: t.v });
    }
    fail(
      t,
      `expected an expression before ${show(t)}`,
      t.v === ')' || t.v === ';' || t.v === '}' ? 'A value is missing before this character.' : ''
    );
  }
  function postfix(e) {
    for (;;) {
      const t = peek();
      if (is('(')) {
        next();
        e = node('call', e, { fn: e, args: args(')'), line: t.line });
      } else if (is('[')) {
        next();
        const i = expr();
        expect(']');
        e = node('idx', t, { o: e, i, col: e.col, line: e.line });
      } else if (is('.') || is('->')) {
        next();
        const n = ident('a member name');
        e = node('mem', n, { o: e, name: n.v, arrow: t.v === '->' });
      } else if (is('++') || is('--')) {
        next();
        e = node('post', t, { op: t.v, e });
      } else return e;
    }
  }

  return { items: topLevel(), types };
};
