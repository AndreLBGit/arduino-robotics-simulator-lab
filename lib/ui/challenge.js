// The panel of one robot challenge: the goal, the time, the stars and the best result.
import AS from '../as.js';

AS.starRow = n =>
  AS.el(
    'span',
    { class: 'stars', role: 'img', 'aria-label': n === 1 ? '1 star' : `${n} stars` },
    [1, 2, 3].map(i => {
      const s = AS.icon('star');
      s.classList.toggle('on', i <= n);
      return s;
    })
  );

AS.ChallengePanel = class {
  constructor(learn, c) {
    this.learn = learn;
    this.app = learn.app;
    this.c = c;
    this.run = new AS.ChallengeRun(c, this.app.sim);
    this.show();
  }
  get best() {
    const b = this.learn.prog[this.learn.key];
    return b && typeof b.best === 'number' ? b : null;
  }
  show() {
    const E = AS.el,
      c = this.c,
      r = this.learn.root,
      [two, three] = c.stars.map(v => AS.scoreText(c, v)),
      than = c.unit === '%' ? 'at least' : 'or less';
    const limit = (n, t) => E('li', {}, AS.starRow(n), E('span', {}, t));
    this.learn.view = 'challenge';
    r.textContent = '';
    const b = E('div', { class: 'lbody chal' });
    r.append(
      E(
        'div',
        { class: 'lhead' },
        AS.btn({ icon: 'back', text: 'All challenges', on: () => this.learn.showList('challenges') }),
        this.learn.closeBtn()
      ),
      b
    );
    this.timeEl = E('strong', { class: 'time' });
    this.infoEl = E('p', { role: 'status' });
    this.box = E('div', { class: 'result' }, this.timeEl, (this.starEl = E('div')), this.infoEl);
    this.bestEl = E('p', { class: 'dim' });
    const tip = E('div', { class: 'hintbox', hidden: true }, E('p', {}, c.tip)),
      tb = E(
        'button',
        {
          type: 'button',
          class: 'link',
          'aria-expanded': 'false',
          onclick: () => {
            tip.hidden = !tip.hidden;
            tb.textContent = tip.hidden ? 'Show a hint' : 'Hide the hint';
            tb.setAttribute('aria-expanded', String(!tip.hidden));
          }
        },
        'Show a hint'
      );
    b.append(
      E('h2', {}, c.title),
      ...c.goal.map(t => E('p', {}, t)),
      this.box,
      this.bestEl,
      E('h3', {}, 'Stars'),
      E(
        'ul',
        { class: 'limits' },
        limit(1, c.unit === '%' ? 'Reach the goal' : 'Reach the goal in time'),
        limit(2, c.unit === '%' ? `${than} ${two}` : `${two} ${than}`),
        limit(3, c.unit === '%' ? `${than} ${three}` : `${three} ${than}`)
      ),
      E('h3', {}, 'Rules'),
      E(
        'ul',
        { class: 'rules' },
        c.rules.map(t => E('li', {}, t))
      ),
      tip,
      E(
        'div',
        { class: 'row' },
        tb,
        E('button', { type: 'button', class: 'link', onclick: () => this.app.showAnswer(c) }, 'Show me one answer')
      ),
      E(
        'div',
        { class: 'row' },
        AS.btn({ icon: 'share', text: 'Share', on: () => AS.showShare(this.app) }),
        (this.next = E('span', {}))
      ),
      E(
        'div',
        { class: 'row foot' },
        E(
          'button',
          { type: 'button', class: 'link', onclick: () => this.app.resetLesson() },
          'Start this challenge again'
        )
      )
    );
    this.draw();
  }
  // Shows the result or the present time.
  draw() {
    if (this.learn.view !== 'challenge') return;
    const c = this.c,
      e = this.run.end,
      live = this.app.sim.state !== 'idle',
      kind = e ? (e.lost ? 'lost' : 'won') : '';
    this.box.className = 'result ' + kind;
    this.timeEl.textContent = e
      ? e.lost
        ? 'Try again'
        : AS.scoreText(c, e.score)
      : live
        ? AS.scoreText({ unit: 's' }, this.app.sim.ms / 1000)
        : 'Ready';
    this.starEl.replaceChildren(e && e.stars ? AS.starRow(e.stars) : '');
    this.info(e ? e.lost || this.says || '' : live ? this.run.info : AS.touch(c.first));
    const b = this.best;
    this.bestEl.hidden = !b;
    if (b) this.bestEl.replaceChildren(`Your best result: ${AS.scoreText(c, b.best)} `, AS.starRow(b.stars));
    const L = AS.challenges,
      n = L[L.indexOf(c) + 1];
    this.next.replaceChildren(
      this.app.cur.task
        ? this.app.desk.handInButton()
        : b && n
          ? AS.btn({ icon: 'next', text: `Next: ${n.title}`, on: () => this.app.openChallenge(n) })
          : ''
    );
  }
  info(t) {
    if (this.infoEl.textContent !== t) this.infoEl.textContent = t;
  }
  // The app calls this some times each second during a run.
  frame() {
    if (this.learn.view !== 'challenge' || this.run.end) return;
    this.timeEl.textContent = AS.scoreText({ unit: 's' }, this.app.sim.ms / 1000);
    this.info(this.run.info);
  }
  tick() {
    const e = this.run.poll();
    if (!e) return;
    this.says = '';
    if (!e.lost) this.keep(e);
    this.app.arena.idle = this.run.st; // The robot stays where the run ended.
    this.app.sim.stop();
    AS.toast(
      e.lost || `Goal: ${AS.scoreText(this.c, e.score)}. ${e.stars === 1 ? '1 star' : e.stars + ' stars'}.`,
      e.lost ? '' : 'good'
    );
    this.draw();
  }
  // Saves the best result. The example answer does not count.
  keep(e) {
    const c = this.c,
      b = this.best;
    if (this.app.editor.code.trim() === c.solution().code.trim()) {
      this.says = 'This is the example answer, so it does not count. Can you beat it?';
      return;
    }
    if (b && !this.run.worse(b.best, e.score)) {
      this.says = `Your best result stays ${AS.scoreText(c, b.best)}.`;
      return;
    }
    this.says = b ? 'This is a new best result.' : 'You reached the goal.';
    this.learn.prog[this.learn.key] = { best: e.score, stars: e.stars };
    AS.store.set('progress', this.learn.prog);
  }
};
