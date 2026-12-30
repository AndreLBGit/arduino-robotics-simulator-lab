// The code editor: a text field with colors behind it, line numbers, breakpoints, error marks and suggestions.
import AS from '../as.js';

AS.highlight = (function () {
  const B = AS.cpp.builtins,
    KW = new Set(B.keywords),
    TY = new Set([
      'void',
      'int',
      'long',
      'float',
      'double',
      'char',
      'byte',
      'bool',
      'boolean',
      'unsigned',
      'String',
      'word',
      'const',
      'static',
      'volatile',
      'uint8_t',
      'uint16_t',
      'uint32_t',
      'int8_t',
      'int16_t',
      'int32_t',
      'size_t',
      'class',
      'struct',
      'enum',
      'public',
      'private'
    ]),
    lib = new Set(Object.keys(B.libs));
  const re =
    /(\/\*[\s\S]*?(?:\*\/|$)|\/\/[^\n]*)|("(?:\\.|[^"\\\n])*"?|'(?:\\.|[^'\\\n])*'?)|(^[ \t]*#[^\n]*)|(\b(?:0[xX][\da-fA-F]+|B[01]{2,8}|\d[\d.]*(?:[eE][+-]?\d+)?)[uUlLfF]*\b)|([A-Za-z_]\w*)/gm;
  const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  return src => {
    let o = '',
      i = 0,
      m;
    re.lastIndex = 0;
    while ((m = re.exec(src))) {
      o += esc(src.slice(i, m.index));
      const t = m[0];
      let c = m[1]
        ? 'c'
        : m[2]
          ? 's'
          : m[3]
            ? 'p'
            : m[4]
              ? 'n'
              : TY.has(t)
                ? 't'
                : KW.has(t)
                  ? 'k'
                  : B.fns[t] || lib.has(t) || t === 'setup' || t === 'loop'
                    ? 'f'
                    : B.consts[t]
                      ? 'n'
                      : '';
      o += c ? `<i class="${c}">${esc(t)}</i>` : esc(t);
      i = m.index + t.length;
    }
    return o + esc(src.slice(i));
  };
})();

AS.Editor = class extends AS.util.Emitter {
  constructor(root) {
    super();
    const E = AS.el;
    this.bps = new Set();
    this.marks = [];
    this.spots = [];
    this.exec = 0;
    this.picked = null;
    this.valid = null;
    this.last = '';
    this.at = [0, 0];
    this.gut = E('div', { class: 'gut', 'aria-hidden': 'true' });
    this.pre = E('pre', { class: 'hl', 'aria-hidden': 'true' });
    this.under = E('div', { class: 'under' });
    this.ta = E('textarea', {
      class: 'ta',
      spellcheck: 'false',
      autocapitalize: 'off',
      autocomplete: 'off',
      autocorrect: 'off',
      wrap: 'off',
      'aria-label': 'Sketch'
    });
    this.pop = E('ul', { class: 'ac', hidden: true, role: 'listbox' });
    this.doc = E('div', { class: 'edtip', hidden: true });
    this.page = E('div', { class: 'page' }, this.under, this.pre, this.ta);
    this.box = E('div', { class: 'ed' }, E('div', { class: 'edin' }, this.gut, this.page));
    root.append(this.box, this.pop, this.doc);
    const t = this.ta;
    t.addEventListener('beforeinput', () => this.mark());
    t.addEventListener('input', e => {
      this.refresh();
      this.tell('typing');
      this.suggest(e);
    });
    t.addEventListener('keydown', e => this.key(e));
    t.addEventListener('blur', () =>
      setTimeout(() => {
        this.pop.hidden = true;
      }, 150)
    );
    t.addEventListener('click', () => {
      this.pop.hidden = true;
      // A finger on a marked number selects the full number. The person types the new one at once.
      if (AS.coarse() && t.selectionStart === t.selectionEnd) {
        const c = this.caret(),
          s = this.spots.find(q => q.line === c.line && c.col >= q.col && c.col <= q.col + q.text.length);
        if (s && /^\w+$/.test(s.text)) {
          const a = t.selectionStart - (c.col - s.col);
          t.setSelectionRange(a, a + s.text.length);
        }
      }
    });
    this.box.addEventListener('scroll', () => {
      this.pop.hidden = true;
      this.doc.hidden = true;
    });
    this.gut.addEventListener('click', e => {
      const d = e.target.closest('[data-l]');
      if (d) this.toggleBp(+d.dataset.l);
    });
    t.addEventListener('mousemove', e => {
      clearTimeout(this._ht);
      this.doc.hidden = true;
      const x = e.offsetX,
        y = e.offsetY,
        cx = e.clientX,
        cy = e.clientY;
      this._ht = setTimeout(() => this.showDoc(x, y, cx, cy), 350);
    });
    t.addEventListener('mouseleave', () => {
      clearTimeout(this._ht);
      this.doc.hidden = true;
    });
    this.measure();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => this.measure());
  }
  measure() {
    const s = AS.el('span', { style: 'visibility:hidden;position:absolute' }, 'M'.repeat(100));
    this.pre.append(s);
    this.cw = s.getBoundingClientRect().width / 100 || 7.8;
    s.remove();
    this.lh = parseFloat(getComputedStyle(this.pre).lineHeight) || 20;
    this.page.style.setProperty('--lh', this.lh + 'px');
  }
  get code() {
    return this.ta.value;
  }
  get shown() {
    return !!this.box.offsetParent && getComputedStyle(this.box).visibility === 'visible';
  }
  /** Keeps the cursor from before a change. */
  mark() {
    this.at = [this.ta.selectionStart, this.ta.selectionEnd];
  }
  /** One event for each change of the text, from any source. by: typing, block or app. at: the cursor before typed text. */
  tell(by) {
    const before = this.last;
    if (before === this.code) return;
    this.last = this.code;
    this.emit('change', { before, by, at: this.at });
  }
  setCode(s) {
    this.ta.value = s;
    this.bps.clear();
    this.exec = 0;
    this.marks = [];
    this.refresh();
    this.box.scrollTop = 0;
    this.box.scrollLeft = 0;
    this.tell('app');
    this.emit('bps');
  }
  /** Puts a text of the undo list back. The view does not move. The cursor goes to its old place, or to the change. */
  putBack(s, stops, at) {
    const { scrollTop, scrollLeft } = this.box,
      old = this.code;
    let end = 0;
    while (end < Math.min(s.length, old.length) && s.at(-1 - end) === old.at(-1 - end)) end++;
    this.setCode(s);
    this.ta.setSelectionRange(...(at || [s.length - end, s.length - end]));
    this.box.scrollTop = scrollTop;
    this.box.scrollLeft = scrollLeft;
    if (stops) this.setStops(stops);
  }
  /** Changes the text between two offsets. The stop lines move with their lines, and the focus stays. */
  splice(from, to, text) {
    const stops = AS.moveStops(this.code, this.bps, from, to, text),
      { scrollTop } = this.box;
    this.ta.setRangeText(text, from, to, 'preserve');
    this.box.scrollTop = scrollTop;
    this.bps = new Set(stops);
    this.refresh();
    this.tell('block');
    this.emit('bps');
  }
  /** Sets the stop lines. */
  setStops(lines) {
    this.bps = new Set(lines);
    this.drawGutter();
    this.emit('bps');
  }
  refresh() {
    const s = this.ta.value;
    this.pre.innerHTML = AS.highlight(s) + '\n';
    const L = s.split('\n');
    this.n = L.length;
    let w = 0;
    for (const l of L) if (l.length > w) w = l.length;
    this.page.style.minWidth = `calc(${w + 4}ch + 12px)`;
    this.page.style.minHeight = this.n * this.lh + 60 + 'px';
    this.drawGutter();
    this.drawMarks();
  }
  drawGutter() {
    const err = new Map();
    for (const m of this.marks) if (!err.has(m.line) || m.severity === 'error') err.set(m.line, m.severity);
    const key = this.n + '|' + [...this.bps] + '|' + this.exec + '|' + [...err];
    if (key === this._gk) return;
    this._gk = key;
    let h = '';
    for (let i = 1; i <= this.n; i++)
      h += `<div data-l="${i}" class="${this.bps.has(i) ? 'bp ' : ''}${this.exec === i ? 'ex ' : ''}${err.has(i) ? err.get(i) : ''}" title="Click to stop here">${i}</div>`;
    this.gut.innerHTML = h;
  }
  drawMarks() {
    let h = '';
    if (this.picked)
      h += `<div class="pickl" style="top:${(this.picked[0] - 1) * this.lh}px;height:${(this.picked[1] - this.picked[0] + 1) * this.lh}px"></div>`;
    if (this.exec) h += `<div class="exl" style="top:${(this.exec - 1) * this.lh}px"></div>`;
    for (const s of this.spots)
      h += `<div class="spot" style="top:${(s.line - 1) * this.lh}px;left:${s.col - 1}ch;width:${s.text.length}ch"></div>`;
    for (const b of this.bps) h += `<div class="bpl" style="top:${(b - 1) * this.lh}px"></div>`;
    for (const m of this.marks)
      if (m.line)
        h += `<div class="sq ${m.severity === 'error' ? 'error' : 'warn'}" style="top:${m.line * this.lh - 4}px;left:${m.col - 1}ch;width:${Math.max(1, (m.endCol || m.col + 1) - m.col)}ch"></div>`;
    this.under.innerHTML = h;
  }
  setMarkers(list) {
    this.marks = list;
    this.drawGutter();
    this.drawMarks();
    this.emit('marks');
  }
  /** The places of a text in the sketch. mark: only this part of the text. all: each place, not only the first. */
  find(text, mark = text, all = false) {
    const out = [],
      code = this.code,
      off = Math.max(0, text.indexOf(mark));
    for (let i = code.indexOf(text); i >= 0; i = all ? code.indexOf(text, i + text.length) : -1) {
      const before = code.slice(0, i + off),
        nl = before.lastIndexOf('\n');
      out.push({ line: before.split('\n').length, col: before.length - nl, text: mark });
    }
    return out;
  }
  /** Puts a new text into the editor. One Undo brings the old text back. */
  replaceAll(text) {
    this.ta.focus({ preventScroll: true });
    this.ins(text, 0, this.ta.value.length);
  }
  /** Shows new lines for a short time. The cursor goes to their end. */
  flash(line, n = 1) {
    const L = this.ta.value.split('\n');
    this.goto(line + n - 1, (L[line + n - 2] || '').length + 1);
    this.reveal(line);
    const d = AS.el('div', { class: 'flash', style: `top:${(line - 1) * this.lh}px;height:${n * this.lh}px` });
    this.page.prepend(d);
    setTimeout(() => d.remove(), 1600);
  }
  /** Puts a yellow box behind these places. */
  setSpots(list) {
    const key = JSON.stringify(list);
    if (key === this._sk) return;
    this._sk = key;
    this.spots = list;
    this.drawMarks();
    this.emit('marks');
  }
  /** Marks the lines of the selected block. lines: [first, last] or null. */
  setPick(lines) {
    this.picked = lines;
    this.drawMarks();
  }
  setExec(line, scroll) {
    if (line === this.exec) return;
    this.exec = line || 0;
    this.drawGutter();
    this.drawMarks();
    this.emit('marks');
    if (line && scroll) this.reveal(line);
  }
  reveal(line) {
    const y = (line - 1) * this.lh,
      b = this.box;
    if (y < b.scrollTop + 30 || y > b.scrollTop + b.clientHeight - 60)
      b.scrollTop = Math.max(0, y - b.clientHeight / 3);
  }
  goto(line, col = 1) {
    this.emit('goto');
    const L = this.ta.value.split('\n');
    let i = 0;
    for (let k = 0; k < line - 1 && k < L.length; k++) i += L[k].length + 1;
    this.ta.focus({ preventScroll: true });
    this.ta.setSelectionRange(i + col - 1, i + col - 1);
    this.reveal(line);
  }
  toggleBp(l) {
    if (!this.bps.delete(l)) {
      if (this.valid && this.valid.size && !this.valid.has(l)) {
        const n = [...this.valid].filter(x => x > l).sort((a, b) => a - b)[0];
        if (!n) {
          AS.toast('The sketch cannot stop on this line. Select a line with code.');
          return;
        }
        l = n;
      }
      if (this.bps.has(l)) this.bps.delete(l);
      else this.bps.add(l);
    }
    this.drawGutter();
    this.drawMarks();
    this.emit('bps');
  }
  caret() {
    const s = this.ta.value.slice(0, this.ta.selectionStart),
      i = s.lastIndexOf('\n');
    return { line: s.split('\n').length, col: s.length - i };
  }

  // ---------- Keys ----------
  ins(text, from, to) {
    const t = this.ta;
    this.mark();
    if (from !== undefined) t.setSelectionRange(from, to);
    // On a phone the code can be hidden. Then a different field can have the focus.
    if (document.activeElement !== t || !document.execCommand('insertText', false, text)) {
      t.setRangeText(text, t.selectionStart, t.selectionEnd, 'end');
      t.dispatchEvent(new Event('input'));
    }
  }
  key(e) {
    const t = this.ta,
      a = t.selectionStart,
      b = t.selectionEnd,
      s = t.value,
      mod = e.metaKey || e.ctrlKey;
    if (!this.pop.hidden) {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        this.pick((this.acI + (e.key === 'ArrowDown' ? 1 : this.acL.length - 1)) % this.acL.length);
        return;
      }
      if (e.key === 'Tab' || e.key === 'Enter') {
        e.preventDefault();
        this.accept();
        return;
      }
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        this.pop.hidden = true;
        return;
      }
    }
    if (e.key === 'Escape') {
      this.leave = true;
      return;
    }
    if (e.key === 'Tab' && !mod) {
      if (this.leave) {
        this.leave = false;
        return;
      }
      e.preventDefault();
      const ls = s.lastIndexOf('\n', a - 1) + 1;
      if (a === b && !e.shiftKey) {
        this.ins(' '.repeat(2 - ((a - ls) % 2)));
        return;
      }
      const le = s.indexOf('\n', b > a && s[b - 1] === '\n' ? b - 1 : b),
        end = le < 0 ? s.length : le,
        blk = s.slice(ls, end),
        r = blk
          .split('\n')
          .map(l => (e.shiftKey ? l.replace(/^ {1,2}/, '') : l ? '  ' + l : l))
          .join('\n');
      this.ins(r, ls, end);
      if (a !== b) t.setSelectionRange(ls, ls + r.length);
      else {
        const q = Math.max(ls, a - (blk.length - r.length));
        t.setSelectionRange(q, q);
      }
      return;
    }
    this.leave = false;
    if (mod && e.key === '/') {
      e.preventDefault();
      const ls = s.lastIndexOf('\n', a - 1) + 1,
        le = s.indexOf('\n', Math.max(a, b - 1)),
        end = le < 0 ? s.length : le,
        L = s.slice(ls, end).split('\n'),
        on = L.filter(l => l.trim()).every(l => /^\s*\/\//.test(l)),
        r = L.map(l => (on ? l.replace(/^(\s*)\/\/ ?/, '$1') : l.trim() ? l.replace(/^(\s*)/, '$1// ') : l)).join('\n');
      this.ins(r, ls, end);
      t.setSelectionRange(ls, ls + r.length);
      return;
    }
    if (mod || e.altKey) return;
    if (e.key === 'Enter') {
      e.preventDefault();
      const ls = s.lastIndexOf('\n', a - 1) + 1,
        line = s.slice(ls, a),
        ind = /^\s*/.exec(line)[0],
        open = /\{\s*(\/\/.*)?$/.test(line);
      let need = false;
      if (open) {
        let d = 0;
        for (const c of s.replace(/\/\/.*|"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, ''))
          d += c === '{' ? 1 : c === '}' ? -1 : 0;
        need = d > 0;
      }
      if (open && s[b] === '}') {
        this.ins('\n' + ind + '  \n' + ind);
        const q = a + ind.length + 3;
        t.setSelectionRange(q, q);
      } else if (need) {
        this.ins('\n' + ind + '  \n' + ind + '}');
        const q = a + ind.length + 3;
        t.setSelectionRange(q, q);
      } else this.ins('\n' + ind + (open ? '  ' : ''));
      this.showCaret();
      return;
    }
    if (e.key === '}' && a === b) {
      const ls = s.lastIndexOf('\n', a - 1) + 1,
        line = s.slice(ls, a);
      if (/^ {2,}$/.test(line)) {
        e.preventDefault();
        this.ins('}', a - 2, a);
        return;
      }
    }
    if (a === b && e.key === '(' && /^[\s;),]|^$/.test(s.slice(b, b + 1))) {
      e.preventDefault();
      this.ins('()');
      t.setSelectionRange(a + 1, a + 1);
      return;
    }
    if (a === b && e.key === ')' && s[a] === ')') {
      e.preventDefault();
      t.setSelectionRange(a + 1, a + 1);
      return;
    }
    if (a === b && e.key === 'Backspace' && s.slice(a - 1, a + 1) === '()') {
      e.preventDefault();
      this.ins('', a - 1, a + 1);
    }
  }
  showCaret() {
    const c = this.caret(),
      x = (c.col - 1) * this.cw,
      b = this.box,
      w = b.clientWidth - this.gut.offsetWidth;
    this.reveal(c.line);
    if (x < b.scrollLeft) b.scrollLeft = Math.max(0, x - 40);
    else if (x > b.scrollLeft + w - 30) b.scrollLeft = x - w + 60;
  }
  // Correct indents for the full sketch.
  tidy() {
    let d = 0,
      par = 0,
      block = false;
    const out = this.ta.value
      .replace(/\t/g, '  ')
      .split('\n')
      .map(raw => {
        if (block) {
          if (raw.includes('*/')) block = false;
          return raw.replace(/\s+$/, '');
        }
        const l = raw.trim();
        if (!l) return '';
        const code = l
          .replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '""')
          .replace(/\/\/.*/, '')
          .replace(/\/\*.*?\*\//g, '');
        if (code.includes('/*')) block = true;
        const lead = /^[})\]]*/.exec(code)[0];
        let cl = 0;
        for (const c of lead) if (c === '}') cl++;
        const sw = (this._sw = this._sw || []);
        let ind = Math.max(0, d - cl),
          extra = 0;
        const isCase = /^(case\b.*|default\s*):/.test(code);
        for (const x of sw) if (ind > x) extra++;
        if (isCase) extra--;
        if (/^(public|private|protected)\s*:/.test(code)) extra = 0;
        else if (this._cls && this._cls.length) for (const x of this._cls) if (ind > x) extra += 1;
        if (/^(public|private|protected)\s*:/.test(code)) extra = 0;
        const o = '  '.repeat(Math.max(0, ind + extra + (par > 0 ? 1 : 0))) + l;
        if (/\bswitch\s*\(/.test(code)) sw.push(d);
        if (/^class\b|^struct\b/.test(code) && /\{/.test(code) && /^class/.test(code))
          (this._cls = this._cls || []).push(d);
        for (const c of code) {
          if (c === '{') d++;
          else if (c === '}') {
            d = Math.max(0, d - 1);
            if (sw[sw.length - 1] === d) sw.pop();
            if (this._cls && this._cls[this._cls.length - 1] === d) this._cls.pop();
          } else if (c === '(') par++;
          else if (c === ')') par = Math.max(0, par - 1);
        }
        return o;
      })
      .join('\n');
    this._sw = this._cls = null;
    if (out !== this.ta.value) {
      const c = this.caret(),
        top = this.box.scrollTop;
      this.ta.focus({ preventScroll: true });
      this.ins(out, 0, this.ta.value.length);
      this.goto(Math.min(c.line, this.n), 1);
      this.box.scrollTop = top;
    }
  }

  // ---------- Suggestions and help ----------
  words() {
    const B = AS.cpp.builtins;
    if (!this._w) {
      this._w = [
        ...Object.entries(B.fns).map(([n, f]) => ({ n, sig: f.sig || n + '()', doc: f.doc || '', call: true })),
        ...Object.entries(B.consts)
          .filter(([, c]) => !c.header)
          .map(([n, c]) => ({ n, sig: n, doc: c.doc || '' })),
        ...Object.entries(B.libs).map(([n, l]) => ({
          n:
            n === 'HardwareSerial'
              ? 'Serial'
              : n === 'TwoWire'
                ? 'Wire'
                : n === 'EEPROMClass'
                  ? 'EEPROM'
                  : n === 'IRrecv'
                    ? 'IrReceiver'
                    : n,
          sig: n,
          doc: l.doc || ''
        })),
        ...B.keywords.map(n => ({ n, sig: n, doc: '' }))
      ];
    }
    return this._w;
  }
  members(name) {
    // functions of an object: Serial, or a variable with a library type
    const B = AS.cpp.builtins,
      own = { Serial: 'HardwareSerial', Wire: 'TwoWire', EEPROM: 'EEPROMClass', IrReceiver: 'IRrecv' };
    let ty = own[name];
    if (!ty) {
      const m = new RegExp(`\\b(${Object.keys(B.libs).join('|')}|String)\\s+${name}\\b`).exec(this.ta.value);
      ty = m && m[1];
    }
    if (ty === 'String')
      return Object.entries(B.str).map(([n, f]) => ({ n, sig: f.sig || n + '()', doc: f.doc || '', call: true }));
    const l = ty && B.libs[ty];
    if (l)
      return [
        ...(l.print ? Object.entries(B.printDocs).map(([n, doc]) => ({ n, sig: n + '(value)', doc, call: true })) : []),
        ...Object.keys(l.fields).map(n => ({ n, sig: n, doc: 'The last message. For example: decodedIRData.command' })),
        ...Object.entries(l.m).map(([n, f]) => ({ n, sig: f.sig || n + '()', doc: f.doc || '', call: true }))
      ];
    const meta = this.meta;
    if (meta) {
      const g = meta.globals.find(q => q.name === name),
        c = g && meta.classes.find(q => g.type.replace(/[[\]\d ]/g, '') === q.name);
      if (c)
        return [
          ...c.methods.map(m => {
            const n = m.name || m;
            return { n, sig: n + '()', doc: '', call: true };
          })
        ];
    }
    return [];
  }
  suggest(e) {
    if (
      !e ||
      (e.inputType && !/insertText|deleteContentBackward/.test(e.inputType)) ||
      (e.inputType !== 'insertText' && this.pop.hidden)
    ) {
      this.pop.hidden = true;
      return;
    }
    const t = this.ta,
      a = t.selectionStart,
      s = t.value,
      before = s.slice(s.lastIndexOf('\n', a - 1) + 1, a),
      m = /(?:(\w+)(?:\[[^\]]*\])?\s*\.\s*)?([A-Za-z_]\w*)?$/.exec(before);
    if (
      /\/\//.test(before) ||
      /^\s*#/.test(before) ||
      (before.match(/"/g) || []).length % 2 ||
      (!m[1] && !m[2]) ||
      /\d\.$/.test(before)
    ) {
      this.pop.hidden = true;
      return;
    }
    const w = m[2] || '';
    let L;
    if (m[1]) L = this.members(m[1]);
    else {
      if (w.length < 2) {
        this.pop.hidden = true;
        return;
      }
      const seen = new Set(this.words().map(x => x.n)),
        own = new Set(
          s
            .slice(0, a - w.length)
            .concat(' ', s.slice(a))
            .replace(/\/\/.*|"[^"\n]*"/g, '')
            .match(/[A-Za-z_]\w{2,}/g) || []
        );
      L = [
        ...[...own].filter(n => !seen.has(n)).map(n => ({ n, sig: n, doc: 'A name in your sketch.' })),
        ...this.words()
      ];
    }
    const lw = w.toLowerCase();
    L = L.filter(x => x.n.toLowerCase().includes(lw) && x.n !== w)
      .sort(
        (x, y) =>
          (x.n.startsWith(w) ? 0 : x.n.toLowerCase().startsWith(lw) ? 1 : 2) -
            (y.n.startsWith(w) ? 0 : y.n.toLowerCase().startsWith(lw) ? 1 : 2) || x.n.length - y.n.length
      )
      .slice(0, 7);
    if (w && !L.some(x => x.n.toLowerCase().startsWith(lw))) L = [];
    const all = m[1] ? this.members(m[1]) : this.words();
    if (!L.length || all.some(x => x.n === w)) {
      this.pop.hidden = true;
      return;
    }
    this.acL = L;
    this.acW = w;
    this.pop.textContent = '';
    L.forEach((x, i) =>
      this.pop.append(
        AS.el(
          'li',
          {
            role: 'option',
            onmousedown: ev => {
              ev.preventDefault();
              this.pick(i);
              this.accept();
            }
          },
          AS.el('code', {}, x.sig),
          x.doc ? AS.el('span', {}, x.doc) : null
        )
      )
    );
    this.pick(0);
    const c = this.caret(),
      r = this.ta.getBoundingClientRect(),
      o = this.pop.parentElement.getBoundingClientRect(),
      x = r.left - o.left + (c.col - 1 - w.length) * this.cw,
      y = r.top - o.top + c.line * this.lh + 2;
    this.pop.hidden = false;
    const h = this.pop.offsetHeight;
    this.pop.style.left = Math.max(4, Math.min(x, o.width - this.pop.offsetWidth - 8)) + 'px';
    this.pop.style.top = (y + h > o.height ? y - h - this.lh - 6 : y) + 'px';
  }
  pick(i) {
    this.acI = i;
    [...this.pop.children].forEach((c, k) => c.setAttribute('aria-selected', k === i));
  }
  accept() {
    const x = this.acL[this.acI],
      t = this.ta,
      a = t.selectionStart;
    this.pop.hidden = true;
    const call = x.call && t.value[a] !== '(';
    this.ins(x.n + (call ? '()' : ''), a - this.acW.length, a);
    if (call && !/\(\s*\)/.test(x.sig)) {
      const q = t.selectionStart - 1;
      t.setSelectionRange(q, q);
    }
    this.pop.hidden = true;
  }
  showDoc(x, y, cx, cy) {
    const line = Math.floor(y / this.lh) + 1,
      col = Math.floor(x / this.cw) + 1,
      l = this.ta.value.split('\n')[line - 1];
    if (l === undefined) return;
    let title = '',
      text = '';
    const m = this.marks.find(q => q.line === line && col >= q.col && col <= Math.max(q.col + 1, q.endCol || 0));
    if (m) {
      title = m.message;
      text = m.hint || '';
    } else {
      const re = /[A-Za-z_]\w*/g;
      let w;
      while ((w = re.exec(l))) if (col > w.index && col <= w.index + w[0].length) break;
      if (!w) return;
      const o = /(\w+)\s*\.\s*$/.exec(l.slice(0, w.index)),
        d = o ? this.members(o[1]).find(q => q.n === w[0]) : this.words().find(q => q.n === w[0]);
      if (d && d.doc) {
        title = d.sig;
        text = d.doc;
      } else {
        const v = this.values && this.values(w[0]);
        if (!v) return;
        title = `${w[0]} = ${v}`;
      }
    }
    this.doc.textContent = '';
    this.doc.className = 'edtip' + (m ? ' ' + m.severity : '');
    this.doc.append(AS.el(m ? 'strong' : 'code', {}, title), text ? AS.el('span', {}, text) : '');
    this.doc.hidden = false;
    const o = this.doc.parentElement.getBoundingClientRect(),
      lx = cx - o.left,
      ly = cy - o.top;
    this.doc.style.left = Math.max(4, Math.min(lx, o.width - this.doc.offsetWidth - 8)) + 'px';
    this.doc.style.top =
      (ly + 22 + this.doc.offsetHeight > o.height ? ly - this.doc.offsetHeight - 14 : ly + 18) + 'px';
  }
};
