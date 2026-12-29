// Saves the project as a file and opens it again at the same point. A person can also drop a file on the page.
import AS from '../as.js';

// A question with two or more answers. Returns the key of the answer, or '' if the person closes the window.
AS.ask = (title, texts, answers) =>
  new Promise(done => {
    const E = AS.el;
    let key = '';
    const d = E(
      'dialog',
      { class: 'small ask', 'aria-label': title },
      E('h2', {}, title),
      texts.map(t => E('p', {}, t)),
      E(
        'div',
        { class: 'answers' },
        answers.map(([k, text, sub], i) =>
          E(
            'button',
            {
              type: 'button',
              class: 'answer' + (i ? '' : ' first'),
              onclick: () => {
                key = k;
                d.close();
              }
            },
            E('strong', {}, text),
            sub ? E('span', {}, sub) : null
          )
        )
      )
    );
    document.body.append(d);
    d.addEventListener('close', () => {
      d.remove();
      done(key);
    });
    d.showModal();
  });

AS.Files = class {
  constructor(app) {
    this.app = app;
    this.input = AS.el('input', {
      type: 'file',
      accept: '.json,.ino,.txt',
      hidden: true,
      'aria-label': 'Project file',
      onchange: () => {
        const f = this.input.files[0];
        this.input.value = '';
        if (f) this.open(f);
      }
    });
    this.dropZone();
  }
  pick() {
    this.input.click();
  }
  dropZone() {
    const signal = this.app.signal,
      files = e => [...((e.dataTransfer && e.dataTransfer.types) || [])].includes('Files'),
      show = on => document.body.classList.toggle('filedrop', on),
      on = (type, fn) =>
        window.addEventListener(
          type,
          e => {
            if (!files(e)) return;
            e.preventDefault();
            fn(e);
          },
          { signal }
        );
    this.zone = AS.el(
      'div',
      { class: 'dropzone', 'aria-hidden': 'true' },
      AS.el(
        'div',
        {},
        AS.icon('open'),
        AS.el('strong', {}, 'Release the file here to open it'),
        AS.el('span', {}, 'A project file (.json) or a sketch (.ino)')
      )
    );
    on('dragenter', () => show(true));
    on('dragover', () => show(true));
    on('dragleave', e => {
      if (!e.relatedTarget) show(false);
    });
    on('drop', e => {
      show(false);
      const f = e.dataTransfer.files[0];
      if (f) this.open(f);
    });
  }

  // ---------- Save ----------
  /** True if the file is for a teacher. */
  get handIn() {
    return !!this.app.desk.work?.name;
  }
  text() {
    const A = this.app;
    const place = {
      project: A.project,
      cur: { type: A.cur.type, id: A.cur.id },
      progress: A.learn.prog[A.learn.key],
      stops: [...A.editor.bps]
    };
    return this.handIn ? A.desk.write(place) : AS.file.write(place);
  }
  save() {
    const A = this.app;
    A.syncCode();
    A.saveNow();
    const name = this.handIn ? A.desk.fileName : AS.file.name(A.cur, A.name.value);
    AS.download(name, this.text(), 'application/json');
    A.filed = { t: Date.now(), sig: A.full() };
    AS.store.set('filed.' + AS.slotOf(A.cur), A.filed);
    A.saved2();
    return name;
  }

  // ---------- Open ----------
  async open(f) {
    let s;
    try {
      if (f.size > AS.file.MAX) throw new Error('too large');
      s = await f.text();
    } catch {
      AS.toast('The file cannot open.', 'bad');
      return;
    }
    await this.openText(s, f.name);
  }
  async openText(s, name = '') {
    const A = this.app;
    if (/\.(ino|txt)$/i.test(name)) {
      A.push(A.full());
      A.editor.setCode(s);
      A.compile();
      A.changed();
      AS.toast('The code of the file is now in your project. Undo brings your old code back.');
      return;
    }
    if (await A.desk.take(s)) return;
    const r = AS.file.read(s);
    if (!r) {
      AS.toast('This is not a project file of this simulator.', 'bad');
      return;
    }
    await this.take(r);
  }
  // Two projects are equal if their circuit and their code are equal.
  static same(a, b) {
    const k = p => JSON.stringify([p.parts, p.wires, p.code]);
    return !!a && !!b && k(a) === k(b);
  }
  /** True if the learner has finished steps that the file does not have. key: the key in the progress. */
  losesSteps(place, key) {
    return !!place.done && this.app.learn.of(key).done.some(id => !place.done.includes(id));
  }
  // True if this browser has work in the same place that the file would replace.
  clash({ project, place }) {
    const F = AS.Files,
      here = AS.cleanProject(AS.store.get('p.' + place.id)),
      first = AS.cleanProject(AS.startOf(AS.itemOf(place)));
    if (this.losesSteps(place, place.id)) return true;
    return !!here && !F.same(here, project) && !F.same(here, first);
  }
  // The name of the place, and the state of the work here and in the file. Each is one short text.
  twoStates(place, key = place.id) {
    const A = this.app,
      item = AS.itemOf(place),
      steps = item && item.steps,
      build = place.type === 'build',
      name = AS.placeTitle(place),
      at = done => {
        const n = steps.filter(s => done.includes(s.id)).length;
        return n >= steps.length
          ? `${name}, complete`
          : `${name}, ${build ? 'stage' : 'step'} ${n + 1} of ${steps.length}`;
      },
      best = b =>
        b && b.best
          ? `${name}, best result ${AS.scoreText(item, b.best)}, ${b.stars} of 3 stars`
          : `${name}, no result yet`;
    if (steps) return [build ? 'project' : 'lesson', at(A.learn.of(key).done), at(place.done || [])];
    if (place.type === 'challenge') return ['challenge', best(A.learn.prog[key]), best(place)];
    return ['example', 'your circuit and your sketch', 'a different circuit or sketch'];
  }
  async take(r) {
    const A = this.app,
      { project, place } = r;
    A.saveNow();
    if (place.type === 'free') {
      const here = place.id && AS.cleanProject(AS.store.get('p.' + place.id)),
        free = place.id && (!here || AS.Files.same(here, project));
      return this.put(free ? { type: 'free', id: place.id } : A.freeId(), r);
    }
    if (this.clash(r)) {
      const title = AS.placeTitle(place),
        [what, on, file] = this.twoStates(place),
        k = await AS.ask(
          `You already have work in this ${what}`,
          [
            `On this computer: ${on}.`,
            `In the file: ${file}.`,
            ...(place.type === 'challenge' ? ['Your best result stays.'] : [])
          ],
          [
            ['replace', 'Open the file', 'It replaces the work on this computer.'],
            ['', 'Keep the work on this computer', 'The file does not open.'],
            [
              'copy',
              'Open the file as a new project',
              place.done
                ? `You keep both. It opens without the ${what === 'project' ? 'stages' : 'steps'}.`
                : 'You keep both.'
            ]
          ]
        );
      if (!k) return;
      if (k === 'copy') {
        project.name = project.name || title;
        return this.put(A.freeId(), { project, place: { type: 'free', stops: place.stops } });
      }
    }
    this.put({ type: place.type, id: place.id }, r);
  }
  put(cur, { project, place }) {
    const A = this.app,
      L = A.learn,
      key = AS.slotOf(cur);
    if (place.done) {
      L.prog[key] = { ...L.of(key), done: [...place.done] };
      if (place.help) L.prog[key].help = true;
    }
    if (place.type === 'challenge' && place.stars) {
      const c = AS.challenges.find(q => q.id === cur.id),
        b = L.prog[key];
      if (!b || new AS.ChallengeRun(c, A.sim).worse(b.best, place.best))
        L.prog[key] = { best: place.best, stars: place.stars };
    }
    L.keep();
    A._sv = null;
    A.load(project, cur);
    A.editor.setStops(place.stops);
    A.learn.begin();
    A.saveNow();
    A.learn.list();
    if (/lesson|challenge|build/.test(cur.type)) A.toggleLessons(true);
    else A.setTab('work');
    const step = L.run && L.run.current(),
      n = step ? L.run.all.indexOf(step) + 1 : 0;
    AS.toast(
      step && step.id !== 'challenge'
        ? `${step.quiet ? L.lesson.title : 'Lesson ' + (AS.lessons.indexOf(L.lesson) + 1)} is open at ${step.quiet ? 'stage' : 'step'} ${n} of ${L.lesson.steps.length}. This is where you stopped.`
        : 'Welcome back. Your circuit and your code are here.',
      'good'
    );
  }
};
// The title of a lesson, a challenge, an example or a project.
AS.placeTitle = place => {
  const q = AS.itemOf(place),
    n = AS.lessons.indexOf(q) + 1;
  return n ? `${n}. ${q.title}` : q.title;
};
