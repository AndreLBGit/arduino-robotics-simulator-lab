// The four layouts of the workbench. On a small screen the tabs at the bottom replace them.
import AS from '../as.js';

const ALL = (AS.LAYOUTS = [
  ['learn', 'Learn', 'book', 'Lessons, circuit and code'],
  ['build', 'Build', 'wire', 'Parts, circuit and code'],
  ['code', 'Code', 'tidy', 'More space for the code'],
  ['canvas', 'Canvas', 'fit', 'Only the parts and the circuit']
]);

AS.Layout = class {
  constructor(app) {
    this.app = app;
    this.wide = matchMedia('(min-width: 901px)');
    this.wide.addEventListener('change', () => this.apply(), { signal: app.signal });
    this.el = AS.el(
      'div',
      { class: 'seg', role: 'group', 'aria-label': 'Layout' },
      ALL.map(([k, text, icon, title]) =>
        AS.el(
          'button',
          { type: 'button', title, 'aria-label': text, onclick: () => this.set(k) },
          AS.icon(icon),
          AS.el('span', {}, text)
        )
      )
    );
  }
  /** The last layout that was not "learn". */
  get last() {
    const k = AS.store.get('layout');
    return ALL.some(l => l[0] === k) && k !== 'learn' ? k : 'build';
  }
  set(k) {
    this.k = k;
    AS.store.set('learn', k === 'learn');
    if (k !== 'learn') AS.store.set('layout', k);
    this.apply();
  }
  apply() {
    const b = document.body,
      side = this.wide.matches && (this.k === 'build' || this.k === 'canvas'),
      was = b.classList.contains('sideparts');
    b.dataset.layout = this.k;
    b.classList.toggle('nolearn', this.k !== 'learn');
    b.classList.toggle('sideparts', side);
    [...this.el.children].forEach((e, i) => e.setAttribute('aria-pressed', String(ALL[i][0] === this.k)));
    if (side !== was) this.app.drawTray();
  }
  /** Makes the code visible. */
  needCode() {
    if (this.k === 'canvas') this.set('build');
  }
};
