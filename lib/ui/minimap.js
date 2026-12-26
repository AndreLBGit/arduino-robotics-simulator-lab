// A small map of the work area. It shows when a part of the circuit is outside the view. Drag on it to move the view.
import AS from '../as.js';

AS.MiniMap = class {
  constructor(ws, root) {
    this.ws = ws;
    this.svg = AS.svg('svg', { 'aria-hidden': 'true' });
    this.el = AS.el('div', { class: 'minimap', hidden: true }, this.svg);
    root.append(this.el);
    const go = e => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(this.svg.getScreenCTM().inverse()),
        r = ws.svg.getBoundingClientRect();
      ws.view.x = r.width / 2 - p.x * 10 * ws.view.k;
      ws.view.y = r.height / 2 - p.y * 10 * ws.view.k;
      ws.auto = false;
      ws.applyView();
    };
    this.svg.addEventListener('pointerdown', e => {
      this.svg.setPointerCapture(e.pointerId);
      this.held = this.box; // The map does not change its scale during a drag.
      go(e);
    });
    this.svg.addEventListener('pointermove', e => this.held && go(e));
    for (const n of ['pointerup', 'pointercancel'])
      this.svg.addEventListener(n, () => {
        this.held = null;
        this.draw();
      });
  }
  /** Draws the map one time before the next picture of the page. */
  draw() {
    if (this.wait) return;
    this.wait = requestAnimationFrame(() => {
      this.wait = 0;
      this.paint();
    });
  }
  paint() {
    const ws = this.ws,
      { x, y, k } = ws.view,
      r = ws.svg.getBoundingClientRect(),
      parts = ws.app.project.parts,
      b = AS.clip.around(parts),
      v = { x: -x / k / 10, y: -y / k / 10, w: r.width / k / 10, h: r.height / k / 10 },
      inside = b.x >= v.x && b.y >= v.y && b.x + b.w <= v.x + v.w && b.y + b.h <= v.y + v.h;
    this.el.hidden = (inside && !this.held) || r.width < 520;
    if (this.el.hidden) return;
    const x0 = Math.min(b.x, v.x) - 2,
      y0 = Math.min(b.y, v.y) - 2;
    this.box = this.held || [x0, y0, Math.max(b.x + b.w, v.x + v.w) + 2 - x0, Math.max(b.y + b.h, v.y + v.h) + 2 - y0];
    this.svg.setAttribute('viewBox', this.box.join(' '));
    const rect = (q, c) =>
      `<rect class="${c}" x="${q.x}" y="${q.y}" width="${q.w}" height="${q.h}" rx=".8" vector-effect="non-scaling-stroke"/>`;
    this.svg.innerHTML =
      parts
        .map(p => [AS.geom.isSocket(p.kind) ? (p.kind === 'uno' ? 'mu' : 'mb') : 'mp', AS.clip.box(p)])
        .sort((a, c) => (a[0] === 'mp') - (c[0] === 'mp'))
        .map(([c, q]) => rect(q, c))
        .join('') + rect(v, 'mv');
  }
};
