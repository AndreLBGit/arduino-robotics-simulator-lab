// "Look it up": one place for the functions of the code and for the technical words.
import AS from '../as.js';

const entries = () => AS.lookup.all.concat(AS.words.all);
const lessonNo = id => AS.lessons.findIndex(l => l.id === id) + 1;

AS.Look = class {
  constructor(app, root) {
    this.app = app;
    const E = AS.el;
    this.inp = E('input', {
      type: 'search',
      placeholder: 'Search, for example: wait',
      'aria-label': 'Search the code guide',
      autocomplete: 'off',
      oninput: () => this.search(),
      onkeydown: e => this.key(e)
    });
    this.back = AS.btn({ icon: 'back', text: 'All', class: 'quiet', on: () => this.home() });
    this.box = E('div', { class: 'lookbody' });
    root.append(E('div', { class: 'lookbar' }, AS.icon('search'), this.inp, this.back), this.box);
    this.home();
    const ta = app.editor.ta;
    for (const t of ['click', 'keyup', 'focus']) ta.addEventListener(t, () => this.atCaret());
    ta.addEventListener('click', e => {
      if (e.altKey) this.word();
    });
    ta.addEventListener('blur', () => {
      this.caret = ta.selectionStart;
    });
  }
  // Opens the panel. entry: an entry, or undefined for the search.
  open(entry) {
    const A = this.app;
    A.layout.needCode();
    if (AS.small()) A.setTab('code');
    A.dock.show('look', true);
    if (entry) this.show(entry);
    else {
      this.home();
      this.inp.focus();
    }
  }
  home() {
    const E = AS.el,
      l = this.app.learn && this.app.learn.lesson;
    this.cur = null;
    this.inp.value = '';
    this.back.hidden = true;
    const here = l
      ? AS.lookup.all.filter(e => e.lesson === l.id).concat((l.words || []).map(AS.words.get).filter(Boolean))
      : [];
    this.box.replaceChildren();
    AS.add(
      this.box,
      here.length ? E('h3', {}, 'In this lesson') : null,
      here.length
        ? E(
            'div',
            { class: 'lookchips' },
            here.map(e => E('button', { type: 'button', class: 'term chipw', onclick: () => this.show(e) }, e.title))
          )
        : null,
      AS.lookup.groups.concat({ title: 'Words', about: 'LED, circuit, current and more', items: AS.words.all }).map(g =>
        E(
          'details',
          {},
          E('summary', {}, E('strong', {}, g.title), E('span', {}, g.about)),
          E(
            'ul',
            { class: 'looklist' },
            g.items.map(e => this.row(e))
          )
        )
      )
    );
    this.box.scrollTop = 0;
  }
  row(e) {
    const E = AS.el;
    return E(
      'li',
      {},
      E(
        'button',
        { type: 'button', onclick: () => this.show(e) },
        E(e.kind === 'word' ? 'strong' : 'code', {}, e.title),
        E('span', {}, e.say.split('. ')[0].replace(/\.$/, '') + '.')
      )
    );
  }
  search() {
    const q = this.inp.value.trim(),
      E = AS.el;
    if (!q) return this.home();
    const low = q.toLowerCase().replace(/[();]/g, '').trim(),
      hit = w => [w.word, ...w.also].some(n => n.toLowerCase().startsWith(low)),
      words = AS.words.all.filter(hit),
      code = AS.lookup.find(low || q),
      list = code.slice(0, 3).concat(words, code.slice(3)).slice(0, 30);
    this.cur = null;
    this.back.hidden = false;
    this.found = list;
    this.box.replaceChildren(
      list.length
        ? E(
            'ul',
            { class: 'looklist' },
            list.map(e => this.row(e))
          )
        : E('p', { class: 'emptymsg' }, `No entry for “${q}”. Try a shorter word.`)
    );
    this.box.scrollTop = 0;
  }
  key(e) {
    const B = [...this.box.querySelectorAll('.looklist button')];
    if (e.key === 'Enter' && this.found && this.found[0] && this.inp.value) this.show(this.found[0]);
    else if (e.key === 'ArrowDown' && B[0]) {
      e.preventDefault();
      B[0].focus();
    } else if (e.key === 'Escape') {
      e.stopPropagation();
      if (this.inp.value) this.home();
      else this.app.editor.ta.focus();
    }
  }
  show(e) {
    const E = AS.el,
      word = e.kind === 'word',
      n = lessonNo(e.lesson),
      group = word ? 'Word' : (AS.lookup.groups.find(g => g.id === e.group) || { title: 'More functions' }).title,
      sample = (code, cls = '') => {
        const p = E('pre', { class: 'hl sample ' + cls });
        p.innerHTML = AS.highlight(code);
        return p;
      },
      full = e.code && (e.pre ? e.pre + '\n\n' : '') + e.code;
    this.cur = e;
    this.back.hidden = false;
    this.box.replaceChildren();
    AS.add(
      this.box,
      E(
        'article',
        { class: 'entry' + (word ? ' word' : '') },
        E(
          'header',
          {},
          E(word ? 'strong' : 'code', {}, e.title),
          E('span', { class: 'tag' }, group),
          n ? E('span', { class: 'tag' }, `Lesson ${n}`) : null
        ),
        E('p', {}, e.say),
        e.form && !e.bad ? [E('h4', {}, 'How you write it'), sample(e.form)] : null,
        e.bad ? [E('h4', {}, 'Not like this'), sample(e.bad, 'no')] : null,
        full ? [E('h4', {}, e.bad ? 'Like this' : 'Example'), sample(full, e.bad ? 'yes' : '')] : null,
        full
          ? E(
              'div',
              { class: 'row' },
              e.at === 'all' || e.bad
                ? null
                : AS.btn({ icon: 'plus', text: 'Put it in my code', on: () => this.put(e) }),
              this.copyBtn(full)
            )
          : null
      )
    );
    this.box.scrollTop = 0;
  }
  copyBtn(text) {
    const b = AS.btn({
      icon: 'copy',
      text: 'Copy',
      class: 'quiet',
      on: async () => {
        try {
          await navigator.clipboard.writeText(text);
          b.querySelector('span').textContent = 'Copied';
        } catch {
          AS.toast('The browser does not permit a copy. Select the text and copy it.', 'bad');
        }
      }
    });
    return b;
  }

  // ---------- The word at the cursor ----------
  entryAt() {
    const ta = this.app.editor.ta,
      s = ta.value,
      i = ta.selectionStart;
    let a = i,
      b = i;
    while (a > 0 && /\w/.test(s[a - 1])) a--;
    while (b < s.length && /\w/.test(s[b])) b++;
    const w = s.slice(a, b),
      o = /(\w+)\.$/.exec(s.slice(Math.max(0, a - 40), a));
    if (!w || /^\d/.test(w) || /\/\/[^\n]*$/.test(s.slice(s.lastIndexOf('\n', i - 1) + 1, a))) return null;
    return AS.lookup.of(w, o && o[1]);
  }
  atCaret() {
    const e = this.entryAt(),
      c = this.app.wordChip;
    c.hidden = !e;
    if (e) c.querySelector('span').textContent = e.title;
  }
  word() {
    const e = this.entryAt();
    if (e) this.open(e);
  }

  // ---------- Put an example into the sketch ----------
  put(e) {
    const A = this.app,
      ed = A.editor,
      r = AS.lookup.insert(ed.code, e, this.caret);
    if (!r) {
      AS.toast('The sketch has no setup() and loop(). Correct the sketch first.', 'bad');
      return;
    }
    if (!r.places) {
      ed.flash(r.line, r.lines);
      AS.toast(`Your sketch has this code at line ${r.line}.`);
      return;
    }
    A.push(A.full());
    ed.replaceAll(r.code);
    ed.flash(r.line, r.lines);
    A.bUndo.disabled = false;
    AS.toast(
      r.places > 1 ? `Added in ${r.places} places. Undo removes them.` : `Added at line ${r.line}. Undo removes it.`
    );
  }
};

// A code word in a text. It opens its entry. A word with no entry stays plain.
AS.codeWord = (app, text) => {
  const m = /^(?:const |unsigned |volatile )*(?:(\w+)\.)?(\w+)/.exec(text),
    e = m && AS.lookup.of(m[2], m[1]);
  return e
    ? AS.el('button', { type: 'button', class: 'term code', onclick: () => app.look.open(e) }, text)
    : AS.el('code', {}, text);
};
// A normal word with a small card.
AS.wordLink = (app, w, text) => {
  const b = AS.el(
    'button',
    { type: 'button', class: 'term', 'aria-expanded': 'false', onclick: () => AS.wordCard(app, w, b) },
    text
  );
  return b;
};
AS.wordCard = (app, w, at) => {
  const old = document.querySelector('.wordcard'),
    same = old && old.at === at;
  old?.end();
  if (same) return;
  const E = AS.el,
    c = E(
      'div',
      { class: 'wordcard', role: 'status' },
      E('strong', {}, w.title),
      E('p', {}, w.say),
      E(
        'button',
        {
          type: 'button',
          class: 'link',
          onclick: () => {
            c.end();
            app.look.open(w);
          }
        },
        'More'
      )
    ),
    r = at.getBoundingClientRect(),
    out = e => {
      if (e.type === 'keydown' ? e.key === 'Escape' : !c.contains(e.target) && !at.contains(e.target)) c.end();
    };
  c.at = at;
  c.end = () => {
    c.remove();
    at.setAttribute('aria-expanded', 'false');
    document.removeEventListener('pointerdown', out, true);
    document.removeEventListener('keydown', out, true);
  };
  document.body.append(c);
  const h = c.offsetHeight,
    below = r.bottom + 8 + h < innerHeight;
  c.style.left = Math.max(10, Math.min(r.left - 12, innerWidth - c.offsetWidth - 10)) + 'px';
  c.style.top = (below ? r.bottom + 8 : r.top - h - 8) + 'px';
  at.setAttribute('aria-expanded', 'true');
  document.addEventListener('pointerdown', out, true);
  document.addEventListener('keydown', out, true);
};
AS.lookupEntries = entries;
