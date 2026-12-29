// The block in the hand: a drag, or a tap on a block and then a tap on a place. The keyboard uses the same places.
import AS from '../as.js';

const NEAR = 90,
  EDGE = 40;

AS.BlockHand = class {
  constructor(view) {
    this.view = view;
    this.held = null;
    this.holes = [];
  }
  get root() {
    return this.view.canvas;
  }
  /** Takes a block and shows its places. held: { item } for a new block or { key } for a move, with shape and say. */
  take(held, how) {
    this.drop();
    const { view } = this,
      places = view.tree.places(held.shape, held.key);
    if (view.error) return false;
    if (!places.length) {
      view.say(
        held.shape === 'statement' ? 'There is no place for this block.' : 'First add a block with a free field.',
        true
      );
      return false;
    }
    this.held = held;
    view.el.classList.add('placing', 'by-' + how);
    view.el.classList.toggle('moving', !!held.key);
    this.holes = places.map(p => this.hole(p));
    view.bar();
    return true;
  }
  hole(place) {
    const { view } = this,
      words = view.tree.words(place),
      el = AS.el(
        'button',
        {
          type: 'button',
          class: 'hole' + (place.slot ? ' inslot' : ''),
          'aria-label': words,
          onclick: () => this.put(place)
        },
        AS.el('span', {}, 'Put it here')
      );
    if (place.slot)
      view.node(place.slot.key).querySelector(`:scope > .bline > [data-slot="${place.slot.name}"]`).append(el);
    else {
      const { key, name } = place.body,
        body = [...this.root.querySelectorAll('.bbody')].find(b => b.dataset.owner === key && b.dataset.body === name),
        next = [...body.children].filter(c => c.classList.contains('blk'))[place.index];
      if (next) next.before(el);
      else body.append(el);
    }
    return { place, el };
  }
  drop() {
    if (!this.held) return;
    this.held = null;
    for (const h of this.holes) h.el.remove();
    this.holes = [];
    this.view.el.classList.remove('placing', 'moving', 'by-drag', 'by-tap', 'overbin');
    this.view.bar();
  }
  put(place) {
    const { held } = this;
    this.drop();
    if (held) this.view.place(held, place);
  }
  /** The keyboard starts at the place after the selected block, or at the end of loop. */
  focusFirst() {
    const { tree, selected } = this.view,
      s = selected && tree.get(selected),
      near =
        s?.body &&
        this.holes.find(
          h => h.place.body?.key === s.body.key && h.place.body.name === s.body.name && h.place.index >= s.index
        ),
      loop = this.holes.findLast(h => h.place.body && tree.get(h.place.body.key)?.block.fixed);
    (near || loop || this.holes[0]).el.focus();
  }
  step(d) {
    const i = this.holes.findIndex(h => h.el === document.activeElement);
    this.holes[(i + d + this.holes.length) % this.holes.length].el.focus();
  }

  // ---------- A drag ----------
  /** Makes a drag start on this element. make: gives the block for the hand, or null. */
  source(el, make) {
    el.addEventListener('dragstart', e => e.preventDefault());
    el.addEventListener('pointerdown', e => {
      if (e.button || (e.target !== el && e.target.closest('input, select, .bopen, .hole, .bempty'))) return;
      const held = make(e);
      if (held) this.follow(e, held, el);
    });
    if (el.classList.contains('bcard'))
      el.addEventListener('click', e => {
        if (this.dragged) return;
        const held = make(e);
        if (this.view.target) return this.view.place(held, this.view.target);
        if (this.take(held, 'tap') && e.detail === 0) this.focusFirst();
      });
  }
  follow(e, held, el) {
    const id = e.pointerId,
      touch = e.pointerType !== 'mouse',
      gone = new AbortController(),
      on = (type, fn) => window.addEventListener(type, q => q.pointerId === id && fn(q), { signal: gone.signal });
    let ghost = null,
      timer = 0,
      last = e;
    this.dragged = false;
    const stop = () => {
      gone.abort();
      clearInterval(timer);
      ghost?.remove();
      document.body.classList.remove('dragging');
      if (this.dragged) setTimeout(() => (this.dragged = false), 0);
    };
    const start = q => {
      // A finger that moves along the list scrolls it.
      if (touch && el.classList.contains('bcard') && this.along(q.clientX - e.clientX, q.clientY - e.clientY))
        return stop();
      if (!this.take(held, 'drag')) return stop();
      this.dragged = true;
      document.body.classList.add('dragging');
      const from = held.key ? this.view.node(held.key) : el;
      ghost = from.cloneNode(true);
      ghost.classList.add('bghost');
      ghost.style.width = from.offsetWidth + 'px';
      ghost.querySelectorAll('.hole').forEach(h => h.remove());
      document.body.append(ghost);
      timer = setInterval(() => this.scroll(last), 16);
    };
    on('pointermove', q => {
      last = q;
      if (!this.dragged && Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) > 6) start(q);
      if (!ghost) return;
      ghost.style.transform = `translate(${q.clientX + 8}px, ${q.clientY - (touch ? 46 : 12)}px)`;
      this.mark(q);
    });
    on('pointerup', q => {
      stop();
      if (!ghost) return;
      const h = this.mark(q);
      if (this.view.el.classList.contains('overbin')) {
        const { key } = this.held;
        this.drop();
        this.view.remove(key);
      } else if (h) this.put(h.place);
      else this.drop();
    });
    on('pointercancel', () => {
      stop();
      if (ghost) this.drop();
    });
  }
  along(dx, dy) {
    const { list } = this.view.palette,
      flat = getComputedStyle(list).overflowX === 'auto';
    return flat ? Math.abs(dx) > Math.abs(dy) : Math.abs(dy) > Math.abs(dx);
  }
  scroll(q) {
    const r = this.root.getBoundingClientRect();
    if (q.clientX < r.left || q.clientX > r.right) return;
    const d = q.clientY < r.top + EDGE ? -9 : q.clientY > r.bottom - EDGE ? 9 : 0;
    if (d && q.clientY > r.top - EDGE && q.clientY < r.bottom + EDGE) {
      this.root.scrollTop += d;
      this.mark(q);
    }
  }
  /** Marks the nearest place, and gives it. */
  mark(q) {
    const inside = r => q.clientX >= r.left && q.clientX <= r.right && q.clientY >= r.top && q.clientY <= r.bottom,
      view = this.view;
    let best = null,
      least = NEAR;
    if (inside(this.root.getBoundingClientRect()))
      for (const h of this.holes) {
        const r = h.el.getBoundingClientRect(),
          dx = Math.max(r.left - q.clientX, 0, q.clientX - r.right),
          dy = Math.max(r.top - q.clientY, 0, q.clientY - r.bottom),
          d = dy + dx * 0.6;
        if (d < least) {
          least = d;
          best = h;
        }
      }
    for (const h of this.holes) h.el.classList.toggle('near', h === best);
    view.el.classList.toggle('overbin', !!this.held?.key && inside(view.palette.el.getBoundingClientRect()));
    return best;
  }
};
