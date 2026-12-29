// The list of new blocks, with groups and a search.
import AS from '../as.js';

AS.BlockPalette = class {
  constructor(view) {
    const E = AS.el;
    this.view = view;
    this.find = E('input', {
      type: 'search',
      placeholder: 'Search blocks',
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
    const E = AS.el,
      groups = Map.groupBy(AS.blocks.catalogue, c => c.group);
    this.sections = [...groups].map(([name, items]) => {
      const cards = items.map(item => ({ item, el: this.card(item) })),
        el = E(
          'section',
          { class: 'bgroup ' + AS.blockGroup(name) },
          E('h3', {}, AS.blockIcon(name), name),
          cards.map(c => c.el)
        ),
        chip = E(
          'button',
          { type: 'button', class: AS.blockGroup(name), onclick: () => this.choose(name) },
          AS.blockIcon(name),
          name
        );
      return { name, cards, el, chip };
    });
    this.none = E('p', { class: 'dim', hidden: true });
    this.chips.append(...this.sections.map(s => s.chip));
    this.list.append(...this.sections.map(s => s.el), this.none);
    this.choose(this.sections[0].name);
  }
  card(item) {
    const b = AS.el(
      'button',
      { type: 'button', class: `bcard ${AS.blockGroup(item.group)}`, 'data-kind': item.kind, title: item.say },
      AS.blockLabel(item.label).map(t => (t.slot ? AS.el('i', {}, t.slot) : AS.el('span', {}, t)))
    );
    this.view.hand.source(b, () => ({ item, shape: item.shape, say: item.label.replace(/[[\]]/g, '') }));
    return b;
  }
  /** On a narrow panel only this group shows. */
  choose(name) {
    this.find.value = '';
    this.search();
    for (const s of this.sections) {
      s.el.classList.toggle('on', s.name === name);
      s.chip.setAttribute('aria-pressed', String(s.name === name));
    }
    this.list.scrollLeft = 0;
  }
  search() {
    const q = this.find.value.trim().toLowerCase();
    let n = 0;
    for (const s of this.sections) {
      let here = 0;
      for (const { item, el } of s.cards) {
        el.hidden = !!q && !`${item.label} ${item.say} ${item.kind} ${item.group}`.toLowerCase().includes(q);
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
