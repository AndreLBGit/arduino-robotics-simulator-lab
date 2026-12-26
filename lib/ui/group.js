// Many selected items on the work area: the frame, the drag, copy and paste, and the panel for them.
// ws.sel stays one item. This class has the full list when more than one item is selected.
import AS from '../as.js';

let clip = null; // The copied items. They stay when another project opens.

AS.Group = class {
  constructor(ws) {
    this.ws = ws;
    this.parts = new Set();
    this.wires = new Set();
  }
  get many() {
    return this.parts.size + this.wires.size > 1;
  }
  /** The selected items: { parts, wires }. It works for one item too. */
  get sel() {
    const s = this.ws.sel || {};
    return this.many
      ? { parts: [...this.parts], wires: [...this.wires] }
      : { parts: s.part ? [s.part] : [], wires: s.wire ? [s.wire] : [] };
  }
  clear() {
    this.parts.clear();
    this.wires.clear();
  }
  /** Selects these items. The last one is the main item. */
  set({ parts, wires }) {
    const ws = this.ws,
      all = [...wires.map(wire => ({ wire })), ...parts.map(part => ({ part }))],
      main = all[all.length - 1] || null;
    if (all.length < 2) {
      ws.select(main);
      return;
    }
    this.parts = new Set(parts);
    this.wires = new Set(wires);
    ws.sel = main;
    ws.drawSel();
    ws.app.onSelect(main);
  }
  /** Adds an item to the selection, or removes it. */
  toggle({ part, wire }) {
    const s = this.sel,
      flip = (list, id) => (!id ? list : list.includes(id) ? list.filter(x => x !== id) : [...list, id]);
    this.set({ parts: flip(s.parts, part), wires: flip(s.wires, wire) });
  }
  all() {
    const P = this.ws.app.project;
    this.set({ parts: P.parts.map(p => p.id), wires: P.wires.map(w => w.id) });
  }
  /** Forgets the items that are not in the project now. */
  prune() {
    if (!this.many) return;
    const P = this.ws.app.project,
      has = (list, id) => list.some(q => q.id === id),
      n = this.parts.size + this.wires.size,
      s = {
        parts: [...this.parts].filter(id => has(P.parts, id)),
        wires: [...this.wires].filter(id => has(P.wires, id))
      };
    if (s.parts.length + s.wires.length === n) return;
    this.clear();
    this.ws.sel = null;
    this.set(s);
    if (!this.ws.sel) this.ws.app.onSelect(null);
  }
  draw() {
    const ws = this.ws;
    let h = '';
    for (const id of this.parts) {
      const p = ws.app.project.parts.find(q => q.id === id);
      if (p) h += ws.selBox(p, 'many');
    }
    for (const id of this.wires) ws.wireEls.get(id)?.g.classList.add('sel');
    return h;
  }

  // ---------- Frame ----------
  frame(M, g) {
    if (!M.box) this.ws.g.append((M.box = AS.svg('rect', { class: 'frame' })));
    const x = Math.min(M.g.x, g.x),
      y = Math.min(M.g.y, g.y);
    M.r = { x, y, w: Math.abs(M.g.x - g.x), h: Math.abs(M.g.y - g.y) };
    for (const [k, v] of [
      ['x', x],
      ['y', y],
      ['width', M.r.w],
      ['height', M.r.h]
    ])
      M.box.setAttribute(k, v * 10);
  }
  endFrame(M) {
    M.box?.remove();
    if (!M.r) return;
    const f = AS.clip.inFrame(this.ws.app.project, M.r),
      s = M.add ? this.sel : { parts: [], wires: [] },
      join = (a, b) => [...new Set([...a, ...b])];
    this.set({ parts: join(s.parts, f.parts), wires: join(s.wires, f.wires) });
  }

  // ---------- Drag ----------
  begin(M) {
    const ws = this.ws,
      P = ws.app.project,
      g = AS.clip.group(P, this.sel);
    M.sel = this.sel;
    M.orig = ws.app.snapshot();
    M.find = AS.clip.mover(P, M.sel);
    M.at = g.parts.map(p => ({ p, x: p.x, y: p.y }));
    M.vias = g.wires.map(w => ({ w, via: w.via }));
    ws.lift = { ends: new Set(AS.clip.outside(P, g).map(e => e.w.id + e.k)), x: 0, y: 0 };
    ws.coachDrag({ none: true });
    for (const a of M.at) ws.views.get(a.p.id).g.classList.add('lift');
    document.body.classList.add('dragging');
  }
  drag(M, g, e) {
    const ws = this.ws,
      dx = g.x - M.g.x,
      dy = g.y - M.g.y;
    M.trash = ws.overTray(e);
    document.body.classList.toggle('trash', M.trash);
    M.land = M.trash ? null : M.find(dx, dy, 2);
    Object.assign(ws.lift, { x: dx, y: dy });
    this.put(M, dx, dy);
    for (const a of M.at) {
      const v = ws.views.get(a.p.id).g;
      ws.placeView(a.p);
      v.classList.toggle('bad', !M.land && !M.trash);
    }
    ws.drawWires();
    ws.drawSel();
    ws.marks(M.land && M.land.at);
  }
  put(M, dx, dy) {
    for (const a of M.at) {
      a.p.x = a.x + dx;
      a.p.y = a.y + dy;
    }
    for (const v of M.vias) v.w.via = v.via.map(c => [c[0] + dx, c[1] + dy]);
  }
  dropped(M) {
    const ws = this.ws;
    ws.lift = null;
    for (const a of M.at) ws.views.get(a.p.id)?.g.classList.remove('lift', 'bad');
    document.body.classList.remove('dragging', 'trash');
    ws.marks(null);
    ws.coachDrag(null);
  }
  end(M) {
    const ws = this.ws,
      f = M.land;
    this.dropped(M);
    this.put(M, 0, 0);
    if (M.trash) {
      this.remove();
      AS.toast('The items are removed. Undo brings them here again.');
      return;
    }
    if (f) AS.clip.move(ws.app.project, M.sel, f.dx, f.dy);
    else AS.toast('The items do not fit here. All legs need free holes.');
    ws.app.commit(M.orig);
    if (f) ws.pop(f.at);
  }
  /** Moves the items one hole, or to the next place where they fit. */
  nudge(x, y) {
    const app = this.ws.app,
      find = AS.clip.mover(app.project, this.sel);
    for (let n = 1; n < 30; n++) {
      const f = find(x * n, y * n);
      if (!f) continue;
      const s = app.snapshot();
      AS.clip.move(app.project, this.sel, f.dx, f.dy);
      app.commit(s);
      return;
    }
  }

  // ---------- Copy, paste and remove ----------
  copy() {
    const c = AS.clip.copy(this.ws.app.project, this.sel);
    if (!c) {
      AS.toast(this.ws.sel ? 'You cannot copy the Uno. A project has only one.' : 'Select a part first.');
      return false;
    }
    clip = c;
    AS.toast(`Copied. Press ${AS.mac ? '⌘' : 'Ctrl'} V to paste.`);
    return true;
  }
  cut() {
    if (this.copy()) this.remove();
  }
  duplicate() {
    const c = AS.clip.copy(this.ws.app.project, this.sel);
    if (c) this.add(c, 0, 0);
    else if (this.ws.sel) AS.toast('You cannot copy the Uno. A project has only one.');
  }
  /** Pastes near the pointer, or near the original if the pointer is not over the work area. */
  paste() {
    if (!clip) {
      AS.toast('Copy a part first.');
      return;
    }
    const g = this.ws.at;
    if (!g || !clip.parts.length) return this.add(clip, 0, 0);
    const b = AS.clip.around(clip.parts);
    this.add(clip, g.x - b.x - b.w / 2, g.y - b.y - b.h / 2);
  }
  add(c, x, y) {
    const ws = this.ws,
      P = ws.app.project,
      s = ws.app.snapshot(),
      n = AS.clip.paste(P, c, x, y);
    if (!n) {
      AS.toast('There is no space for these items.');
      return;
    }
    ws.app.commit(s);
    this.set(n);
    const L = P.parts.filter(p => n.parts.includes(p.id));
    if (L.length) ws.show(AS.clip.around(L));
    ws.pop(L.filter(p => !AS.geom.isSocket(p.kind)).flatMap(p => AS.geom.pinsOf(p)));
  }
  remove() {
    const app = this.ws.app,
      P = app.project,
      s = app.snapshot(),
      { parts, wires } = this.sel,
      gone = new Set(parts.filter(id => P.parts.find(p => p.id === id)?.kind !== 'uno'));
    if (!gone.size && !wires.length) {
      AS.toast('The project needs the Arduino Uno.');
      return;
    }
    P.parts = P.parts.filter(p => !gone.has(p.id));
    P.wires = P.wires.filter(w => !wires.includes(w.id) && !gone.has(w.a.part) && !gone.has(w.b.part));
    this.ws.select(null);
    app.commit(s);
  }

  /** The content of the side panel for many items. */
  panel() {
    const E = AS.el,
      B = AS.btn,
      m = AS.mac ? '⌘ ' : 'Ctrl ',
      count = (n, s) => (n ? `${n} ${s}${n === 1 ? '' : 's'}` : null),
      n = this.parts.size + this.wires.size;
    return [
      E(
        'header',
        {},
        E('strong', {}, `${n} items`),
        B({ icon: 'close', label: 'Close', on: () => this.ws.select(null) })
      ),
      E('p', {}, [count(this.parts.size, 'part'), count(this.wires.size, 'wire')].filter(Boolean).join(' and ')),
      E(
        'div',
        { class: 'row' },
        B({ icon: 'copy', text: 'Duplicate', key: m + 'D', on: () => this.duplicate() }),
        B({ icon: 'trash', text: 'Delete', on: () => this.remove() })
      ),
      E('p', { class: 'dim' }, 'Drag one of the items to move all of them.')
    ];
  }
};
