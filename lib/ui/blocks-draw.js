// Draws one block: its words, its slots and the blocks inside it.
import AS from '../as.js';

const ICONS = {
  Pins: 'usb',
  Time: 'reset',
  Sound: 'sound',
  Control: 'redo',
  Values: 'plus',
  Variables: 'file',
  Serial: 'print',
  Parts: 'grid',
  'Own functions': 'star',
  Notes: 'note',
  Code: 'tidy'
};
const LISTS = new Set(['pin', 'choice', 'name']);

AS.blockGroup = group =>
  'g-' +
  String(group || 'Code')
    .toLowerCase()
    .replace(/\W+/g, '-');
AS.blockIcon = group => AS.icon(ICONS[group] || 'grid');
/** The parts of a label: text, or the name of a slot. */
AS.blockLabel = label =>
  label.split(/(\[[^\]]+\])/).flatMap(t => (!t.trim() ? [] : t[0] === '[' ? { slot: t.slice(1, -1) } : t.trim()));

AS.BlockDrawing = class {
  constructor(view) {
    this.view = view;
  }
  list(blocks, at) {
    return AS.el(
      'div',
      { class: 'bbody', 'data-owner': at.key, 'data-body': at.name },
      blocks.map(b => this.block(b)),
      blocks.length || !at.key ? null : this.empty(at)
    );
  }
  empty(at) {
    return AS.el(
      'button',
      {
        type: 'button',
        class: 'bempty',
        tabindex: '-1',
        onclick: () => this.view.aim({ body: { key: at.key, name: at.name }, index: 0 })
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
        class: `blk ${AS.blockGroup(b.group)}${b.bodies.length ? ' holds' : ''}${b.fixed ? ' fixed' : ''}${b.shape === 'value' || b.shape === 'condition' ? ' val' : ''}`,
        'data-key': b.key,
        role: 'group',
        'aria-roledescription': 'block',
        tabindex: '-1'
      },
      E(
        'div',
        { class: 'bline' },
        E('span', { class: 'bicon', title: b.group || 'Code' }, AS.blockIcon(b.group)),
        code ? this.code(b) : this.words(b)
      ),
      b.bodies.map((body, i) => [
        i ? E('div', { class: 'bline belse' }, body.label || body.name) : null,
        this.list(body.blocks, { key: b.key, name: body.name })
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
    const left = new Map(b.slots.map(s => [s.name, s])),
      out = AS.blockLabel(b.label).map(t => {
        if (!t.slot) return AS.el('span', {}, t);
        const s = left.get(t.slot);
        left.delete(t.slot);
        return s ? this.slot(b, s) : null;
      });
    return [...out, ...[...left.values()].map(s => this.slot(b, s))];
  }
  slot(b, s) {
    return AS.el(
      'span',
      { class: `bslot s-${s.type}`, 'data-slot': s.name },
      s.block ? this.block(s.block) : s.fixed ? AS.el('b', {}, s.text) : this.field(b, s)
    );
  }
  field(b, s) {
    const E = AS.el,
      options = (s.options || []).map(o => (typeof o === 'object' ? o : { value: String(o), label: String(o) })),
      common = {
        tabindex: '-1',
        'aria-label': `${s.name}, ${b.say}`,
        onchange: e => this.view.setSlot(b.key, s, e.target.value)
      };
    if (LISTS.has(s.type) && options.length) {
      if (!options.some(o => o.value === s.text)) options.unshift({ value: s.text, label: s.text });
      return E(
        'select',
        common,
        options.map(o => E('option', { value: o.value, selected: o.value === s.text }, o.label ?? o.value))
      );
    }
    const list = options.length ? `names-${b.key}-${s.name}` : null;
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
        style: `width:${AS.util.clamp(s.text.length + 2, 4, 26)}ch`,
        oninput: e => (e.target.style.width = AS.util.clamp(e.target.value.length + 2, 4, 26) + 'ch')
      }),
      list
        ? E(
            'datalist',
            { id: list },
            options.map(o => E('option', { value: o.value }, o.label ?? o.value))
          )
        : null
    ];
  }
};
