// The blocks of a sketch as a list, and the words for each block and each place.
import AS from '../as.js';

const SPOKEN = { '&&': 'and', '||': 'or' };
const LETTERS = 200;
const cut = text => (text.length > LETTERS ? text.slice(0, LETTERS) + '…' : text);

/** The parts of a label: text, or the name of a slot. */
AS.blockLabel = label =>
  label.split(/(\[[^\]]+\])/).flatMap(t => (!t.trim() ? [] : t[0] === '[' ? { slot: t.slice(1, -1) } : t.trim()));
AS.blockWord = text => SPOKEN[text] || text;

AS.BlockTree = class {
  constructor(tops = [], code = '') {
    this.code = code;
    this.all = [];
    this.keys = new Map();
    this.bodies = new Map();
    this.slots = new Map();
    this.fields = new Map();
    this.said = new Map();
    this.letters = 0;
    this.body({ key: 'top', label: '', blocks: tops }, null);
  }
  body(body, owner) {
    this.bodies.set(body.key, { ...body, owner });
    body.blocks.forEach((block, index) => this.add(block, { body: body.key, index, parent: owner }));
  }
  add(block, more) {
    const entry = { block, ...more };
    this.all.push(entry);
    this.keys.set(block.key, entry);
    if (block.note) this.fields.set(block.note.key, block.note);
    for (const slot of block.slots) {
      this.slots.set(slot.key, entry);
      this.fields.set(slot.key, slot);
      this.letters += slot.name.length;
      if (slot.block) this.add(slot.block, { slot, parent: entry });
    }
    for (const b of block.bodies) this.body(b, entry);
  }
  get(key) {
    return this.keys.get(key) || null;
  }
  /** The smallest block at this offset of the code. Spaces before a block belong to it. */
  at(offset) {
    while (/[ \t]/.test(this.code[offset] || '')) offset++;
    let best = null;
    for (const e of this.all) {
      const { from, to } = e.block;
      if (from <= offset && offset <= to && (!best || to - from <= best.block.to - best.block.from)) best = e;
    }
    return best;
  }
  /** The words of a block with its values, for example "wait 1000 milliseconds". */
  say(block) {
    if (!this.said.has(block)) this.said.set(block, this.phrase(block, block.label));
    return this.said.get(block);
  }
  phrase(block, label) {
    if (block.kind === 'code') return `code ${this.code.slice(block.from, block.to).split('\n')[0].slice(0, 40)}`;
    const words = AS.blockLabel(label).map(t => {
      const s = t.slot && block.slots.find(q => q.name === t.slot);
      return s ? (s.block ? this.say(s.block) : AS.blockWord(s.text)) : t.slot ? '' : t;
    });
    return cut(words.join(' '));
  }
  /** For a screen reader, for example "in loop, after wait 1000 milliseconds". */
  words(place) {
    if (place.slot) return this.slotWords(this.slots.get(place.slot).block, this.fields.get(place.slot));
    const b = this.bodies.get(place.body),
      before = b.blocks[place.index - 1],
      owner = b.owner?.block,
      where = !owner
        ? 'at the top of the sketch'
        : `in ${owner.fixed ? owner.kind : this.say(owner)}${b.label ? `, ${this.phrase(owner, b.label)}` : ''}`;
    return where + (before ? `, after ${this.say(before)}` : b.blocks.length ? ', at the start' : '');
  }
  slotWords(block, slot) {
    return `${cut(slot.name)} in ${this.say(block)}`;
  }
  where(entry) {
    return entry.slot ? `in ${this.say(entry.parent.block)}` : this.words(entry);
  }
};
