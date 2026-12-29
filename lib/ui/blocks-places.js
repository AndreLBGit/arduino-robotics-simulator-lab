// The blocks of a sketch as a list, the places where a block can go, and the words for each place.
import AS from '../as.js';

const FITS = { value: ['number', 'value', 'text', 'condition'], condition: ['condition', 'value'] };

AS.BlockTree = class {
  constructor(tops = []) {
    this.all = [];
    this.keys = new Map();
    this.bodies = [];
    this.body({ key: '', name: 'tops' }, tops, null);
  }
  body(at, blocks, owner) {
    const body = { ...at, blocks, owner };
    this.bodies.push(body);
    blocks.forEach((block, index) => this.add(block, { body, index, parent: owner }));
  }
  add(block, more) {
    const entry = { block, ...more };
    this.all.push(entry);
    this.keys.set(block.key, entry);
    for (const slot of block.slots) if (slot.block) this.add(slot.block, { slot, parent: entry });
    for (const b of block.bodies) this.body({ key: block.key, name: b.name }, b.blocks, entry);
  }
  get(key) {
    return this.keys.get(key) || null;
  }
  /** The smallest block at this offset of the code. */
  at(offset) {
    return this.all.reduce(
      (best, e) =>
        e.block.from <= offset &&
        offset <= e.block.to &&
        (!best || e.block.to - e.block.from <= best.block.to - best.block.from)
          ? e
          : best,
      null
    );
  }
  inside(entry, key) {
    for (let e = entry; e; e = e.parent) if (e.block.key === key) return true;
    return false;
  }
  /** Each place for a block of this shape. key: the block that moves. It cannot go into itself. */
  places(shape, key) {
    const free = e => !key || !this.inside(e, key);
    if (FITS[shape])
      return this.all.flatMap(e =>
        free(e)
          ? e.block.slots
              .filter(s => !s.fixed && FITS[shape].includes(s.type) && s.block?.key !== key)
              .map(s => ({ slot: { key: e.block.key, name: s.name } }))
          : []
      );
    const moving = key && this.get(key);
    return this.bodies
      .filter(b => (shape === 'top') === !b.owner && (!b.owner || free(b.owner)))
      .flatMap(b =>
        Array.from({ length: b.blocks.length + 1 }, (_, index) => ({
          body: { key: b.key, name: b.name },
          index
        })).filter(p => !moving || moving.body !== b || (p.index !== moving.index && p.index !== moving.index + 1))
      );
  }
  /** For a screen reader, for example "in loop, after wait 1000". */
  words(place) {
    if (place.slot) {
      const { block } = this.get(place.slot.key);
      return `${place.slot.name} of ${block.say}`;
    }
    const b = this.bodies.find(q => q.key === place.body.key && q.name === place.body.name),
      before = b.blocks[place.index - 1],
      where = !b.owner
        ? 'at the top level'
        : 'in ' +
          (b.owner.block.fixed ? b.name : b.owner.block.say) +
          (b.owner.block.bodies.length > 1 ? `, part ${b.name}` : '');
    return where + (before ? `, after ${before.say}` : b.blocks.length ? ', at the start' : '');
  }
  where(entry) {
    return entry.slot
      ? `in ${entry.parent.block.say}`
      : this.words({ body: { key: entry.body.key, name: entry.body.name }, index: entry.index });
  }
};
