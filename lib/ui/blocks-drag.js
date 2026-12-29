// The block in the hand: a drag, or a tap on a block and then a tap on a place. The keyboard uses the same places.
import AS from '../as.js';

const NEAR = 90,
  EDGE = 40,
  BACK = 10;

AS.BlockHand = class {
  constructor(view) {
    this.view = view;
    this.held = null;
    this.holes = [];
    this.halt = null;
  }
  get root() {
    return this.view.canvas;
  }
  /** Takes a block and shows its places. held: { item } for a new block or { key } for a move, with say. */
  take(held, how) {
    const { view } = this;
    this.drop();
    if (view.old) {
      view.sync();
      if (held.key) return false;
    }
    const places = view.error
      ? []
      : view.safe(() => AS.blocks.places(view.code, held.item || view.tree.get(held.key).block, held.key), []);
    if (!places.length) {
      view.say('The sketch has no place for this block now.', true);
      return false;
    }
    // A click that ends the work in a field can change the words of the block.
    this.held = held = held.key ? view.held(view.tree.get(held.key)) : held;
    view.el.classList.add('placing', 'by-' + how);
    view.el.classList.toggle('moving', !!held.key);
    const lists = this.lists();
    this.holes = places.map(p => this.hole(p, lists));
    view.bar();
    return true;
  }
  /** The elements of all fields and lists of blocks, by their keys. */
  lists() {
    const all = (name, value) =>
      new Map([...this.root.querySelectorAll(`[data-${name}]`)].map(n => [n.dataset[name], value(n)]));
    return {
      slots: all('slot', n => n),
      bodies: all('body', el => ({ el, blocks: [...el.children].filter(c => c.classList.contains('blk')) }))
    };
  }
  hole(place, { slots, bodies }) {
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
    if (place.slot) slots.get(place.slot).prepend(el);
    else {
      const body = bodies.get(place.body),
        next = body.blocks[place.index];
      if (next) next.before(el);
      else body.el.append(el);
    }
    return { place, el };
  }
  drop() {
    this.halt?.();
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
      near = s?.body && this.holes.find(h => h.place.body === s.body && h.place.index >= s.index),
      loop = this.holes.findLast(h => h.place.body && tree.bodies.get(h.place.body).owner?.block.fixed);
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
      last = e,
      top = e.clientY,
      bottom = e.clientY;
    this.dragged = false;
    const halt = () => {
      this.halt = null;
      clearInterval(timer);
      ghost?.remove();
      ghost = null;
      document.body.classList.remove('dragging');
    };
    const stop = () => {
      gone.abort();
      halt();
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
      this.halt = halt;
      timer = setInterval(() => this.scroll(last, last.clientY - top, bottom - last.clientY), 16);
    };
    on('pointermove', q => {
      last = q;
      top = Math.min(top, q.clientY);
      bottom = Math.max(bottom, q.clientY);
      if (!this.dragged && Math.hypot(q.clientX - e.clientX, q.clientY - e.clientY) > 6) start(q);
      if (!ghost) return;
      ghost.style.transform = `translate(${q.clientX + 8}px, ${q.clientY - (touch ? 46 : 12)}px)`;
      this.mark(q);
    });
    on('pointerup', q => {
      const live = !!ghost;
      stop();
      if (!live) return;
      const h = this.mark(q);
      if (this.view.el.classList.contains('overbin')) {
        const { key } = this.held;
        this.drop();
        this.view.remove(key);
      } else if (h) this.put(h.place);
      else this.drop();
    });
    on('pointercancel', () => {
      const live = !!ghost;
      stop();
      if (live) this.drop();
    });
  }
  along(dx, dy) {
    const { list } = this.view.palette,
      flat = getComputedStyle(list).overflowX === 'auto';
    return flat ? Math.abs(dx) > Math.abs(dy) : Math.abs(dy) > Math.abs(dx);
  }
  /** Scrolls at an edge, but only if the pointer moved to this edge. down, up: the way from the highest and the lowest point. */
  scroll(q, down, up) {
    const r = this.root.getBoundingClientRect();
    if (q.clientX < r.left || q.clientX > r.right) return;
    const d = q.clientY < r.top + EDGE && up > BACK ? -9 : q.clientY > r.bottom - EDGE && down > BACK ? 9 : 0;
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
        // Equal: the inner place comes after the outer place.
        if (d <= least) {
          least = d;
          best = h;
        }
      }
    for (const h of this.holes) h.el.classList.toggle('near', h === best);
    view.el.classList.toggle('overbin', !!this.held?.key && inside(view.palette.el.getBoundingClientRect()));
    return best;
  }
};
