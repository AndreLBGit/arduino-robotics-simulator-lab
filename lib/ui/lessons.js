// The lesson panel: the list of lessons, the steps and the hints.
import AS from '../as.js';

AS.LEVELS = { 1: 'Start', 2: 'Signals', 3: 'Motion and display', 4: 'Intermediate code', 5: 'Robots' };
AS.LessonPanel = class {
  constructor(app, root) {
    this.app = app;
    this.root = root;
    this.prog = AS.store.get('progress') || {};
    this.lesson = null;
    this.run = null;
    this.open = new Set();
  }
  of(id) {
    const p = this.prog[id];
    return p && Array.isArray(p.done) ? p : { done: [] };
  }
  complete(l) {
    const d = this.of(l.id).done;
    return l.steps.every(s => d.includes(s.id));
  }
  save() {
    const p = (this.prog[this.lesson.id] = Object.assign({}, this.of(this.lesson.id), { done: [...this.run.done] }));
    if (this.helped) p.help = true;
    AS.store.set('progress', this.prog);
  }

  // ---------- List ----------
  showList(tab) {
    this.view = 'list';
    const E = AS.el,
      r = this.root;
    r.textContent = '';
    this.tab = tab || this.tab || 'lessons';
    const done = AS.lessons.filter(l => this.complete(l)).length;
    r.append(
      E(
        'div',
        { class: 'lhead' },
        E(
          'div',
          { class: 'seg', role: 'tablist' },
          [
            ['lessons', 'Lessons'],
            ['challenges', 'Challenges'],
            ['examples', 'Examples'],
            ['mine', 'Projects']
          ].map(([k, t]) =>
            E(
              'button',
              { type: 'button', role: 'tab', 'aria-selected': String(this.tab === k), onclick: () => this.showList(k) },
              t
            )
          )
        ),
        this.closeBtn()
      )
    );
    const b = E('div', { class: 'lbody' });
    r.append(b);
    if (this.tab === 'challenges') {
      this.showChallenges(b);
      return;
    }
    if (this.tab === 'examples') {
      b.append(E('p', { class: 'dim' }, 'Each example is a complete project. Open one, run it and change it.'));
      b.append(
        E(
          'ul',
          { class: 'llist' },
          AS.examples.map(x =>
            E(
              'li',
              {},
              E(
                'button',
                { type: 'button', onclick: () => this.app.openExample(x) },
                E('span', {}, E('strong', {}, x.title), E('span', {}, x.about))
              )
            )
          ),
          E(
            'li',
            {},
            E(
              'button',
              { type: 'button', onclick: () => this.app.newProject() },
              E('span', {}, E('strong', {}, 'Empty project'), E('span', {}, 'An Arduino Uno and a breadboard.'))
            )
          )
        )
      );
      return;
    }
    if (this.tab === 'mine') {
      this.showMine(b);
      return;
    }
    b.append(E('p', { class: 'dim' }, `${done} of ${AS.lessons.length} lessons complete. Do them in order.`));
    const next = AS.lessons.find(l => !this.complete(l));
    for (const lv in AS.LEVELS)
      b.append(
        E('h3', {}, `Level ${lv}: ${AS.LEVELS[lv]}`),
        E(
          'ul',
          { class: 'llist' },
          AS.lessons
            .filter(l => l.level === +lv)
            .map(l => {
              const c = this.complete(l),
                ch = this.of(l.id).done.includes('challenge');
              return E(
                'li',
                {},
                E(
                  'button',
                  {
                    type: 'button',
                    class: (l === next ? 'next ' : '') + (c ? 'done' : ''),
                    onclick: () => this.app.openLesson(l)
                  },
                  E('i', { class: 'num' }, c ? AS.icon('check') : String(AS.lessons.indexOf(l) + 1)),
                  E(
                    'span',
                    {},
                    E('strong', {}, l.title),
                    E(
                      'span',
                      {},
                      l.learn.join(', ') +
                        (c ? (ch ? '. Challenge complete.' : '. Challenge open.') : `. About ${l.minutes} min.`)
                    )
                  )
                )
              );
            })
        )
      );
  }
  list() {
    if (this.view === 'list') this.showList();
  }
  showChallenges(b) {
    const E = AS.el;
    b.append(
      E('p', { class: 'dim' }, 'Drive the robot to the goal with your code. Lessons 24 to 26 show you how.'),
      E(
        'ul',
        { class: 'llist chals' },
        AS.challenges.map(c => {
          const p = this.prog[c.id],
            pic = AS.svg('svg', { viewBox: '-2 -2 204 154', 'aria-hidden': 'true' });
          pic.innerHTML = AS.world.svg(c.map);
          return E(
            'li',
            {},
            E(
              'button',
              {
                type: 'button',
                class: this.game && this.game.c === c ? 'next' : '',
                onclick: () => this.app.openChallenge(c)
              },
              pic,
              E(
                'span',
                {},
                E('strong', {}, c.title),
                E('span', {}, c.about),
                p && p.best ? E('span', { class: 'got' }, AS.starRow(p.stars), AS.scoreText(c, p.best)) : null
              )
            )
          );
        })
      )
    );
  }
  // The own projects. A project goes away only after a second click.
  showMine(b) {
    const E = AS.el,
      A = this.app,
      L = A.mine();
    b.append(
      E(
        'p',
        { class: 'dim' },
        L.length
          ? AS.sync.server
            ? 'Your projects are in the data folder of this app.'
            : 'Your projects are in this browser only. Use Share or Save file to keep a copy.'
          : 'You have no projects yet. Make one, then you see it here.'
      ),
      AS.btn({ icon: 'plus', text: 'New project', on: () => A.newProject() })
    );
    b.append(
      E(
        'ul',
        { class: 'llist mine' },
        L.map(q => {
          const name = q.name || 'My project',
            li = E('li', {}),
            row = () => {
              li.replaceChildren(
                E(
                  'button',
                  { type: 'button', class: q.id === A.cur.id ? 'next' : '', onclick: () => A.openMine(q.id) },
                  E(
                    'span',
                    {},
                    E('strong', {}, name),
                    E('span', {}, new Date(q.t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }))
                  )
                ),
                AS.btn({
                  icon: 'trash',
                  label: 'Delete ' + name,
                  on: () => {
                    ask();
                    li.querySelector('.btn').focus();
                  }
                })
              );
            };
          const ask = () => {
            li.replaceChildren(
              E('span', { class: 'ask' }, `Delete ${name}? You cannot undo this.`),
              AS.btn({ text: 'Delete', class: 'bad', on: () => A.removeMine(q.id) }),
              AS.btn({ text: 'Keep', on: row })
            );
          };
          row();
          return li;
        })
      )
    );
  }
  closeBtn() {
    return AS.btn({ icon: 'close', label: 'Close this panel', on: () => this.app.toggleLessons(false) });
  }

  // ---------- One challenge ----------
  play(c) {
    this.game = new AS.ChallengePanel(this, c);
  }

  // ---------- One lesson ----------
  start(l) {
    this.game = null;
    this.lesson = l;
    this.stepId = null;
    this.helped = false;
    this.run = new AS.LessonRun(l, this.app.sim, this.of(l.id).done);
    this.open.clear();
    this.app.coach.id = '';
    this.app.coach.off.clear();
    this.app.coach.show.clear();
    this.show();
  }
  leave() {
    this.game = null;
    this.lesson = null;
    this.run = null;
    if (this.view === 'lesson') this.showList('lessons');
  }
  show() {
    const l = this.lesson;
    if (!l) return this.showList();
    this.view = 'lesson';
    const E = AS.el,
      r = this.root,
      i = AS.lessons.indexOf(l),
      top = this.body && this.shown === l.id ? this.body.scrollTop : 0;
    this.shown = l.id;
    r.textContent = '';
    r.append(
      E(
        'div',
        { class: 'lhead' },
        AS.btn({ icon: 'back', text: 'All lessons', on: () => this.showList('lessons') }),
        this.closeBtn()
      )
    );
    const b = (this.body = E('div', { class: 'lbody' }));
    r.append(b);
    const cur = this.run.current();
    AS.add(
      b,
      E('h2', {}, `${i + 1}. ${l.title}`),
      l.intro.map(t => this.rich(t))
    );
    const step = (s, n, title) => {
      const d = this.run.done.has(s.id),
        on = !!cur && cur.id === s.id,
        li = E('li', { class: 'step' + (d ? ' done' : on ? ' on' : ''), 'aria-current': on ? 'step' : null });
      li.append(E('i', { class: 'num' }, d ? AS.icon('check') : n));
      const c = E('div', {});
      li.append(c);
      if (title) c.append(E('strong', {}, title));
      if (d && !this.open.has(s.id)) c.append(this.rich(s.text[0]));
      else s.text.forEach(t => c.append(this.rich(t)));
      if (on) {
        this.todoEl = E('ul', { class: 'todo', 'aria-label': 'Actions of this step' });
        this.app.coach.fill(this.todoEl);
        c.append(this.todoEl);
        this.whyEl = E('p', { class: 'why', role: 'status' });
        c.append(this.whyEl);
        if (s.hint) {
          const h = E('div', { class: 'hintbox' }, this.rich(s.hint));
          h.hidden = !this.open.has('h' + s.id);
          c.append(h);
          const hb = E(
            'button',
            {
              type: 'button',
              class: 'link',
              'aria-expanded': String(!h.hidden),
              onclick: () => {
                h.hidden = !h.hidden;
                this.open[h.hidden ? 'delete' : 'add']('h' + s.id);
                hb.textContent = h.hidden ? 'Show a hint' : 'Hide the hint';
                hb.setAttribute('aria-expanded', !h.hidden);
              }
            },
            h.hidden ? 'Show a hint' : 'Hide the hint'
          );
          c.append(E('div', { class: 'row' }, hb, this.whereBtn(s), this.answerBtn(s)));
        } else c.append(E('div', { class: 'row' }, this.whereBtn(s), this.answerBtn(s)));
      }
      return li;
    };
    b.append(
      E(
        'ol',
        { class: 'steps' },
        l.steps.map((s, n) => step(s, String(n + 1)))
      )
    );
    const all = l.steps.every(s => this.run.done.has(s.id));
    if (all) {
      b.append(
        E(
          'div',
          { class: 'wrap' },
          E('h3', {}, 'What you learned'),
          l.wrap.map(t => this.rich(t)),
          (l.real || []).length ? [E('h3', {}, 'With a real board'), l.real.map(t => E('p', {}, t))] : null
        )
      );
      if (l.challenge) {
        const s = this.run.all[this.run.all.length - 1];
        b.append(E('ol', { class: 'steps' }, step(s, AS.icon('bulb'), 'Challenge')));
      }
      const nx = AS.lessons[i + 1];
      b.append(
        E(
          'div',
          { class: 'row' },
          nx
            ? AS.btn({ text: `Next: ${nx.title}`, icon: 'next', class: 'primary', on: () => this.app.openLesson(nx) })
            : E('p', {}, 'This is the last lesson. Open an example, or build your own project.')
        )
      );
    }
    b.append(
      E(
        'div',
        { class: 'row foot' },
        E('button', { type: 'button', class: 'link', onclick: () => this.app.resetLesson() }, 'Start this lesson again')
      )
    );
    b.scrollTop = top;
    this.why();
  }
  // A challenge has no marks at first. This link shows them.
  whereBtn(s) {
    return s.id === 'challenge' &&
      s.sol &&
      AS.Coach.circuit(s.sol()) !==
        AS.Coach.circuit(this.lesson.solution ? this.lesson.solution() : this.lesson.start())
      ? AS.el('button', { type: 'button', class: 'link', onclick: () => this.app.coach.help() }, 'Show me where')
      : null;
  }
  answerBtn(s) {
    return s.sol || this.lesson.solution
      ? AS.el(
          'button',
          { type: 'button', class: 'link', onclick: () => this.app.showAnswer(this.lesson, s) },
          'Show me the answer'
        )
      : null;
  }
  // Text with code: words with ( ) or ; and lines of a hint use the code font.
  rich(t) {
    const E = AS.el;
    if (/[;{}]\s*(\/\/.*)?(\n|$)/.test(t) && !/^[A-Z][^;{}]* [^;{}]* [^;{}]*:/.test(t) && !/\. [A-Z]/.test(t))
      return E('pre', { class: 'code' }, t);
    const p = E('p', {});
    let i = 0;
    const re =
      /\b(?:const |unsigned |volatile |void |int |float |bool )*[A-Za-z_][\w.]*(?:\[\w*\])?\([^()]*(?:\([^()]*\)[^()]*)*\);?|\b(?:const int|int|float|bool|void) \w+(?:\[\])? = [^;]+;|\b(?:INPUT_PULLUP|INPUT|OUTPUT|HIGH|LOW|FALLING|setColor)\b/g;
    let m;
    while ((m = re.exec(t))) {
      p.append(t.slice(i, m.index), E('code', {}, m[0]));
      i = m.index + m[0].length;
    }
    p.append(t.slice(i));
    return p;
  }
  // The reason shows only after the learner did something in this step.
  why() {
    const c = this.run && this.run.current();
    if (c && this.stepId !== c.id) {
      this.stepId = c.id;
      this.touched = false;
    }
    const w = c && this.touched && !this.app.coach.active ? this.run.why[c.id] || '' : ''; // The coach shows the next action already.
    if (this.whyEl && this.whyEl.textContent !== w) this.whyEl.textContent = w;
  }

  // Checks the current step. The app calls this after each change.
  poll() {
    if (this.run && !this.tick() && this.view === 'lesson') this.why();
  }
  // During a run, the app calls this for each 20 ms of simulated time. Fast changes count at all speeds.
  tick() {
    if (this.game) {
      this.game.tick();
      return false;
    }
    if (!this.run) return false;
    const ids = this.run.poll();
    if (this.run.error) {
      console.error(this.run.error);
      this.run.error = null;
    }
    if (ids.length) {
      this.todoEl = null;
      this.app.coach.sync();
      this.save();
      const l = this.lesson,
        all = l.steps.every(s => this.run.done.has(s.id)),
        last = ids[ids.length - 1];
      AS.toast(
        last === 'challenge'
          ? 'Challenge complete.'
          : all
            ? 'Lesson complete. Read what you learned.'
            : 'Step complete.',
        'good'
      );
      if (this.view === 'lesson') {
        this.show();
        const e = this.body.querySelector(all && last !== 'challenge' ? '.wrap' : '.step.on');
        if (e)
          e.scrollIntoView({
            block: 'nearest',
            behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'
          });
      }
    }
    return ids.length > 0;
  }
};
