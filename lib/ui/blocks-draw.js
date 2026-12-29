// Draws one block: its words, its slots and the blocks inside it.
import AS from '../as.js';

const ICONS = {
  pins: 'usb',
  time: 'reset',
  sound: 'sound',
  control: 'redo',
  values: 'value',
  variables: 'file',
  serial: 'print',
  parts: 'grid',
  functions: 'star',
  notes: 'note',
  code: 'tidy'
};
const size = text => `--w:${AS.util.clamp(text.length, 2, 24)}`;
const LISTS = new Set(['pin', 'choice', 'name']);

AS.blockGroup = id => 'g-' + id;
AS.blockIcon = id => AS.icon(ICONS[id] || 'grid');
AS.blockTitle = id => AS.blocks.groups.find(g => g.id === id)?.title || 'Code';

AS.BlockDrawing = class {
  constructor(view) {
    this.view = view;
    this.names = AS.el('datalist', { id: 'bnames' });
  }
  list({ key, blocks }) {
    return AS.el(
      'div',
      { class: 'bbody', 'data-body': key },
      blocks.map(b => this.block(b)),
      blocks.length || key === 'top' ? null : this.empty(key)
    );
  }
  empty(body) {
    return AS.el(
      'button',
      {
        type: 'button',
        class: 'bempty',
        tabindex: '-1',
        onclick: () => this.view.aim({ body, index: 0 })
      },
      'Put a block here'
    );
  }
  block(b) {
    const E = AS.el,
      { tree } = this.view,
      code = b.kind === 'code';
    return E(
      'div',
      {
        class: `blk ${AS.blockGroup(b.group)}${b.bodies.length ? ' holds' : ''}${b.fixed ? ' fixed' : ''}${/^(value|condition|text)$/.test(b.shape) ? ' val' : ''}`,
        'data-key': b.key,
        role: 'group',
        'aria-roledescription': 'block',
        'aria-label': `${tree.say(b)}, ${tree.where(tree.get(b.key))}`,
        tabindex: '-1'
      },
      E(
        'div',
        { class: 'bline' },
        E('span', { class: 'bicon', title: b.say }, AS.blockIcon(b.group)),
        code ? this.code(b) : this.words(b)
      ),
      b.bodies.map(body => [
        body.label ? E('div', { class: 'bline belse' }, this.label(b, body.label)) : null,
        body.note ? E('small', { class: 'bnote' }, body.note) : null,
        this.list(body)
      ]),
      b.bodies.length ? E('div', { class: 'bend' }) : null
    );
  }
  code(b) {
    const text = this.view.code.slice(b.from, b.to),
      pre = AS.el('pre', { class: 'hl bcode' });
    pre.innerHTML = AS.highlight(text);
    return [
      pre,
      AS.btn({
        icon: 'tidy',
        text: 'Open in the code',
        class: 'bopen',
        on: () => this.view.openCode(b)
      })
    ];
  }
  words(b) {
    const note = b.note && this.slot(b, b.note);
    note?.classList.add('bremark');
    return [this.label(b, b.label), note];
  }
  label(b, label) {
    return AS.blockLabel(label).map(t => {
      const s = t.slot && b.slots.find(q => q.name === t.slot);
      return s ? this.slot(b, s) : AS.el('span', {}, t.slot || t);
    });
  }
  slot(b, s) {
    return AS.el(
      'span',
      { class: `bslot s-${s.type}`, 'data-slot': s.key },
      s.block ? this.block(s.block) : s.type === 'fixed' ? AS.el('b', {}, s.text) : this.field(b, s)
    );
  }
  field(b, s) {
    const E = AS.el,
      common = {
        tabindex: '-1',
        'aria-label': s === b.note ? 'note' : this.view.tree.slotWords(b, s.key),
        onchange: e => this.view.setSlot(b.key, s, e.target.value)
      };
    if (LISTS.has(s.type) && s.options.length) {
      // A list can have each variable of the sketch, so a field gets its list when the person uses it.
      const fill = e => {
        const { value, length } = e.target;
        if (length > 1) return;
        const all = s.options.includes(value) ? s.options : [value, ...s.options];
        e.target.replaceChildren(...all.map(o => this.option(o, value)));
      };
      return E(
        'select',
        { ...common, onfocus: fill, onpointerdown: fill, onmousedown: fill },
        this.option(s.text, s.text)
      );
    }
    return E('input', {
      ...common,
      type: 'text',
      value: s.text,
      list: s.options.length ? this.names.id : null,
      autocomplete: 'off',
      autocapitalize: 'off',
      spellcheck: 'false',
      inputmode: s.type === 'number' ? 'decimal' : null,
      style: size(s.text),
      onfocus: () => this.names.replaceChildren(...s.options.map(o => E('option', { value: o }))),
      oninput: e => (e.target.style.cssText = size(e.target.value))
    });
  }
  option(value, now) {
    return AS.el('option', { value, selected: value === now }, AS.blockWord(value));
  }
};
