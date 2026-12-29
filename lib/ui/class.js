// A class task: the student opens the link of the teacher, works, and saves one file for the teacher.
import AS from '../as.js';

const PATH = '/class/task',
  KEY = 'class.';

/** The name of the place where the work is saved. The work of a class task has its own place. */
AS.slotOf = cur => (cur.task ? 'task-' + cur.task : cur.id);
AS.isTaskSlot = slot => slot.startsWith('task-');

const unsaved = new Map(), // The records that a full storage refused. They stay until the page closes.
  record = place => unsaved.get(place) || AS.store.get(KEY + place),
  // Two students can have the same name. This random id keeps their files apart. It says nothing about the student.
  newCopy = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join(''),
  sameTask = (a, b) => a.id === b.id && a.start.type === b.start.type && a.start.id === b.start.id,
  savedKeys = () => {
    try {
      return Object.keys(localStorage);
    } catch {
      return [];
    }
  };

// The class tasks in this browser. A name stays here: AS.sync does not send these keys to the server.
// Two students can use one computer, so one task can have more than one place.
AS.classWork = {
  get(place) {
    const r = record(place),
      task = r && AS.classTask.clean(r.task);
    return task ? { ...r, task } : null;
  },
  set(place, more) {
    const r = { copy: newCopy(), ...record(place), ...more, t: Date.now() };
    if (AS.store.set(KEY + place, r)) unsaved.delete(place);
    else unsaved.set(place, r);
  },
  remove(place) {
    const slot = AS.slotOf({ task: place });
    unsaved.delete(place);
    for (const k of [KEY + place, 'p.' + slot, 'filed.' + slot, 'real.' + slot]) AS.store.del(k);
  },
  /** All places, the newest first. */
  all() {
    const saved = savedKeys()
      .filter(k => k.startsWith('as.' + KEY))
      .map(k => k.slice(3 + KEY.length));
    return [...new Set([...saved, ...unsaved.keys()])]
      .map(place => ({ place, ...this.get(place) }))
      .filter(r => r.task)
      .sort((a, b) => b.t - a.t);
  },
  cur(place) {
    const { type, id } = this.get(place).task.start;
    return { type, id: id || 'free', task: place };
  },
  /** The place of this task: the newest one, or a new one. */
  enter(task, link, fresh = false) {
    const all = this.all(),
      old = !fresh && all.find(r => sameTask(r.task, task)),
      used = all.some(r => r.place === task.id),
      place = old ? old.place : used ? `${task.id}-${Date.now().toString(36)}` : task.id;
    this.set(place, { task, link });
    return this.cur(place);
  },
  /** The first circuit and sketch of a place. */
  start(cur) {
    const work = cur.task && this.get(cur.task);
    return (work && work.task.project && AS.cleanProject(work.task.project)) || AS.startOf(AS.itemOf(cur));
  },
  path(cur) {
    return `${PATH}#t=${this.get(cur.task).link}`;
  },
  /** Reads the address of a task. Returns its place, null for a damaged link, and undefined for a different page. */
  async read({ pathname, hash }) {
    if (pathname.replace(/\/$/, '') !== PATH) return undefined;
    const link = /^#t=(.+)$/.exec(hash)?.[1],
      task = link ? await AS.classTask.unpack(link) : null;
    return task && this.enter(task, link);
  }
};

// The button that gets the focus when its window opens.
const first = button => {
    button.autofocus = true;
    return button;
  },
  dateText = due => new Date(due + 'T12:00').toLocaleDateString('en-GB', { dateStyle: 'long' }),
  isLate = due => new Date(due + 'T23:59:59.999') < new Date();

AS.ClassDesk = class {
  constructor(app) {
    this.app = app;
    this.button = AS.btn({
      icon: 'note',
      text: 'Class task',
      label: 'Class task',
      title: 'Read the task, or hand in your work',
      class: 'classb',
      on: () => this.show()
    });
    this.button.hidden = true;
    window.addEventListener('hashchange', () => this.follow(), { signal: app.signal });
  }
  get work() {
    const { task } = this.app.cur;
    return task ? AS.classWork.get(task) : null;
  }
  sync() {
    this.button.hidden = !this.work;
  }
  /** The address changed. Opens its task. */
  async follow() {
    const cur = await AS.classWork.read(location);
    if (cur === undefined || this.app.signal.aborted) return;
    if (!cur) this.damaged();
    else if (cur.task !== this.app.cur.task) {
      this.app.go(cur);
      this.greet();
    }
  }
  greet() {
    const w = this.work;
    if (!w) return;
    if (w.name) AS.toast(`Welcome back, ${w.name}. Your work is here.`, 'good');
    else this.show();
  }
  open(place) {
    AS.classWork.set(place);
    this.app.go(AS.classWork.cur(place));
    this.greet();
  }
  async damaged() {
    const A = this.app;
    A.address();
    const k = await AS.ask(
      'This task link does not work',
      [
        'The link is damaged or not complete.',
        'Copy the full link again. If it does not work, ask your teacher for a new link.'
      ],
      [
        ['', 'Close this message', 'Then open the correct link.'],
        ['list', 'Go to the lessons', 'You can learn without a class task.']
      ]
    );
    if (k !== 'list') return;
    A.toggleLessons(true);
    A.setTab('learn');
    A.learn.showList('lessons');
  }

  // ---------- The task ----------
  dialog(label, ...kids) {
    const d = AS.el('dialog', { class: 'small classtask', 'aria-label': label }, ...kids);
    document.querySelectorAll('dialog.classtask').forEach(e => e.close());
    document.body.append(d);
    d.addEventListener('close', () => {
      d.remove();
      if (document.activeElement === document.body) this.button.focus();
    });
    d.showModal();
    return d;
  }
  facts({ group, due, start }) {
    const E = AS.el,
      item = AS.itemOf(start),
      row = (name, text) => [E('dt', {}, name), E('dd', {}, text)];
    return E(
      'dl',
      { class: 'facts' },
      group ? row('Class', group) : null,
      due ? row('Last day', dateText(due) + (isLate(due) ? '. This day is over.' : '')) : null,
      row('You start with', item ? AS.placeTitle(start) : 'A project of your teacher')
    );
  }
  /** then: the action after the student writes a name. */
  show(then) {
    const { task, name } = this.work,
      E = AS.el,
      close = () => d.close();
    const d = this.dialog(
      task.title,
      E('p', { class: 'eyebrow' }, 'Class task'),
      E('h2', {}, task.title),
      task.text ? E('p', { class: 'tasktext' }, task.text) : null,
      this.facts(task),
      name
        ? [
            E(
              'p',
              { class: 'dim' },
              `Your name: ${name}. `,
              E('button', { type: 'button', class: 'link', onclick: () => this.other() }, `I am not ${name}`)
            ),
            E(
              'div',
              { class: 'row end' },
              first(AS.btn({ text: 'Continue', on: close })),
              AS.btn({ text: 'Hand in', icon: 'save', class: 'primary', on: () => this.handIn() })
            )
          ]
        : this.nameForm(value => {
            AS.classWork.set(this.app.cur.task, { name: value });
            close();
            if (then) then();
          }, then && 'Hand in')
    );
  }
  nameForm(done, text = 'Start') {
    const E = AS.el,
      note = E(
        'p',
        { class: 'dim', id: 'classnote' },
        'Your name stays in this browser and in the file for your teacher. The website does not get it.'
      ),
      field = E('input', {
        type: 'text',
        maxlength: '40',
        autocomplete: 'off',
        'aria-describedby': 'classnote classerr',
        oninput: () => (err.textContent = '')
      }),
      err = E('p', { class: 'err', id: 'classerr', role: 'alert' });
    return E(
      'form',
      {
        onsubmit: e => {
          e.preventDefault();
          const name = field.value.replace(/\s+/g, ' ').trim();
          if (name) return done(name);
          err.textContent = 'Write a name first.';
          field.focus();
        }
      },
      E('label', { class: 'namefield' }, 'Your first name or a nickname', field),
      note,
      err,
      E('div', { class: 'row end' }, E('button', { type: 'submit', class: 'btn primary' }, text))
    );
  }
  /** A different student on the same computer gets a new place. The first work stays. */
  other() {
    const { task, link, name } = this.work,
      d = this.dialog(
        'A different student',
        AS.el('h2', {}, 'A different student'),
        AS.el('p', {}, `You get a new start of this task. The work of ${name} stays in My work.`),
        this.nameForm(value => {
          const cur = AS.classWork.enter(task, link, true);
          AS.classWork.set(cur.task, { name: value });
          d.close();
          this.app.go(cur);
        })
      );
  }

  // ---------- Hand in ----------
  get fileName() {
    const { task, name } = this.work;
    return AS.handIn.name(task, name);
  }
  write(place) {
    const { task, name, copy } = this.work;
    return AS.handIn.write({ ...place, task, student: name, copy });
  }
  /** One line about the steps or the stars, or '' if this task has none. */
  result() {
    const { lesson, run, game } = this.app.learn;
    if (lesson) {
      const n = lesson.steps.filter(s => run.done.has(s.id)).length,
        what = lesson.hours ? 'stages' : 'steps';
      return n < lesson.steps.length
        ? `You finished ${n} of ${lesson.steps.length} ${what}.`
        : `You finished all ${n} ${what}.`;
    }
    if (!game) return '';
    return game.best
      ? `Your best result: ${AS.scoreText(game.c, game.best.best)}, ${game.best.stars} of 3 stars.`
      : 'You have no result yet.';
  }
  handIn() {
    if (!this.work.name) return this.show(() => this.handIn());
    const E = AS.el,
      file = this.app.files.save(),
      result = this.result(),
      d = this.dialog(
        'Send the file to your teacher',
        E('h2', {}, 'Send the file to your teacher'),
        E('p', { class: 'saved' }, AS.icon('file'), E('span', {}, 'Your file: ', E('b', {}, file))),
        E(
          'ol',
          { class: 'nextsteps' },
          E('li', {}, 'Find the file in your Downloads folder.'),
          E('li', {}, 'Send it to your teacher, as you send other homework.')
        ),
        E('p', {}, 'The app does not send the file for you.'),
        result ? E('p', { class: 'dim' }, result) : null,
        E(
          'p',
          { class: 'dim' },
          'Do you want to change something? Correct your work, hand in again and send the new file.'
        ),
        E(
          'div',
          { class: 'row end' },
          AS.btn({ text: 'Save the file again', on: () => this.app.files.save() }),
          first(AS.btn({ text: 'Back to my work', class: 'primary', on: () => d.close() }))
        )
      );
  }
  handInButton() {
    return AS.btn({ text: 'Hand in', icon: 'save', class: 'primary wide go', on: () => this.handIn() });
  }
  /** Opens a file of the present task in the place of this task. Returns false for a different file. */
  async take(text) {
    const w = this.work,
      file = w && AS.handIn.read(text);
    if (!file || !sameTask(file.task, w.task)) return false;
    const A = this.app,
      { project, place, student, copy } = file;
    A.syncCode();
    if (!AS.Files.same(A.project, project) || A.files.losesSteps(place, A.learn.key)) {
      const [, here, there] = place.type === 'free' ? [] : A.files.twoStates(place, A.learn.key),
        k = await AS.ask(
          'Open this file in the class task?',
          [
            student && w.name && student !== w.name
              ? `This file is the work of ${student}. Your name is ${w.name}.`
              : '',
            here ? `Your present work: ${here}.` : '',
            there ? `In the file: ${there}.` : '',
            'The file replaces your present work.'
          ].filter(Boolean),
          [
            ['', 'Keep my present work', 'The file does not open.'],
            ['open', 'Open the file', 'It replaces the work of this task on this computer.']
          ]
        );
      if (!k) return true;
    }
    // The same student continues in a different browser, so the next file belongs to the same copy.
    if (copy && (!w.name || student === w.name)) AS.classWork.set(A.cur.task, { copy });
    if (!w.name) AS.classWork.set(A.cur.task, { name: student });
    A.files.put(A.cur, file);
    return true;
  }

  // ---------- The lesson panel ----------
  /** The way back from the lists to the open task. */
  card() {
    const { task } = this.work,
      L = this.app.learn,
      E = AS.el;
    return E(
      'section',
      { class: 'nextcard' },
      E('p', { class: 'eyebrow' }, 'Class task'),
      E('h2', {}, task.title),
      AS.btn({
        icon: 'next',
        text: 'Continue the task',
        class: 'primary wide',
        on: () => (L.lesson ? L.show() : L.game ? L.game.show() : this.show())
      })
    );
  }
};
