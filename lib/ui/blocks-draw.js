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
      code = b.kind === 'code';
    return E(
      'div',
      {
        class: `blk ${AS.blockGroup(b.group)}${b.bodies.length ? ' holds' : ''}${b.fixed ? ' fixed' : ''}${/^(value|condition|text)$/.test(b.shape) ? ' val' : ''}`,
        'data-key': b.key,
        role: 'group',
        'aria-roledescription': 'block',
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
      options = [...s.options],
      common = {
        tabindex: '-1',
        'aria-label': s === b.note ? 'note' : this.view.tree.slotWords(b, s.key),
        onchange: e => this.view.setSlot(b.key, s, e.target.value)
      };
    if (LISTS.has(s.type) && options.length) {
      if (!options.includes(s.text)) options.unshift(s.text);
      return E(
        'select',
        common,
        options.map(o => E('option', { value: o, selected: o === s.text }, AS.blockWord(o)))
      );
    }
    const list = options.length ? `names-${s.key}` : null;
    return [
      E('input', {
        ...common,
        type: 'text',
        value: s.text,
        list,
        autocomplete: 'off',
        autocapitalize: 'off',
        spellcheck: 'false',
        inputmode: s.type === 'number' ? 'decimal' : null,
        style: size(s.text),
        oninput: e => (e.target.style.cssText = size(e.target.value))
      }),
      list
        ? E(
            'datalist',
            { id: list },
            options.map(o => E('option', { value: o }))
          )
        : null
    ];
  }
};
