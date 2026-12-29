// The lesson panel: the list of lessons, the steps and the hints.
import AS from '../as.js';

AS.LEVELS = { 1: 'Start', 2: 'Signals', 3: 'Motion and display', 4: 'Intermediate code', 5: 'Robots' };
AS.LessonPanel = class {
  constructor(app, root) {
    this.app = app;
    this.root = root;
    this.prog = { ...AS.store.get('progress'), ...AS.store.get('classprogress') };
    this.lesson = null;
    this.run = null;
    this.open = new Set();
    this.passed = [];
  }
  /** The key of the open lesson or challenge in the progress. A class task has its own progress. */
  get key() {
    return AS.slotOf(this.app.cur);
  }
  // The open lesson, but not in a class task.
  get own() {
    return this.app.cur.task ? null : this.lesson;
  }
  of(id) {
    const p = this.prog[id];
    return p && Array.isArray(p.done) ? p : { done: [] };
  }
  /** Saves the progress. The progress of the class tasks has its own key, because it must stay in this browser. */
  keep() {
    const part = inClass => Object.fromEntries(Object.entries(this.prog).filter(([k]) => AS.isTaskSlot(k) === inClass));
    AS.store.set('progress', part(false));
    AS.store.set('classprogress', part(true));
  }
  complete(l) {
    const d = this.of(l.id).done;
    return l.steps.every(s => d.includes(s.id));
  }
  save() {
    const p = (this.prog[this.key] = Object.assign({}, this.of(this.key), { done: [...this.run.done] }));
    if (this.helped) p.help = true;
    this.keep();
  }

  // ---------- List ----------
  showList(tab) {
    this.view = 'list';
    const E = AS.el,
      r = this.root;
    r.textContent = '';
    this.tab = tab || this.tab || 'lessons';
    r.append(
      E(
        'div',
        { class: 'lhead' },
        E(
          'div',
          { class: 'seg', role: 'tablist' },
          [
            ['lessons', 'Lessons'],
            ['projects', 'Projects'],
            ['challenges', 'Challenges'],
            ['mine', 'My work']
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
    if (this.app.cur.task) b.append(this.app.desk.card());
    if (this.tab === 'challenges') {
      this.showChallenges(b);
      return;
    }
    if (this.tab === 'projects') {
      this.showProjects(b);
      return;
    }
    if (this.tab === 'mine') {
      this.showMine(b);
      return;
    }
    this.showLessons(b);
  }
  // The next lesson first, then all lessons in their levels.
  showLessons(b) {
    const E = AS.el,
      A = this.app,
      done = AS.lessons.filter(l => this.complete(l)).length,
      // The open lesson, or the last one with progress, or the first one that is not complete.
      open = this.own && !this.complete(this.own) ? this.own : null,
      next = open || AS.lessons.find(l => !this.complete(l)),
      n = AS.lessons.indexOf(next);
    if (next) {
      const d = this.of(next.id).done,
        k = next.steps.filter(s => d.includes(s.id)).length,
        fresh = !done && !k && !open;
      b.append(
        E(
          'section',
          { class: 'nextcard' },
          E('p', { class: 'eyebrow' }, fresh ? 'Start here' : 'Continue', E('span', {}, `Lesson ${n + 1}`)),
          E('h2', {}, next.title),
          E('p', {}, k ? `Step ${k + 1} of ${next.steps.length}` : next.make),
          AS.btn({
            icon: 'next',
            text: fresh ? 'Start with lesson 1' : 'Continue',
            class: 'primary wide',
            on: () => (next === this.own ? this.show() : A.openLesson(next))
          })
        )
      );
    }
    b.append(
      E(
        'div',
        { class: 'sumrow' },
        E('span', {}, `${done} of ${AS.lessons.length} lessons complete`),
        E('button', { type: 'button', class: 'link', onclick: () => A.files.pick() }, 'Continue from a file')
      )
    );
    for (const lv in AS.LEVELS) {
      const L = AS.lessons.filter(l => l.level === +lv),
        c = L.filter(l => this.complete(l)).length;
      b.append(
        E(
          'h3',
          { class: 'lvl' },
          E('span', {}, `Level ${lv}: ${AS.LEVELS[lv]}`),
          E('span', {}, `${c}/${L.length}`),
          E('i', { style: `--p:${(100 * c) / L.length}%`, 'aria-hidden': 'true' })
        ),
        E(
          'ul',
          { class: 'llist' },
          L.map(l => {
            const c = this.complete(l),
              star = this.of(l.id).done.includes('challenge');
            return E(
              'li',
              {},
              E(
                'button',
                {
                  type: 'button',
                  class: (l === next ? 'next ' : '') + (c ? 'done' : ''),
                  onclick: () => A.openLesson(l)
                },
                E('i', { class: 'num' }, c ? AS.icon('check') : String(AS.lessons.indexOf(l) + 1)),
                E('span', {}, E('strong', {}, l.title), E('span', {}, l.make)),
                E('small', {}, star ? AS.icon('star') : c ? '' : `${l.minutes} min`)
              )
            );
          })
        )
      );
    }
  }
  // The large projects in four levels, then the small examples.
  showProjects(b) {
    const E = AS.el,
      A = this.app,
      row = (title, text, on, more, cls = '', i = null) =>
        E(
          'li',
          {},
          E(
            'button',
            { type: 'button', class: cls, onclick: on },
            i,
            E('span', {}, E('strong', {}, title), E('span', {}, text)),
            more
          )
        );
    b.append(E('p', { class: 'dim' }, 'Build something large. Each project has stages, and a check for each stage.'));
    for (const lv in AS.PROJECT_LEVELS) {
      const L = AS.projects.filter(p => p.level === +lv),
        c = L.filter(p => this.complete(p)).length;
      if (!L.length) continue;
      b.append(
        E(
          'h3',
          { class: 'lvl' },
          E('span', {}, `Level ${lv}: ${AS.PROJECT_LEVELS[lv]}`),
          E('span', {}, `${c}/${L.length}`),
          E('i', { style: `--p:${(100 * c) / L.length}%`, 'aria-hidden': 'true' })
        ),
        E(
          'ul',
          { class: 'llist' },
          L.map(p => {
            const d = this.of(p.id).done,
              n = p.steps.filter(s => d.includes(s.id)).length,
              all = n === p.steps.length;
            return row(
              p.title,
              p.make,
              () => A.openBuild(p),
              E('small', {}, all ? '' : n ? `${n} of ${p.steps.length}` : `${p.hours} h`),
              (p === this.own ? 'next ' : '') + (all ? 'done' : ''),
              E('i', { class: 'num' }, AS.icon(all ? 'check' : 'wire'))
            );
          })
        )
      );
    }
    b.append(
      E('h3', { class: 'lvl' }, E('span', {}, 'Small examples to read'), E('i', { 'aria-hidden': 'true' })),
      E(
        'ul',
        { class: 'llist' },
        AS.examples.map(x => row(x.title, x.about, () => A.openExample(x))),
        row('Empty project', 'An Arduino Uno and a breadboard.', () => A.newProject())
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
                class: !this.app.cur.task && this.game && this.game.c === c ? 'next' : '',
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
            : 'Your projects are in this browser only. Save a project as a file to keep a copy.'
          : 'You have no projects yet.'
      ),
      E(
        'div',
        { class: 'row' },
        AS.btn({ icon: 'plus', text: 'New project', on: () => A.newProject() }),
        AS.btn({ icon: 'open', text: 'Open a file', on: () => A.files.pick() })
      )
    );
    const day = t => new Date(t).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }),
      tasks = AS.classWork.all();
    if (tasks.length)
      b.append(
        E('h3', { class: 'lvl' }, E('span', {}, 'Class tasks'), E('i', { 'aria-hidden': 'true' })),
        E(
          'ul',
          { class: 'llist mine' },
          tasks.map(({ place, task, name, t }) =>
            this.mineRow({
              name: task.title,
              sub: [name, day(t)].filter(Boolean).join(', '),
              here: place === A.cur.task,
              open: () => A.desk.open(place),
              remove: () => A.removeTask(place)
            })
          )
        )
      );
    if (tasks.length && L.length)
      b.append(E('h3', { class: 'lvl' }, E('span', {}, 'My projects'), E('i', { 'aria-hidden': 'true' })));
    b.append(
      E(
        'ul',
        { class: 'llist mine' },
        L.map(q =>
          this.mineRow({
            name: q.name || 'My project',
            sub: day(q.t),
            here: q.id === AS.slotOf(A.cur),
            open: () => A.openMine(q.id),
            remove: () => A.removeMine(q.id)
          })
        )
      )
    );
  }
  mineRow({ name, sub, here, open, remove }) {
    const E = AS.el,
      li = E('li', {}),
      row = () =>
        li.replaceChildren(
          E(
            'button',
            { type: 'button', class: here ? 'next' : '', onclick: open },
            E('span', {}, E('strong', {}, name), E('span', {}, sub))
          ),
          AS.btn({
            icon: 'trash',
            label: 'Delete ' + name,
            on: () => {
              ask();
              li.querySelector('.btn').focus();
            }
          })
        ),
      ask = () =>
        li.replaceChildren(
          E('span', { class: 'ask' }, `Delete ${name}? You cannot undo this.`),
          AS.btn({ text: 'Delete', class: 'bad', on: remove }),
          AS.btn({ text: 'Keep', on: row })
        );
    row();
    return li;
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
    this.begun = false;
    this.chal = false;
    this.passed = [];
    this.run = new AS.LessonRun(l, this.app.sim, this.of(this.key).done);
    this.open.clear();
    this.app.coach.reset();
    this.show();
  }
  leave() {
    this.game = null;
    this.lesson = null;
    this.run = null;
    this.passed = [];
    if (this.view === 'lesson') this.showList('lessons');
  }
  get finished() {
    return !!this.lesson && this.lesson.steps.every(s => this.run.done.has(s.id));
  }
  // What the panel shows: start (before the first step), step, works (a step just passed) or end (the lesson is complete).
  get mode() {
    if (!this.run) return '';
    if (this.passed.length) return 'works';
    if (this.finished) return this.chal && this.run.current() ? 'step' : 'end';
    return this.run.done.size || this.begun ? 'step' : 'start';
  }
  // The step that the learner works on. The guide waits while a card "It works" is open.
  get step() {
    return this.mode === 'step' ? this.run.current() : null;
  }
  // The step that just passed.
  get worked() {
    return this.mode === 'works' ? this.run.all.find(s => s.id === this.passed[0]) || null : null;
  }
  // The learner starts the first step. This also happens if the learner starts to work with no click on Start.
  begin() {
    if (this.mode !== 'start') return;
    this.begun = true;
    this.enter();
  }
  // Goes on after the card "It works".
  next() {
    if (this.passed.shift() === 'challenge') this.chal = false;
    this.enter();
  }
  enter() {
    this.show();
    this.app.coach.sync();
    this.app.stepView();
    if (this.body) this.body.scrollTop = 0;
  }
  openNext() {
    const n = this.after(this.lesson);
    if (!n) this.showList('challenges');
    else if (n.hours) this.app.openBuild(n);
    else this.app.openLesson(n);
  }
  // The next lesson or project of the same list.
  after(l) {
    const L = l.hours ? AS.projects : AS.lessons;
    return L[L.indexOf(l) + 1];
  }
  // Ideas with no check. The person sets the marks, and the browser keeps them.
  better(l) {
    const E = AS.el;
    return E(
      'ul',
      { class: 'better' },
      l.better.map((t, i) => {
        const p = this.of(this.key),
          on = (p.better || []).includes(i);
        return E(
          'li',
          {},
          E(
            'label',
            {},
            E('input', {
              type: 'checkbox',
              checked: on,
              onchange: e => {
                const s = new Set(this.of(this.key).better || []);
                s[e.target.checked ? 'add' : 'delete'](i);
                this.prog[this.key] = { ...this.of(this.key), better: [...s] };
                this.keep();
              }
            }),
            E('span', {}, t)
          )
        );
      })
    );
  }
  // The title of a step. A lesson with no titles shows its first sentence.
  title(s) {
    return s.id === 'challenge' ? s.title || 'Challenge' : s.title || s.text[0].split('. ')[0].replace(/\.$/, '');
  }
  show() {
    const l = this.lesson;
    if (!l) return this.showList();
    this.view = 'lesson';
    const E = AS.el,
      r = this.root,
      M = this.mode,
      key = [l.id, M, this.passed[0], this.step && this.step.id].join('.'),
      top = this.body && this.shown === key ? this.body.scrollTop : 0;
    this.fresh = this.shown !== key;
    this.shown = key;
    this.linked = new Set();
    this.todoEl = this.whyEl = null;
    r.textContent = '';
    r.append(
      E(
        'div',
        { class: 'lhead' },
        AS.btn({
          icon: 'back',
          text: l.hours ? 'All projects' : 'All lessons',
          class: 'quiet',
          on: () => this.showList(l.hours ? 'projects' : 'lessons')
        }),
        this.closeBtn()
      )
    );
    const b = (this.body = E('div', { class: 'lbody lesson' }));
    r.append(b);
    if (M === 'start') this.startCard(b);
    else if (M === 'end') this.endCard(b);
    else {
      b.append(E('p', { class: 'ltitle' }, l.hours ? l.title : `${AS.lessons.indexOf(l) + 1}. ${l.title}`));
      const now = M === 'works' ? this.worked : this.step;
      if (now.id !== 'challenge') this.doneRows(b, now);
      b.append(M === 'works' ? this.worksCard(now) : this.stepCard(now));
      b.append(
        E(
          'div',
          { class: 'row foot' },
          now.id === 'challenge' && M === 'step'
            ? E(
                'button',
                {
                  type: 'button',
                  class: 'link',
                  onclick: () => {
                    this.chal = false;
                    this.enter();
                  }
                },
                'Leave the challenge'
              )
            : this.againBtn()
        )
      );
    }
    b.scrollTop = top;
    this.why();
  }
  againBtn() {
    return AS.el(
      'button',
      { type: 'button', class: 'link', onclick: () => this.app.resetLesson() },
      this.lesson.hours ? 'Start this project again' : 'Start this lesson again'
    );
  }
  dots(cur) {
    return AS.el(
      'span',
      { class: 'dots', 'aria-hidden': 'true' },
      this.lesson.steps.map(s => AS.el('i', { class: this.run.done.has(s.id) ? 'ok' : s.id === cur.id ? 'on' : '' }))
    );
  }
  eyebrow(s) {
    const L = this.lesson.steps,
      n = L.findIndex(q => q.id === s.id) + 1;
    return AS.el(
      'p',
      { class: 'eyebrow' },
      n ? `${s.quiet ? 'Stage' : 'Step'} ${n} of ${L.length}` : 'Challenge',
      n && L.length > 1 ? this.dots(s) : null
    );
  }

  // Before the first step: what you make, and one button.
  startCard(b) {
    const E = AS.el,
      l = this.lesson;
    if (l.hours) return this.brief(b);
    AS.add(
      b,
      E(
        'section',
        { class: 'stepcard first' },
        E('p', { class: 'eyebrow' }, `Lesson ${AS.lessons.indexOf(l) + 1} of ${AS.lessons.length} · ${l.minutes} min`),
        E('h2', {}, l.title),
        l.make ? E('p', { class: 'act' }, l.make) : null,
        l.intro.map(t => this.rich(t, l.words)),
        E(
          'p',
          { class: 'dim learns' },
          E('b', {}, 'You learn: '),
          l.learn.map(t => (/^[A-Z][a-z]/.test(t) ? t[0].toLowerCase() + t.slice(1) : t)).join(', ') + '.'
        ),
        AS.btn({ text: 'Start', icon: 'next', class: 'primary wide', on: () => this.begin() })
      )
    );
  }
  // The first card of a project: what you make, the new idea, the parts, the lessons that help, and the stages.
  brief(b) {
    const E = AS.el,
      l = this.lesson,
      parts = AS.partsOf(l.steps.at(-1).sol()).filter(p => !AS.geom.isSocket(p.kind));
    AS.add(
      b,
      E(
        'section',
        { class: 'stepcard first' },
        E(
          'p',
          { class: 'eyebrow' },
          `Level ${l.level}: ${AS.PROJECT_LEVELS[l.level]} · about ${l.hours} ${l.hours === 1 ? 'hour' : 'hours'}`
        ),
        E('h2', {}, l.title),
        E('p', { class: 'act' }, l.make),
        E('p', {}, E('b', {}, 'The new idea: '), l.idea),
        AS.btn({ text: 'Start stage 1', icon: 'next', class: 'primary wide', on: () => this.begin() }),
        E('h3', {}, 'Stages'),
        E(
          'ol',
          { class: 'stages' },
          l.steps.map(s => E('li', {}, s.title))
        ),
        E('h3', {}, 'Parts'),
        E(
          'ul',
          { class: 'partlist' },
          parts.map(p => E('li', {}, E('b', {}, `${p.count} × `), p.name))
        ),
        E('h3', {}, 'Lessons that help'),
        E(
          'ul',
          { class: 'needs' },
          l.needs.map(id => {
            const q = AS.lessons.find(x => x.id === id),
              ok = this.complete(q);
            return E(
              'li',
              { class: ok ? 'ok' : '' },
              AS.icon(ok ? 'check' : 'book'),
              E(
                'button',
                { type: 'button', class: 'link', onclick: () => this.app.openLesson(q) },
                `${AS.lessons.indexOf(q) + 1}. ${q.title}`
              )
            );
          })
        )
      )
    );
  }
  // The steps before this one. Each is one line. A click opens its text.
  doneRows(b, now) {
    const E = AS.el,
      L = this.lesson.steps,
      i = L.findIndex(s => s.id === now.id);
    if (i < 1) return;
    b.append(
      E(
        'ul',
        { class: 'donerows', 'aria-label': 'Complete steps' },
        L.slice(0, i).map(s => {
          const on = this.open.has(s.id);
          return E(
            'li',
            {},
            E(
              'button',
              {
                type: 'button',
                'aria-expanded': String(on),
                onclick: () => {
                  this.open[on ? 'delete' : 'add'](s.id);
                  this.show();
                }
              },
              AS.icon('check'),
              E('span', {}, this.title(s))
            ),
            on
              ? E(
                  'div',
                  { class: 'old' },
                  s.text.map(t => this.rich(t)),
                  s.because ? this.rich(s.because) : null
                )
              : null
          );
        })
      )
    );
  }
  // The present step: one action, the list of wires and parts, and what you see when it works.
  stepCard(s) {
    const E = AS.el,
      W = (this.lesson.words || []).concat(s.words || []);
    this.todoEl = E('ul', { class: 'todo', 'aria-label': 'Actions of this step' });
    this.app.coach.fill(this.todoEl);
    this.whyEl = E('p', { class: 'why', role: 'status' });
    const [first, ...more] = s.text,
      act = this.rich(first, W);
    act.classList.add('act');
    return E(
      'section',
      { class: 'stepcard' + (this.fresh ? ' in' : ''), 'aria-current': 'step' },
      this.eyebrow(s),
      s.title || s.id === 'challenge' ? E('h2', {}, this.title(s)) : null,
      act,
      more.map(t => this.rich(t, W)),
      this.todoEl,
      s.see ? E('div', { class: 'see' }, AS.icon('eye'), E('p', {}, E('b', {}, 'You see: '), AS.touch(s.see))) : null,
      this.whyEl,
      this.helpBox(s)
    );
  }
  // The help opens in stages: first the hint, then the movement, then the answer after a second click.
  helpBox(s) {
    const E = AS.el,
      k = 'help.' + s.id,
      on = this.open.has(k),
      C = this.app.coach,
      answer = s.sol || this.lesson.solution,
      flip = key => {
        this.open[this.open.has(key) ? 'delete' : 'add'](key);
        this.show();
      };
    if (!on) return E('button', { type: 'button', class: 'link help', onclick: () => flip(k) }, 'I need help');
    const move = C.list[0] && /^(part|wire)$/.test(C.list[0].type),
      sure = this.open.has('sure.' + s.id);
    return E(
      'div',
      { class: 'hintbox' },
      s.hint
        ? this.rich(s.hint)
        : E(
            'p',
            {},
            answer || move
              ? 'Read the text of this step again. Then use the buttons below.'
              : 'Read the text of this step again. The yellow ring shows the place.'
          ),
      E(
        'div',
        { class: 'row' },
        move ? AS.btn({ text: 'Show me the movement', on: () => C.demo() }) : null,
        this.whereBtn(s),
        !answer
          ? null
          : sure
            ? AS.btn({ text: 'Yes, show the answer', on: () => this.app.showAnswer(this.lesson, s) })
            : AS.btn({ text: 'Show me the answer', on: () => flip('sure.' + s.id) })
      ),
      E('button', { type: 'button', class: 'link', onclick: () => flip(k) }, 'Close the help')
    );
  }
  // A step passed. This card stays until the learner clicks the button.
  worksCard(s) {
    const E = AS.el,
      last = this.finished && this.passed.length === 1,
      tick = AS.svg('svg', { viewBox: '0 0 40 40', class: 'tick', 'aria-hidden': 'true' });
    tick.innerHTML = '<circle cx="20" cy="20" r="20"/><path d="M11 21l6.500 6.500L29.500 14" pathLength="1"/>';
    return E(
      'section',
      { class: 'stepcard works' + (this.fresh ? ' in' : ''), role: 'status' },
      this.eyebrow(s),
      E('div', { class: 'yes' }, tick, E('h2', {}, 'It works.')),
      s.because
        ? this.rich(s.because, (this.lesson.words || []).concat(s.words || []))
        : E('p', {}, this.title(s) + ': complete.'),
      s.try ? E('div', { class: 'see' }, AS.icon('tap'), E('p', {}, E('b', {}, 'Try this: '), AS.touch(s.try))) : null,
      AS.btn({
        text: last ? 'Finish' : s.quiet ? 'Next stage' : 'Next step',
        icon: 'next',
        class: 'primary wide go',
        on: () => this.next()
      })
    );
  }
  // The lesson is complete.
  endCard(b) {
    const E = AS.el,
      l = this.lesson,
      nx = this.after(l),
      won = this.run.done.has('challenge'),
      tick = AS.svg('svg', { viewBox: '0 0 40 40', class: 'tick big', 'aria-hidden': 'true' }),
      more = (title, list) =>
        list && list.length
          ? E(
              'details',
              {},
              E('summary', {}, title),
              list.map(t => this.rich(t))
            )
          : null;
    tick.innerHTML = '<circle cx="20" cy="20" r="20"/><path d="M11 21l6.500 6.500L29.500 14" pathLength="1"/>';
    AS.add(
      b,
      E(
        'section',
        { class: 'stepcard works end' + (this.fresh ? ' in' : ''), role: 'status' },
        tick,
        E('h2', {}, l.hours ? `${l.title} complete` : `Lesson ${AS.lessons.indexOf(l) + 1} complete`),
        E('p', { class: 'act' }, l.made ? `You made ${l.made}.` : l.title),
        E('h3', {}, 'What you learned'),
        E(
          'ul',
          { class: 'learned' },
          l.wrap.map(t => E('li', {}, this.rich(t)))
        ),
        l.better ? [E('h3', {}, 'Make it better'), this.better(l)] : null,
        this.app.cur.task
          ? this.app.desk.handInButton()
          : AS.btn({
              text: nx ? `Next: ${nx.title}` : 'Go to the challenges',
              icon: 'next',
              class: 'primary wide go',
              on: () => this.openNext()
            }),
        l.challenge
          ? won
            ? E('p', { class: 'won' }, AS.icon('star'), 'You solved the challenge.')
            : AS.btn({
                text: 'Try the challenge',
                icon: 'bulb',
                class: 'wide',
                on: () => {
                  this.chal = true;
                  this.enter();
                }
              })
          : null,
        AS.btn({ text: 'Save my work', icon: 'save', class: 'wide', on: () => AS.showShare(this.app) })
      ),
      more('For the curious', l.more),
      more('With a real board', l.real),
      E(
        'div',
        { class: 'row foot' },
        E(
          'button',
          {
            type: 'button',
            class: 'link',
            onclick: () => {
              this.app.syncCode();
              AS.showReal(this.app);
            }
          },
          'Build it for real'
        ),
        E('button', { type: 'button', class: 'link', onclick: () => this.app.uno.open() }, 'Use a real Uno'),
        this.againBtn()
      )
    );
  }
  // A challenge has no marks at first. This button shows them.
  whereBtn(s) {
    const now = () =>
      s.quiet ? this.app.project : this.lesson.solution ? this.lesson.solution() : this.lesson.start();
    return AS.quiet(s) && s.sol && !this.app.coach.on && AS.Coach.circuit(s.sol()) !== AS.Coach.circuit(now())
      ? AS.btn({ text: 'Show me where', on: () => this.app.coach.help() })
      : null;
  }
  // Text with code: words with ( ) or ; and lines of a hint use the code font.
  // words: ids of the word list. Each of them gets a link one time in a card.
  rich(t, words = []) {
    const E = AS.el;
    t = AS.touch(t);
    if (AS.isCode(t)) return E('pre', { class: 'code' }, t);
    const p = E('p', {});
    let i = 0;
    const re =
      /\b(?:const |unsigned |volatile |void |int |float |bool )*[A-Za-z_][\w.]*(?:\[\w*\])?\([^()]*(?:\([^()]*\)[^()]*)*\);?|\b(?:const int|int|float|bool|void) \w+(?:\[\])? = [^;]+;|\b(?:INPUT_PULLUP|INPUT|OUTPUT|HIGH|LOW|FALLING|setColor)\b/g;
    let m;
    while ((m = re.exec(t))) {
      this.plain(p, t.slice(i, m.index), words);
      p.append(AS.codeWord(this.app, m[0]));
      i = m.index + m[0].length;
    }
    this.plain(p, t.slice(i), words);
    return p;
  }
  plain(p, t, words) {
    if (!words.length || !this.linked) return p.append(t);
    let i = 0;
    for (const h of AS.words.scan(t, words)) {
      if (this.linked.has(h.word.id)) continue;
      this.linked.add(h.word.id);
      p.append(t.slice(i, h.at), AS.wordLink(this.app, h.word, h.text));
      i = h.at + h.text.length;
    }
    p.append(t.slice(i));
  }
  // The reason shows only after the learner did something in this step.
  why() {
    const c = this.step;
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
      this.passed.push(...ids);
      this.save();
      this.app.coach.sync();
      if (this.view === 'lesson') {
        this.show();
        this.body.scrollTop = this.body.scrollHeight;
        // The Enter key goes on, but only if the learner does not type now.
        const f = document.activeElement;
        if (!f || f === document.body || f === this.app.bRun)
          this.root.querySelector('.go')?.focus({ preventScroll: true });
      }
      this.app.stage?.();
    }
    return ids.length > 0;
  }
};
