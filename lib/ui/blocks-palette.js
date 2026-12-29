// The list of new blocks, with groups and a search.
import AS from '../as.js';

const VALUE = /^(value|condition|text)$/;

/** Reads a new block in an empty sketch. */
function sample(item) {
  const text = item.make(''),
    needs = item.needs('').join('\n'),
    top = item.shape === 'top',
    inner = VALUE.test(item.shape) ? `Serial.print(${text});` : text,
    code = `${needs}\nvoid setup() {\n${top ? '' : inner}\n}\n${top ? inner : ''}`,
    { tops } = AS.blocks.read(code),
    tree = new AS.BlockTree(tops, code),
    entry = top ? tree.all.at(-1) : tree.all.find(e => e.parent);
  return { tree, block: VALUE.test(item.shape) ? entry?.block.slots[0].block : entry?.block };
}

AS.BlockPalette = class {
  constructor(view) {
    const E = AS.el;
    this.view = view;
    this.find = E('input', {
      type: 'search',
      placeholder: AS.small() ? 'Search' : 'Search blocks',
      'aria-label': 'Search blocks',
      oninput: () => this.search()
    });
    this.chips = E('div', { class: 'bchips', role: 'group', 'aria-label': 'Groups of blocks' });
    this.list = E('div', { class: 'blist' });
    this.el = E(
      'aside',
      { class: 'bpal', 'aria-label': 'New blocks' },
      this.find,
      this.chips,
      this.list,
      E('div', { class: 'bbin', 'aria-hidden': 'true' }, AS.icon('trash'), 'Release here to remove the block')
    );
    this.fill();
  }
  fill() {
    this.sections = AS.blocks.groups.flatMap(({ id, title }) => {
      const items = AS.blocks.catalogue.filter(c => c.group === id);
      return items.length ? this.section(id, title, items) : [];
    });
    this.none = AS.el('p', { class: 'dim', hidden: true });
    this.chips.append(...this.sections.map(s => s.chip));
    this.list.append(...this.sections.map(s => s.el), this.none);
    this.choose(this.sections[0].id);
  }
  section(id, title, items) {
    const E = AS.el,
      cards = items.map(item => ({ item, el: this.card(item) }));
    return {
      id,
      title,
      cards,
      el: E(
        'section',
        { class: 'bgroup ' + AS.blockGroup(id) },
        E('h3', {}, AS.blockIcon(id), title),
        cards.map(c => c.el)
      ),
      chip: E(
        'button',
        { type: 'button', class: AS.blockGroup(id), onclick: () => this.choose(id) },
        AS.blockIcon(id),
        title
      )
    };
  }
  /** Shows a block for each function of the sketch. */
  own(code) {
    const calls = this.view.safe(() => AS.blocks.calls(code), []),
      key = calls.map(c => c.label + c.shape).join('|'),
      s = this.sections.find(q => q.id === 'functions');
    if (key === this.calls || !s) return;
    this.calls = key;
    const old = s.cards.filter(q => q.own),
      own = calls.map((item, i) => {
        const same = old[i]?.item.label === item.label && old[i].item.shape === item.shape,
          el = same ? old[i].el : this.card(item);
        if (!same) old[i] ? old[i].el.replaceWith(el) : s.el.append(el);
        return { item, el, own: true };
      });
    old.slice(calls.length).forEach(q => q.el.remove());
    s.cards = s.cards.filter(q => !q.own).concat(own);
    this.search();
  }
  /** The label of a new block, with its start values in the fields. */
  parts(item) {
    const { block, tree } = this.view.safe(() => sample(item), {});
    return AS.blockLabel(item.label).map(t => {
      const s = t.slot && block?.slots.find(q => q.name === t.slot);
      return { field: !!t.slot, text: !s ? t.slot || t : s.block ? tree.say(s.block) : AS.blockWord(s.text) };
    });
  }
  card(item) {
    const parts = this.parts(item),
      say = parts.map(p => p.text).join(' '),
      b = AS.el(
        'button',
        {
          type: 'button',
          class: `bcard ${AS.blockGroup(item.group)}${VALUE.test(item.shape) ? ' val' : ''}`,
          'data-say': say,
          title: item.say
        },
        parts.map(p => AS.el(p.field ? 'i' : 'span', {}, p.text))
      );
    this.view.hand.source(b, () => ({ item, say }));
    return b;
  }
  /** On a narrow panel only this group shows. */
  choose(id) {
    this.find.value = '';
    this.search();
    for (const s of this.sections) {
      s.el.classList.toggle('on', s.id === id);
      s.chip.setAttribute('aria-pressed', String(s.id === id));
    }
    this.list.scrollLeft = 0;
  }
  search() {
    const q = this.find.value.trim().toLowerCase();
    let n = 0;
    for (const s of this.sections) {
      let here = 0;
      for (const { item, el } of s.cards) {
        el.hidden =
          !!q &&
          !`${item.label.replace(/[[\]]/g, '')} ${el.dataset.say} ${item.say} ${item.kind} ${s.title}`
            .toLowerCase()
            .includes(q);
        here += !el.hidden;
      }
      s.el.hidden = !here;
      n += here;
    }
    this.list.classList.toggle('found', !!q);
    this.none.hidden = !!n;
    this.none.textContent = `No block has the word ${q}.`;
  }
};
