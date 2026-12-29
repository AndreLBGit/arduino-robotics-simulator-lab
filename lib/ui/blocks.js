// The block view: the sketch as blocks beside its C++ code. The text of the editor is the only truth.
import AS from '../as.js';

// Each edit draws all blocks and fields again. With more of them, an edit needs more than 1 second.
const MOST = { blocks: 3000, fields: 6000, 'letters in the names of the fields': 2000000 };

AS.BlockView = class {
  constructor(app) {
    const E = AS.el;
    this.app = app;
    this.editor = app.editor;
    this.open = false;
    this.selected = null;
    this.target = null;
    this.faults = new Set();
    this.tree = new AS.BlockTree();
    this.draw = new AS.BlockDrawing(this);
    this.hand = new AS.BlockHand(this);
    this.palette = new AS.BlockPalette(this);
    this.canvas = E('div', { class: 'bcanvas', role: 'region', 'aria-label': 'Sketch as blocks', tabindex: '-1' });
    this.tools = E('div', { class: 'btools', role: 'toolbar', 'aria-label': 'Selected block' });
    this.back = AS.btn({ icon: 'undo', label: 'Undo', class: 'quiet', on: () => app.undo() });
    this.again = AS.btn({ icon: 'redo', label: 'Redo', class: 'quiet', on: () => app.redo() });
    this.foot = E('div', { class: 'bfoot' }, this.back, this.again, this.tools);
    this.live = E('p', { class: 'blive', role: 'status' });
    this.el = E(
      'div',
      { class: 'blocks', hidden: true },
      this.palette.el,
      this.canvas,
      this.foot,
      this.live,
      this.draw.names
    );
    app.$('editor').prepend(this.el);
    this.buttons = [
      ['blocks', 'Blocks', 'The sketch as blocks'],
      ['code', 'Code', 'The sketch as text']
    ].map(([k, text, title]) => {
      const b = E('button', { type: 'button', title, onclick: () => this.choose(k === 'blocks') }, text);
      app.viewSwitch.append(b);
      return b;
    });
    this.events();
    const query = new URLSearchParams(location.search).get('view');
    this.asked = query === 'blocks';
    if (this.asked) history.replaceState(null, '', location.pathname + location.hash);
    this.set(this.asked || (query !== 'code' && AS.store.get('view') === 'blocks'));
  }
  events() {
    const { editor, canvas, app } = this,
      select = () => this.open && this.fromCaret();
    editor
      .on('change', e => this.changed(e))
      .on('marks', () => this.safe(() => this.marks()))
      .on('bps', () => this.safe(() => this.marks()))
      .on('goto', () => {
        if (this.open && !editor.box.offsetParent) this.set(false);
      });
    editor.ta.addEventListener('click', select);
    editor.ta.addEventListener('keyup', e => /^(Arrow|Page|Home|End)/.test(e.key) && select());
    document.addEventListener(
      'keydown',
      e => {
        if (e.key !== 'Escape' || !(this.hand.held || this.target) || document.querySelector('dialog[open]')) return;
        e.preventDefault();
        e.stopPropagation();
        this.cancel();
      },
      { capture: true, signal: app.signal }
    );
    canvas.addEventListener('keydown', e => this.key(e));
    // The keys of the workbench, for example Delete, must not change the circuit from here.
    this.el.addEventListener('keydown', e => {
      const mod = e.metaKey || e.ctrlKey;
      if (mod ? /^[acdvx]$/i.test(e.key) : /^(.|Delete|Backspace|Arrow\w+)$/.test(e.key)) e.stopPropagation();
    });
    canvas.addEventListener('focusin', e => {
      const node = e.target.closest('.blk');
      if (node && !this.hand.held && node.dataset.key !== this.selected) this.select(node.dataset.key);
    });
    canvas.addEventListener('click', e => {
      if (this.hand.dragged || e.target.closest('.hole, .bempty, .bopen')) return;
      const node = e.target.closest('.blk');
      if (this.hand.held) return;
      this.select(node?.dataset.key ?? null);
      if (node && !e.target.closest('input, select')) node.focus({ preventScroll: true });
    });
    this.hand.source(canvas, e => {
      const node = e.target.closest('.blk'),
        entry = node && this.tree.get(node.dataset.key);
      // A finger on a block scrolls the sketch. The icon of the block starts a drag.
      if (!entry || entry.block.fixed || (e.pointerType !== 'mouse' && !e.target.closest('.bicon'))) return null;
      return this.held(entry);
    });
  }
  get code() {
    return this.editor.code;
  }
  /** True if the drawn blocks come from a different text. */
  get old() {
    return this.tree.code !== this.code;
  }
  node(key) {
    return this.canvas.querySelector(`.blk[data-key="${CSS.escape(key)}"]`);
  }
  held({ block }) {
    return { key: block.key, say: this.tree.say(block) };
  }

  // ---------- The view ----------
  /** A link with "?view=blocks" shows the blocks at once, also on a phone. */
  ask() {
    if (!this.asked) return;
    this.app.layout.needCode();
    this.app.setTab('code');
  }
  /** The person selects a view. The browser keeps the choice. */
  choose(open) {
    AS.store.set('view', open ? 'blocks' : 'code');
    this.set(open);
  }
  set(open) {
    const { app } = this,
      tab = app.$('tabs').children[2];
    this.hand.drop();
    this.open = open;
    this.el.hidden = !open;
    document.body.dataset.view = open ? 'blocks' : 'code';
    this.buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(open === !i)));
    tab.querySelector('span').textContent = open ? 'Blocks' : 'Code';
    if (open) {
      this.sync();
      if (AS.small()) app.dock.close(true);
    } else {
      this.editor.setPick(null);
      this.editor.measure();
      this.editor.refresh();
    }
  }
  /** The app opened a project. */
  load() {
    this.selected = this.target = null;
    if (!this.open) return;
    this.sync();
    this.canvas.scrollTop = 0;
  }
  changed({ by }) {
    if (!this.open || by === 'block') return;
    cancelAnimationFrame(this.frame);
    this.frame = requestAnimationFrame(() => {
      if (!this.open || !this.old) return;
      this.sync();
      if (document.activeElement === this.editor.ta) this.fromCaret();
    });
  }
  /** An unknown error of the blocks must not stop the app. The console gets each error one time. */
  safe(work, other) {
    try {
      return work();
    } catch (e) {
      if (!this.faults.has(String(e))) console.error(e);
      this.faults.add(String(e));
      return other;
    }
  }
  sync() {
    const done = this.safe(() => {
      const { ok, error, tops } = AS.blocks.read(this.code);
      return this.show(ok ? tops : [], ok ? null : this.wrong(error));
    }, false);
    if (done === false)
      this.show([], { title: 'The blocks cannot show this sketch.', text: 'The code and the circuit work as before.' });
  }
  /** Draws these blocks, or a message with a button to the code. */
  show(tops, error) {
    const tree = new AS.BlockTree(tops, this.code);
    const size = {
        blocks: tree.all.length,
        fields: tree.slots.size,
        'letters in the names of the fields': tree.letters
      },
      over = Object.keys(size).find(k => size[k] > MOST[k]);
    if (over) {
      const text = `It has ${size[over]} ${over}. With more than ${MOST[over]}, each change is too slow.`;
      return this.show([], { title: 'This sketch is too large for the blocks.', text });
    }
    const focus = document.activeElement?.closest?.('.blocks .blk')?.dataset.key,
      slot = document.activeElement?.matches?.('.bslot > *') && document.activeElement.parentElement.dataset.slot;
    this.hand.drop();
    this.target = null;
    this.error = error;
    this.tree = tree;
    if (!error) this.palette.own(this.code);
    this.el.classList.toggle('broken', !!error);
    this.palette.el.inert = !!error;
    this.canvas.replaceChildren(error ? this.broken(error) : this.draw.list({ key: 'top', blocks: tops }));
    this.select(this.tree.get(this.selected) ? this.selected : null, { quiet: true });
    if (focus && this.tree.get(focus)) this.focus(focus, slot);
    this.marks();
  }
  wrong({ line, col, hint, message }) {
    return {
      title: `The sketch has an error in line ${line}.`,
      text: `${hint || message} Correct it in the code. Then the blocks show again.`,
      line,
      col
    };
  }
  broken({ title, text, line, col }) {
    return AS.el(
      'div',
      { class: 'bbroken', role: 'alert' },
      AS.icon('error'),
      AS.el('strong', {}, title),
      AS.el('p', {}, text),
      AS.btn({
        text: line ? 'Show the line' : 'Show the code',
        class: 'primary',
        on: () => (line ? this.editor.goto(line, col || 1) : this.set(false))
      })
    );
  }
  openCode({ line }) {
    this.editor.goto(line);
  }

  // ---------- The selected block ----------
  select(key, { quiet } = {}) {
    const entry = key && this.tree.get(key);
    this.canvas.querySelectorAll('.blk.sel').forEach(n => {
      n.classList.remove('sel');
      n.tabIndex = -1;
      this.fields(n).forEach(f => (f.tabIndex = -1));
    });
    this.selected = entry ? key : null;
    const node = entry ? this.node(key) : this.canvas.querySelector('.blk');
    if (node) node.tabIndex = 0;
    if (entry) {
      const { line, endLine } = entry.block;
      node.classList.add('sel');
      this.fields(node).forEach(f => (f.tabIndex = 0));
      this.editor.setPick([line, endLine]);
      if (!quiet && this.editor.box.offsetParent) this.editor.reveal(line);
    } else this.editor.setPick(null);
    this.bar();
  }
  fields(node) {
    return node.querySelectorAll(':scope > .bline > .bslot > :is(input, select), :scope > .bline > .bopen');
  }
  field(slot) {
    return this.canvas.querySelector(`[data-slot="${slot}"] > :is(input, select)`);
  }
  focus(key, slot) {
    ((slot && this.field(slot)) || this.node(key))?.focus({ preventScroll: true });
  }
  reveal(key) {
    this.node(key)?.scrollIntoView({ block: 'nearest', behavior: AS.calm() ? 'instant' : 'smooth' });
  }
  /** A click on a line of the code selects its block. */
  fromCaret() {
    const e = this.tree.at(this.editor.ta.selectionStart);
    this.select(e?.block.key ?? null, { quiet: true });
    if (e) this.reveal(e.block.key);
  }
  bar() {
    const E = AS.el,
      B = AS.btn,
      { held } = this.hand,
      entry = this.selected && this.tree.get(this.selected),
      free = entry && !entry.block.fixed;
    const what = (...kids) => E('span', { class: 'bwhat' }, kids),
      small = t => E('small', {}, t),
      tool = (icon, text, key, on) => B({ icon, text, label: text, key, on });
    if (held)
      this.tools.replaceChildren(
        what(E('b', {}, held.say), small('Select a place.')),
        B({ text: 'Cancel', on: () => this.cancel() })
      );
    else if (entry)
      this.tools.replaceChildren(
        what(E('b', {}, this.tree.say(entry.block)), small(this.tree.where(entry))),
        ...(free
          ? [
              tool('tap', 'Move', 'M', e => this.move(e.detail === 0)),
              tool('copy', 'Copy', 'C', () => this.copy()),
              tool('trash', 'Delete', 'Delete', () => this.remove(this.selected))
            ]
          : [])
      );
    else
      this.tools.replaceChildren(
        what(small(AS.touch('Drag a block to the sketch, or click it and then click a place.')))
      );
  }
  cancel() {
    this.hand.drop();
    this.aim(null);
    if (this.selected) this.focus(this.selected);
    else if (!document.activeElement?.closest('.blocks'))
      this.canvas.querySelector('.blk')?.focus({ preventScroll: true });
  }

  // ---------- Edits ----------
  say(text, bad) {
    this.live.textContent = text;
    if (bad) AS.toast(text, 'bad');
  }
  engine(work) {
    return this.safe(work, { error: 'This change is not possible. Your sketch stays the same.' });
  }
  /** The key of a block is its place in the text, so an old picture must not change the text. */
  edit(make, words) {
    if (!this.old)
      return this.apply(
        this.engine(() => make(this.code)),
        words
      );
    this.sync();
    this.say('The sketch changed. Select the block again.', true);
    return false;
  }
  /** Each edit is a small change of the text. It goes the same way as typed text. */
  apply(r, words) {
    const { app, editor } = this;
    if (r.error) {
      this.say(r.error, true);
      return false;
    }
    if (r.code !== this.code) {
      app.push(app.step());
      editor.splice(r.from, r.to, r.text);
    }
    this.sync();
    // A plain value, for example a number, is not a block. Its field gets the focus.
    const plain = r.key && !this.tree.get(r.key) && this.tree.slots.get(r.key),
      entry = plain || (r.key && this.tree.get(r.key));
    if (entry) {
      const { key } = entry.block;
      this.select(key);
      this.focus(key, plain && r.key);
      this.reveal(key);
      this.say(`${words} ${this.tree.say(entry.block)}, ${this.tree.where(entry)}.`);
    } else this.say(words);
    return true;
  }
  place(held, place) {
    this.edit(
      code =>
        held.key
          ? AS.blocks.move(code, held.key, place)
          : AS.blocks.insert(code, place, held.item.make(code, place), held.item.needs(code, place)),
      held.key ? 'Moved:' : 'Added:'
    );
  }
  /** A tap on an empty place: the next new block goes there. */
  aim(place) {
    this.target = place;
    this.canvas.querySelectorAll('.bempty').forEach(n => {
      n.classList.toggle('aimed', n.parentElement.dataset.body === place?.body);
    });
    if (!place) return;
    this.say(AS.touch('Now click a new block.'));
    AS.toast(AS.touch('Now click a new block.'));
  }
  move(byKey) {
    const e = this.tree.get(this.selected);
    if (e && !e.block.fixed && this.hand.take(this.held(e), 'tap') && byKey) this.hand.focusFirst();
  }
  copy() {
    this.edit(code => AS.blocks.copy(code, this.selected), 'Copied:');
  }
  remove(key) {
    const e = this.tree.get(key);
    if (!e || e.block.fixed) return;
    const L = this.tree.all,
      next = L[L.indexOf(e) - 1]?.block.key;
    if (
      this.edit(code => AS.blocks.remove(code, key), `Removed: ${this.tree.say(e.block)}.`) &&
      next &&
      this.tree.get(next)
    ) {
      this.select(next);
      this.focus(next);
    }
  }
  setSlot(key, slot, text) {
    const block = this.tree.get(key)?.block;
    // A field of an old picture can send its value late.
    if (text === slot.text || !block || (slot !== block.note && !block.slots.includes(slot))) return;
    const r = this.old ? {} : this.engine(() => AS.blocks.set(this.code, key, slot.name, text));
    if (!r.error) {
      if (!this.edit(() => r, 'Changed:')) return;
      // A loop can become a different loop. Then its number has a new key.
      const same = this.field(slot.key) ? slot : this.tree.get(r.key)?.block.slots.find(s => s.text === text);
      this.focus(r.key ?? key, same?.key);
      return;
    }
    const field = this.field(slot.key),
      line = field.closest('.bline');
    field.value = slot.text;
    if (line.nextElementSibling?.matches('.bwhy')) line.nextElementSibling.remove();
    const why = this.why(r.error);
    why.classList.add('field');
    line.after(why);
  }
  why(text) {
    return AS.el('p', { class: 'bwhy', role: 'alert' }, AS.icon('error'), text);
  }

  // ---------- Marks: the pause, errors, stop lines and the coach ----------
  offset(line, col = 1) {
    return this.code.split('\n', line - 1).reduce((n, l) => n + l.length + 1, 0) + col - 1;
  }
  marks() {
    if (!this.open || this.error || this.old) return;
    const { editor, canvas, tree } = this,
      first = line => tree.at(this.offset(line)),
      mark = (entry, cls) => {
        const n = entry && this.node(entry.block.key);
        n?.classList.add(cls);
        return n;
      };
    canvas
      .querySelectorAll('.blk:is(.ex, .bad, .stop, .coachhere)')
      .forEach(n => n.classList.remove('ex', 'bad', 'stop', 'coachhere'));
    // The reason for a wrong value in a field stays until the next change of the sketch.
    canvas.querySelectorAll('.bwhy:not(.field)').forEach(n => n.remove());
    for (const line of editor.bps) mark(first(line), 'stop');
    for (const s of editor.spots) mark(tree.at(this.offset(s.line, s.col)), 'coachhere');
    if (editor.exec) {
      const e = first(editor.exec);
      mark(e, 'ex');
      if (e && this.shown !== editor.exec) this.reveal(e.block.key);
    }
    this.shown = editor.exec;
    for (const m of editor.marks.filter(q => q.severity === 'error' && q.line)) {
      const n = mark(tree.at(this.offset(m.line, m.col)) || first(m.line), 'bad');
      if (n && !n.querySelector(':scope > .bwhy'))
        n.querySelector(':scope > .bline').after(this.why(m.hint || m.message));
    }
  }

  // ---------- Keys ----------
  key(e) {
    const { hand, tree } = this,
      field = e.target.closest('input, select'),
      handled = fn => {
        e.preventDefault();
        e.stopPropagation();
        fn();
      };
    if (field) {
      const same = field.tagName === 'SELECT' || field.value === field.defaultValue;
      if (same && this.app.undoKey(e)) return;
      if (e.key === 'Escape')
        handled(() => {
          if (field.tagName === 'INPUT') field.value = field.defaultValue;
          this.focus(this.selected);
        });
      return;
    }
    if (hand.held) {
      const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
      if (d) handled(() => hand.step(d));
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || !e.target.classList.contains('blk')) return;
    if (this.old) return handled(() => this.sync());
    const at = tree.get(this.selected),
      go = entry => {
        if (!entry) return;
        this.select(entry.block.key);
        this.focus(entry.block.key);
        this.reveal(entry.block.key);
      },
      step = d => go(tree.all[tree.all.indexOf(at) + d]),
      act = {
        ArrowDown: () => step(1),
        ArrowUp: () => step(-1),
        ArrowLeft: () => go(at.parent),
        ArrowRight: () => go(tree.all.find(q => q.parent === at)),
        Enter: () => this.fields(e.target)[0]?.focus(),
        Escape: () => this.select(null),
        Delete: () => this.remove(this.selected),
        Backspace: () => this.remove(this.selected),
        F9: () => this.editor.toggleBp(at.block.line),
        m: () => this.move(true),
        c: () => this.copy()
      }[e.key.length === 1 ? e.key.toLowerCase() : e.key];
    if (act && at) handled(act);
    else if (e.key.length === 1) e.stopPropagation();
  }
};
