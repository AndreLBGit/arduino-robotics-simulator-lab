// Connects all panels: the project, undo, run control, saving and the keyboard.
import AS from '../as.js';

const PAUSE = 1000, // Typed text after this pause is a new undo step.
  // The largest number of undo steps. A very long sketch keeps fewer steps, because each step has the full text.
  STEPS = { most: 1000, least: 100, letters: 2e7 },
  NEW_WORD = /^(\s\S|[^]?\n)$/,
  noCursor = step => step?.replace(/,"at":\[\d+,\d+\]}$/, '}');

AS.App = class {
  // opts: cur = the first project to open, shared = the project of a link, onOpen(cur, title) = after each change of the project, home() = go to the home page.
  constructor(opts = {}) {
    this.opts = opts;
    this.gone = new AbortController();
    this.signal = this.gone.signal;
    this.cpp = { code: null, list: [], status: '' };
    const $ = id => document.getElementById(id),
      E = AS.el;
    this.$ = $;
    this.undoL = [];
    this.redoL = [];
    this.n = 0;
    this.last = 0;
    this.stale = false;
    this.needs = new Set();
    this.cur = this.first(opts.cur);
    this.project = opts.shared || this.saved(this.cur);
    this.sim = new AS.Sim(this.project);
    this.topbar();
    this.learn = new AS.LessonPanel(this, $('learn'));
    this.ws = new AS.Workspace(this, $('stage'));
    this.insp = E('section', { class: 'insp', hidden: true, 'aria-label': 'Selected part' });
    $('stage').append(this.insp);
    this.arena = new AS.Arena(this, $('stage'));
    this.map = new AS.MiniMap(this.ws, $('stage'));
    this.coach = new AS.Coach(this);
    this.tray();
    this.codebar();
    this.editor = new AS.Editor($('editor'));
    this.dock = new AS.Dock(this, $('dock'));
    this.look = new AS.Look(this, this.dock.panes.look);
    this.audio = new AS.Audio(this);
    this.uno = new AS.Uno(this);
    this.narrow();
    this.blocks = new AS.BlockView(this);
    this.sim
      .on('serial', (s, r) => this.dock.onSerial(s, r))
      .on('state', () => this.onState())
      .on('problems', () => {
        this.pdirty = true;
      });
    this.editor
      .on('change', e => this.textChanged(e))
      .on('bps', () => {
        if (!this.stale) this.sim.setBreakpoints(this.editor.bps);
      });
    this.editor.ta.addEventListener('keydown', e => this.undoKey(e));
    this.editor.ta.addEventListener('beforeinput', e => {
      if (!/^history/.test(e.inputType)) return;
      e.preventDefault();
      e.inputType === 'historyUndo' ? this.undo() : this.redo();
    });
    this.editor.values = n => {
      const d = this.sim.state === 'paused' && this.sim.debugInfo();
      if (!d) return null;
      const v = (d.stack[0] ? d.stack[0].vars : []).concat(d.globals).find(q => q.name === n);
      return v && v.text;
    };
    this.splits();
    this.keys();
    document.addEventListener(
      'visibilitychange',
      () => {
        this.last = 0;
        this.audio.frame();
        if (document.hidden) this.flush();
      },
      { signal: this.signal }
    );
    window.addEventListener('pagehide', () => this.flush(), { signal: this.signal });
    this.load(this.project, this.cur);
    this.onState();
    this.toggleLessons(
      /challenge|build/.test(this.cur.type) || (this.cur.type !== 'free' && AS.store.get('learn') !== false)
    );
    if (this.cur.type === 'challenge' || this.learn.mode === 'start') this.setTab('learn');
    else this.stepView();
    this.blocks.ask();
    if (opts.shared) {
      this.saveNow();
      this.learn.list();
      this.tell('This is your copy of a shared project. Read the sketch. Then click Run.', { run: true });
    } else if (opts.shared === null) AS.toast('The link is damaged or not complete. This is an empty project.', 'bad');
    requestAnimationFrame(t => this.loop(t));
  }
  // The project of an address: { type: 'lesson' | 'example' | 'free', id }. The id "new" makes a new project.
  first(cur) {
    return !cur ? { type: 'free', id: 'free' } : cur.id === 'new' ? this.freeId() : cur;
  }
  saved(cur) {
    return AS.cleanProject(AS.store.get('p.' + AS.slotOf(cur))) || AS.classWork.start(cur);
  }
  // The address changed, for example with the Back button.
  go(cur) {
    if (this.signal.aborted || !cur || (cur.type === this.cur.type && AS.slotOf(cur) === AS.slotOf(this.cur))) return;
    const c = this.first(cur);
    this.open(c, () => this.saved(c));
    if (/lesson|challenge|build/.test(c.type)) this.toggleLessons(true);
  }
  flush() {
    this.saveNow();
    AS.sync.flush();
  }
  // Removes everything that this class made. React calls it when the page goes away.
  destroy() {
    if (this.signal.aborted) return;
    this.flush();
    this.gone.abort();
    if (this.sim.state !== 'idle') this.sim.stop();
    clearTimeout(this._st);
    clearTimeout(this._ct);
    clearTimeout(this._cpt);
    clearTimeout(this.coach.wait);
    this.coach.stopDemo();
    this.ws.cancel();
    this.ws.seen.disconnect();
    this.audio.close();
    this.uno.destroy();
    for (const id of ['top', 'learn', 'stage', 'tray', 'codebar', 'editor', 'dock', 'tabs'])
      this.$(id)?.replaceChildren();
    document.querySelectorAll('body > dialog, body > .chip, body > .handy').forEach(e => e.remove());
    document.body.classList.remove('nolearn', 'sideparts', 'trash', 'dragging', 'filedrop', 'kbd');
    delete document.body.dataset.view;
    delete document.body.dataset.stage;
    delete document.body.dataset.layout;
    delete document.body.dataset.run;
    delete document.body.dataset.tab;
  }

  // ---------- Page parts ----------
  topbar() {
    const E = AS.el,
      B = AS.btn,
      t = this.$('top'),
      dark = () =>
        (document.documentElement.dataset.theme ||
          (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark';
    this.name = E('input', {
      class: 'pname',
      'aria-label': 'Project name',
      maxlength: '60',
      placeholder: 'My project',
      onchange: () => {
        this.project.name = this.name.value;
        this.saveNow();
        this.learn.list();
      }
    });
    this.bRun = B({
      icon: 'run',
      text: 'Run',
      class: 'primary run',
      on: () => this.toggleRun(),
      title: 'Start or stop the sketch',
      key: AS.mac ? '⌘ Enter' : 'Ctrl Enter'
    });
    this.bPause = B({
      icon: 'pause',
      label: 'Pause',
      on: () => (this.sim.state === 'paused' ? this.resume() : this.sim.pause())
    });
    this.speed = E(
      'select',
      {
        'aria-label': 'Speed of the simulation',
        title: 'Speed of the simulation',
        onchange: () => {
          this.sim.speed = +this.speed.value;
        }
      },
      [
        ['0.001', '1/1000 speed'],
        ['0.01', '1/100 speed'],
        ['0.1', '1/10 speed'],
        ['1', 'Real time'],
        ['5', '5 times faster']
      ].map(([v, s]) => E('option', { value: v }, s))
    );
    this.speed.value = '1';
    this.clock = E('output', { class: 'clock', 'aria-label': 'Time in the simulation' }, '0.0 s');
    this.bUndo = B({ icon: 'undo', label: 'Undo', key: AS.mac ? '⌘ Z' : 'Ctrl Z', on: () => this.undo() });
    this.bRedo = B({ icon: 'redo', label: 'Redo', on: () => this.redo() });
    this.files = new AS.Files(this);
    this.desk = new AS.ClassDesk(this);
    const theme = () => {
      const n = dark() ? 'light' : 'dark';
      document.documentElement.dataset.theme = n;
      AS.store.set('theme', n);
      this.dock.pc.paint();
      this.dock.sc.paint();
    };
    const item = (icon, text, fn, o = {}) => {
      const b = E(
        'button',
        {
          type: 'button',
          role: o.on ? 'menuitemcheckbox' : 'menuitem',
          class: o.class || null,
          onclick: () => {
            menu.hidden = true;
            bF.setAttribute('aria-expanded', 'false');
            fn();
          }
        },
        AS.icon(icon),
        E('span', {}, text, o.sub ? E('small', {}, o.sub) : null),
        o.on ? E('i', { class: 'chk' }, AS.icon('check')) : null
      );
      b.on = o.on;
      return b;
    };
    const real = () => {
      this.syncCode();
      AS.showReal(this);
    };
    const line = c => E('hr', { class: c || '' });
    const menu = E(
      'div',
      { class: 'menu', role: 'menu', 'aria-label': 'File', hidden: true },
      item('save', 'Save as a file', () => this.files.save(), { sub: 'To continue later, or on a different computer' }),
      item('open', 'Open a file', () => this.files.pick(), { sub: 'Continue at the same step' }),
      item('share', 'Share with a link', () => AS.showShare(this)),
      item('plus', 'New project', () => this.newProject()),
      line(),
      item('usb', 'Use a real Uno', () => this.uno.open(), { sub: 'Send the sketch, or test your wires' }),
      item('wire', 'Build it for real', real, { sub: 'The parts and the wires, one after the other' }),
      item('info', 'Ports of the Uno', () => AS.portGuide()),
      item('keys', 'Keys', () => this.showKeys()),
      item('book', 'About this page', () => document.getElementById('about').scrollIntoView(), {
        sub: 'The parts, the steps and related pages',
        class: 'aboutitem'
      }),
      item('reset', 'Go back to the original', () => this.resetLesson()),
      line('big'),
      AS.LAYOUTS.map(([k, text, icon, title]) =>
        item(icon, `View: ${text}`, () => this.layout.set(k), {
          on: () => this.layout.k === k,
          sub: title,
          class: 'big'
        })
      ),
      line(),
      item(
        'grid',
        'Show all tools',
        () => {
          AS.store.set('tools', AS.store.get('tools') === 'all' ? '' : 'all');
          this.stage();
        },
        { on: () => AS.store.get('tools') === 'all' }
      ),
      item('sound', 'Sound', () => this.audio.toggle(), { on: () => AS.store.get('sound') !== false }),
      item('moon', 'Dark theme', theme, { on: dark }),
      this.opts.home ? [line(), item('home', 'Home page', () => this.opts.home())] : ''
    );
    const rows = () => [...menu.children].filter(b => b.tagName === 'BUTTON' && b.offsetParent);
    const bF = B({
      icon: 'more',
      text: 'File',
      class: 'quiet filebtn',
      label: 'File',
      on: () => {
        menu.hidden = !menu.hidden;
        bF.setAttribute('aria-expanded', String(!menu.hidden));
        for (const b of menu.children) if (b.on) b.setAttribute('aria-checked', String(!!b.on()));
        if (!menu.hidden) rows()[0].focus();
      }
    });
    bF.setAttribute('aria-haspopup', 'menu');
    bF.setAttribute('aria-expanded', 'false');
    document.addEventListener(
      'pointerdown',
      e => {
        if (!menu.hidden && !menu.parentElement.contains(e.target)) {
          menu.hidden = true;
          bF.setAttribute('aria-expanded', 'false');
        }
      },
      { signal: this.signal }
    );
    menu.addEventListener('keydown', e => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        menu.hidden = true;
        bF.focus();
      }
      const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
      if (d) {
        e.preventDefault();
        const L = rows();
        L[(L.indexOf(document.activeElement) + d + L.length) % L.length].focus();
      }
    });
    this.layout = new AS.Layout(this);
    this.state = E('button', { type: 'button', class: 'sstate', onclick: () => AS.showShare(this) });
    const from = (n, e) => (e.setAttribute('data-from', n), e);
    this.bSave = B({
      icon: 'save',
      text: 'Save',
      label: 'Save',
      class: 'iconish',
      title: 'Keep your work: a file or a link',
      on: e => (e.shiftKey ? this.files.save() : AS.showShare(this))
    });
    this.bOpen = B({
      icon: 'open',
      text: 'Open',
      label: 'Open',
      class: 'iconish',
      title: 'Open a file and continue',
      on: () => this.files.pick()
    });
    this.bLook = B({
      icon: 'book',
      text: 'Look it up',
      label: 'Look it up',
      class: 'iconish look',
      title: 'Find a function or a word',
      key: 'F1',
      on: () => this.look.open()
    });
    this.bReal = B({
      icon: 'usb',
      text: 'Use a real Uno',
      label: 'Use a real Uno',
      class: 'iconish realb',
      on: () => this.uno.click()
    });
    this.bUndo.classList.add('quiet');
    this.bRedo.classList.add('quiet');
    t.append(
      E(
        'div',
        { class: 'tl' },
        B({ icon: 'book', text: 'Lessons', label: 'Lessons', class: 'quiet lessonsb', on: () => this.toLessons() }),
        E('div', { class: 'rel' }, bF, menu),
        E('div', { class: 'ptitle' }, this.name, this.state),
        this.desk.button,
        this.files.input,
        this.files.zone
      ),
      E('div', { class: 'tc' }, this.bRun, from(7, this.bPause), from(7, this.speed), from(7, this.clock)),
      E(
        'div',
        { class: 'tr' },
        this.bUndo,
        this.bRedo,
        this.bReal,
        this.bSave,
        this.bOpen,
        this.bLook,
        from(6, this.layout.el)
      )
    );
  }
  // The button "Lessons": first the step panel, then the list.
  toLessons() {
    const here = AS.small() ? document.body.dataset.tab === 'learn' : this.layout.k === 'learn';
    this.toggleLessons(true);
    this.setTab('learn');
    if (here || !this.learn.lesson) this.learn.showList();
  }

  // ---------- The tools grow with the lessons ----------
  // The number of the lesson that decides which tools show. 99 = all tools.
  get level() {
    if (this.cur.type !== 'lesson' || AS.store.get('tools') === 'all') return 99;
    const L = AS.lessons,
      top = L.reduce((n, l, i) => (this.learn.complete(l) ? i + 1 : n), 0);
    return Math.max(L.findIndex(l => l.id === this.cur.id) + 1, top + 1);
  }
  stage() {
    const n = this.level,
      seen = AS.store.get('seen') || {},
      now = this.cur.type === 'lesson' ? AS.lessons.findIndex(l => l.id === this.cur.id) + 1 : 0;
    document.body.dataset.stage = n < 99 ? 'some' : 'all';
    document.querySelectorAll('[data-from]').forEach(e => {
      const f = +e.dataset.from;
      e.classList.toggle('late', f > n && !this.needs.has(e));
      e.classList.toggle('newtool', e.tagName === 'BUTTON' && f > 1 && f === now && n < 99 && !seen[f]);
    });
    if (this.trayLevel !== n) {
      this.trayLevel = n;
      this.drawTray();
    }
    this.bReal.hidden = this.cur.type === 'lesson' && !this.uno.port;
    this.dock.staged(n);
  }
  // A tool that the present state needs shows at once.
  need(e) {
    if (this.needs.has(e)) return;
    this.needs.add(e);
    e.classList.remove('late');
  }
  // On a small screen: shows the view where the next action is.
  stepView() {
    if (!AS.small() || !this.learn.lesson) return;
    const s = this.learn.step,
      t = s && this.coach.target();
    this.setTab(!s ? 'learn' : !this.coach.list.length && t && (t.code || t.edit) ? 'code' : 'work');
  }
  // One line of help at the top of the bench. It goes away with its own button or after a run.
  tell(text, o = {}) {
    this.msgbar?.remove();
    const b = (this.msgbar = AS.el(
      'div',
      { class: 'msgbar', role: 'status' },
      AS.icon(o.icon || 'info'),
      AS.el('p', {}, o.title ? AS.el('b', {}, o.title + ' ') : null, AS.touch(text)),
      (o.buttons || []).map(([t, fn]) => AS.btn({ text: t, on: fn })),
      AS.btn({ icon: 'close', label: 'Close this message', class: 'quiet', on: () => b.remove() })
    ));
    b.first = o.first;
    this.$('stage').append(b);
    if (o.ms) setTimeout(() => b.remove(), o.ms);
  }
  // One line about the present place, for the window "Keep your work".
  where() {
    const L = this.learn,
      l = L.lesson,
      s = l && (L.worked || L.run.current()),
      n = s ? l.steps.findIndex(q => q.id === s.id) + 1 : 0;
    const t = l
      ? (l.hours ? l.title : `Lesson ${AS.lessons.indexOf(l) + 1}`) +
        (L.finished ? ', complete' : `, ${l.hours ? 'stage' : 'step'} ${n} of ${l.steps.length}`)
      : this.name.value || 'My project';
    return `${t}. ${this.state.textContent}.`;
  }
  // The text below the name: where the work is.
  saved2() {
    if (!this.state) return;
    const f = this.filed,
      same = f && f.sig === this.full(),
      [k, icon, t] = this.warned
        ? ['bad', 'warn', 'Not saved. Click Save to keep a file.']
        : f && same
          ? [
              'good',
              'check',
              `Saved as a file at ${new Date(f.t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`
            ]
          : f
            ? ['warn', 'file', 'Changed after your last file']
            : ['', 'check', AS.sync.server ? 'Saved on this computer' : 'Saved in this browser'];
    if (this.state.textContent === t) return;
    this.state.className = 'sstate ' + k;
    this.bSave.dataset.state = k;
    this.state.replaceChildren(AS.icon(icon), AS.el('span', {}, t));
  }
  codebar() {
    const E = AS.el,
      B = AS.btn,
      c = this.$('codebar');
    this.msg = E('span', { class: 'cmsg', role: 'status' });
    const step = (i, l, m, k) => B({ icon: i, text: l, on: () => this.sim.step(m), key: k });
    this.dbg = E(
      'div',
      { class: 'dbg', hidden: true },
      B({ icon: 'run', text: 'Continue', on: () => this.resume(), key: 'F8' }),
      step('step', 'Step', 'over', 'F10'),
      step('into', 'Step in', 'into', 'F11'),
      step('out', 'Step out', 'out')
    );
    c.append(
      (this.codeTitle = E('h2', {}, 'Sketch')),
      (this.viewSwitch = E('div', { class: 'seg views', role: 'group', 'aria-label': 'View of the sketch' })),
      this.msg,
      this.dbg,
      (this.wordChip = B({ icon: 'book', text: ' ', class: 'quiet wordchip', on: () => this.look.word() })),
      B({ icon: 'tidy', label: 'Correct the indents', class: 'quiet', on: () => this.editor.tidy() }),
      (this.err = E('div', { class: 'errbar', role: 'alert', hidden: true }))
    );
    this.wordChip.hidden = true;
  }
  // The strip above the code: what is wrong and how to correct it. at once: after a click on Run.
  showError(c, now) {
    clearTimeout(this._et);
    const e = this.err,
      d = c.ok ? null : c.diagnostics.find(q => q.severity === 'error');
    if (!d) {
      e.hidden = true;
      return;
    }
    if (e.hidden && !now) {
      this._et = setTimeout(() => this.showError(c, true), 1600);
      return;
    }
    const calm = AS.calm();
    e.hidden = false;
    e.replaceChildren(
      AS.icon('error'),
      AS.el(
        'div',
        {},
        AS.el('strong', {}, d.hint || `Line ${d.line}: ${d.message}`),
        d.hint ? AS.el('small', {}, `Line ${d.line}. The compiler says: ${d.message}`) : null
      ),
      AS.btn({ text: 'Show the line', on: () => this.editor.goto(d.line, d.col || 1) })
    );
    if (now === 'run' && !calm)
      e.animate(
        [0, -5, 5, -3, 3, 0].map(x => ({ transform: `translateX(${x}px)` })),
        { duration: 320 }
      );
  }
  /** The first circuit error of a run. A part that broke comes before the pin that drives it. */
  circuitError(L) {
    // The circuit of a step is not complete while marks are open.
    if (this.sim.state !== 'running' || (this.coach.on && this.coach.list.length)) return null;
    const errors = L.filter(q => q.severity === 'error' && q.source !== 'code' && q.refs[0]);
    return errors.find(q => q.refs[0].part) || errors[0];
  }
  // The first circuit error of a run: a card on the bench, beside the part.
  callout(L) {
    // The panel of the multimeter shows the error. A card can cover the wire that the person must click.
    const p = !this.ws.meter.open && this.circuitError(L),
      key = p ? p.code + JSON.stringify(p.refs[0]) : '';
    if (key === this._co) return;
    this._co = key;
    this.call?.remove();
    this.call = null;
    if (!p) return;
    const r = p.refs[0],
      part = this.project.parts.find(q => q.id === r.part) || this.project.parts.find(q => q.kind === 'uno'),
      pin = r.uno !== undefined && AS.geom.pinPos(part, AS.pinName(r.uno)),
      b = pin ? { x: pin.x, y: pin.y, w: 0, h: 0 } : this.ws.bounds([part]),
      E = AS.el,
      c = (this.call = E(
        'div',
        { class: 'callout', role: 'alert' },
        AS.icon('error'),
        E('div', {}, E('strong', {}, p.message), p.fix ? E('p', {}, AS.touch(p.fix)) : null),
        AS.btn({
          icon: 'close',
          label: 'Close this message',
          class: 'quiet',
          on: () => c.remove()
        })
      ));
    this.ws.root.append(c);
    const R = this.ws.root,
      s = this.ws.screen(b.x + b.w / 2, b.y),
      e = this.ws.screen(b.x + b.w / 2, b.y + b.h),
      up = s.y - c.offsetHeight - 14 > (this.coach.bar.hidden ? 8 : 70),
      x = AS.util.clamp(s.x - 60, 8, R.clientWidth - c.offsetWidth - 8);
    c.classList.toggle('below', !up);
    c.style.left = x + 'px';
    c.style.top =
      AS.util.clamp(up ? s.y - c.offsetHeight - 12 : e.y + 12, 8, R.clientHeight - c.offsetHeight - 8) + 'px';
    c.style.setProperty('--tail', AS.util.clamp(s.x - x, 16, c.offsetWidth - 16) + 'px');
  }
  tray() {
    const E = AS.el,
      t = this.$('tray'),
      common = ['led', 'resistor', 'button', 'pot', 'ldr', 'buzzer', 'servo', 'capacitor'],
      cats = ['Common', 'Basic', 'Input', 'Output', 'Chip', 'Robot', 'Board'],
      L = AS.parts.all().filter(d => !d.hidden);
    let cat = 'Common',
      q = '',
      was = '';
    const few = () => this.level < 6,
      groups = () => (few() ? ['All parts'] : cats),
      list = E('div', { class: 'items', role: 'list' }),
      tabs = E('div', { class: 'cats', role: 'group', 'aria-label': 'Kinds of parts' }),
      se = E('input', {
        type: 'search',
        placeholder: 'Search parts',
        'aria-label': 'Search parts',
        oninput: () => {
          q = se.value.trim().toLowerCase();
          draw();
        }
      });
    const card = d => {
      const b = E(
        'button',
        { type: 'button', class: 'item', title: d.about, 'data-kind': d.kind },
        AS.thumb(d.kind),
        E('span', {}, d.name)
      );
      this.dragItem(b, d.kind);
      return E('div', { role: 'listitem' }, b);
    };
    // At the side there is space for all groups, one below the other.
    const drawSide = () => {
      const y = list.scrollTop;
      list.textContent = '';
      if (this.coach.step) {
        const box = E('div', { class: 'grp' });
        this.coach.tray(box);
        list.append(E('h3', {}, this.learn.lesson?.hours ? 'This stage' : 'This step'), box);
      }
      for (const c of cats.slice(1))
        list.append(E('h3', {}, c), E('div', { class: 'grp' }, L.filter(d => d.category === c).map(card)));
      list.scrollTop = y;
    };
    const draw = () => {
      const step = this.coach.step || (this.learn.lesson && this.learn.mode);
      if (!step && cat === 'This step') cat = 'Common';
      if (!q && this.side) return drawSide();
      tabs.textContent = '';
      if (few() && cat !== 'This step') cat = 'All parts';
      if (!few() && cat === 'All parts') cat = 'Common';
      for (const c of (step ? ['This step'] : []).concat(groups()))
        tabs.append(
          E(
            'button',
            {
              type: 'button',
              'aria-pressed': String(!q && c === cat),
              onclick: () => {
                cat = c;
                q = se.value = '';
                draw();
              }
            },
            c !== 'This step' ? c : `Parts for this ${this.learn.lesson?.hours ? 'stage' : 'step'}`
          )
        );
      list.textContent = '';
      list.scrollLeft = 0;
      if (!q && cat === 'This step') {
        this.coach.tray(list);
        return;
      }
      const S = q
        ? L.filter(d =>
            (d.name + ' ' + d.kind + ' ' + (d.chip || '') + ' ' + ((d.bom && d.bom.text) || ''))
              .toLowerCase()
              .includes(q)
          )
        : cat === 'Common'
          ? common.map(k => AS.parts.get(k))
          : cat === 'All parts'
            ? cats.slice(1).flatMap(k => L.filter(d => d.category === k))
            : L.filter(d => d.category === cat);
      list.append(...(this.side ? [E('div', { class: 'grp' }, S.map(card))] : S.map(card)));
      if (!S.length) list.append(E('p', { class: 'dim' }, `No part has the name ${q}.`));
      list.scrollLeft = 0;
    };
    t.append(
      E('div', { class: 'traybar' }, E('strong', {}, 'Parts'), tabs, (se.setAttribute('data-from', 6), se)),
      list,
      E('div', { class: 'bin', 'aria-hidden': 'true' }, AS.icon('trash'), 'Release here to remove the part')
    );
    draw();
    t.setAttribute('data-from', 2);
    this.drawTray = draw;
    // Shows the parts of the lesson step. pick: select the tab "This step" too.
    this.trayStep = pick => {
      const id = this.coach.id;
      if (pick && id && (!this.coach.step || !AS.quiet(this.coach.step) || this.coach.on)) {
        cat = 'This step';
        q = se.value = '';
      } else if (id !== was && !id && !this.learn.lesson) cat = 'Common';
      const same = id === was;
      was = id;
      if (cat === 'This step' || pick || (this.side && (id || !same))) draw();
    };
  }
  /** True if the parts are at the left side and not below the circuit. */
  get side() {
    return document.body.classList.contains('sideparts');
  }
  // Follows a drag that starts on a card. o.start: the drag starts. o.move and o.end: the pointer is over the work area.
  dragCard(b, o) {
    const ws = this.ws,
      over = e => {
        const r = ws.svg.getBoundingClientRect();
        return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
      },
      at = e => ws.grid(e.pointerType === 'mouse' || o.exact ? e : { clientX: e.clientX, clientY: e.clientY - 34 });
    b.addEventListener('dragstart', e => e.preventDefault());
    b.addEventListener('pointerdown', e => {
      if (e.button) return;
      const sx = e.clientX,
        sy = e.clientY,
        id = e.pointerId;
      let moved = false;
      const move = q => {
        if (q.pointerId !== id) return;
        const dx = q.clientX - sx,
          dy = q.clientY - sy;
        if (!moved && Math.hypot(dx, dy) > 6) {
          // A finger that moves along the list scrolls it.
          const along = this.side ? Math.abs(dy) > Math.abs(dx) : Math.abs(dx) > Math.abs(dy);
          if (q.pointerType !== 'mouse' && along && b.closest('.items')) return end();
          if (!o.start()) return end();
          moved = true;
          document.body.classList.add('dragging');
        }
        if (moved) {
          if (over(q)) o.move(at(q));
          else o.out(q);
        }
      };
      const up = q => {
        if (q.pointerId !== id) return;
        end();
        if (!moved) return;
        this.skip = true;
        setTimeout(() => {
          this.skip = false;
        }, 0);
        if (over(q)) o.end(at(q));
        o.stop();
      };
      const stop = q => {
          if (q.pointerId === id) {
            end();
            o.stop();
          }
        },
        end = () => {
          document.body.classList.remove('dragging');
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', up);
          window.removeEventListener('pointercancel', stop);
        };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', stop);
    });
  }
  dragItem(b, kind, key) {
    // drag to the work area, or click here and then click there
    const ws = this.ws,
      go = () => {
        if (document.body.dataset.tab === 'learn' && innerWidth <= 900) this.setTab('work');
        return ws.startPlacing(kind, key);
      };
    this.dragCard(b, {
      start: go,
      move: g => {
        ws.chip(null);
        ws.movePlacing(g);
      },
      out: e => {
        const q = ws.placing;
        if (!q) return;
        q.v.g.style.display = 'none';
        ws.marks(null);
        const [ox, oy] = ws.hold();
        ws.chip(q.part, e.clientX, e.clientY - (e.pointerType === 'mouse' ? 0 : 34), ox, oy);
      },
      end: g => {
        ws.movePlacing(g);
        ws.dropPlacing();
      },
      stop: () => {
        ws.chip(null);
        ws.stopPlacing();
      }
    });
    b.addEventListener('click', e => {
      if (this.skip) return;
      if (go() && e.detail === 0) {
        const r = ws.svg.getBoundingClientRect();
        this.autoPlace(r);
      } else if (document.body.dataset.tab) document.body.dataset.tab = 'work';
    });
  }
  dragWire(b, a) {
    // a card of a wire: its first end is in place already, the pointer has the second end
    const ws = this.ws,
      go = () => {
        if (document.body.dataset.tab === 'learn' && innerWidth <= 900) this.setTab('work');
        ws.cancel();
        ws.startWire({ ...a.a });
        return !!ws.pending;
      };
    this.dragCard(b, {
      exact: true,
      start: go,
      move: g => ws.drawPending(g),
      out: () => {},
      end: g => {
        const t = ws.target(g);
        if (t) ws.finishWire(t);
      },
      stop: () => ws.cancelPending()
    });
    b.addEventListener('click', e => {
      if (this.skip || !go()) return;
      if (e.detail === 0) ws.finishWire(ws.pending.goal ? ws.pending.goal.to : a.b);
    });
  }
  autoPlace() {
    // keyboard: the first free place on the board
    const ws = this.ws,
      goal = ws.placing.goal;
    if (goal) {
      const [ox, oy] = ws.hold();
      ws.movePlacing({ x: goal.x + ox, y: goal.y + oy });
      ws.dropPlacing();
      return;
    }
    const bb = this.project.parts.find(p => p.kind.startsWith('breadboard')),
      d = AS.parts.get(ws.placing.part.kind);
    if (d.free || !bb) {
      const b = ws.bounds();
      ws.movePlacing({ x: b.x + b.w + AS.partBox(d.kind).w / 2 + 2, y: b.y + b.h / 2 });
      ws.dropPlacing();
      return;
    }
    const focus = () => {
      const v = ws.sel && ws.views.get(ws.sel.part);
      if (v) v.g.focus();
    };
    for (const y of [10, 7, 4])
      for (let x = 3; x < 28; x++) {
        ws.movePlacing({ x: bb.x + x, y: bb.y + y });
        const p = { ...ws.placing.part, x: ws.placing.land.x, y: ws.placing.land.y };
        if (
          ws.placing.land.ok &&
          AS.geom.pinsOf(p).every(q => ws.nl.holes.has(q.x + ',' + q.y)) &&
          !this.project.parts.some(o => !AS.geom.isSocket(o.kind) && Math.abs(o.x - p.x) < 5 && Math.abs(o.y - p.y) < 3)
        ) {
          ws.dropPlacing();
          focus();
          return;
        }
      }
    ws.dropPlacing();
    focus();
  }
  narrow() {
    const n = this.$('tabs'),
      T = [
        ['learn', 'Step', 'book'],
        ['work', 'Circuit', 'wire'],
        ['code', 'Code', 'tidy']
      ];
    const set = k => {
      document.body.dataset.tab = k;
      T.forEach(([t], i) => n.children[i].setAttribute('aria-pressed', String(t === k)));
      this.ws.auto && this.ws.fitAll();
    };
    T.forEach(([k, t, i]) =>
      n.append(AS.el('button', { type: 'button', onclick: () => set(k) }, AS.icon(i), AS.el('span', {}, t)))
    );
    // On a small screen the Run button is at the bottom, near the thumb.
    const home = this.bRun.parentElement,
      small = matchMedia('(max-width: 900px)'),
      right = this.bUndo.parentElement,
      put = () => {
        const on = small.matches;
        if (on) {
          n.append(this.bRun);
          this.$('top').append(this.coach.bar);
          this.ws.tools.prepend(this.bUndo, this.bRedo);
        } else {
          home.prepend(this.bRun);
          this.ws.root.append(this.coach.bar);
          right.prepend(this.bUndo, this.bRedo);
        }
      };
    small.addEventListener('change', put, { signal: this.signal });
    put();
    // The keyboard of a phone takes half of the screen. The editor gets the space that stays.
    const v = window.visualViewport;
    v?.addEventListener(
      'resize',
      () => {
        const open = small.matches && v.height < innerHeight * 0.78;
        document.body.classList.toggle('kbd', open);
        this.$('lab').style.setProperty('--vh', open ? v.height + 'px' : '100dvh');
      },
      { signal: this.signal }
    );
    // The signs that are hard to find on a phone keyboard.
    this.$('editor').append(
      AS.el(
        'div',
        { class: 'keyrow', role: 'group', 'aria-label': 'Signs for code' },
        [...';(){}="<>/'].map(c =>
          AS.el(
            'button',
            { type: 'button', onpointerdown: e => e.preventDefault(), onclick: () => this.editor.ins(c) },
            c
          )
        )
      )
    );
    this.setTab = set;
    set('work');
  }
  splits() {
    const main = this.$('main'),
      code = this.$('code'),
      s = AS.store.get('split') || {},
      set = () => {
        if (s.w) main.style.setProperty('--codew', s.w + 'px');
        if (s.b) main.style.setProperty('--blockw', s.b + 'px');
        if (s.h) code.style.setProperty('--dockh', s.h + 'px');
      };
    set();
    const make = (el, k, cur, min, max) => {
      const go = v => {
        s[k === 'w' && this.blocks.open ? 'b' : k] = Math.round(AS.util.clamp(v, min, max()));
        set();
        AS.store.set('split', s);
      };
      el.addEventListener('pointerdown', e => {
        el.setPointerCapture(e.pointerId);
        const a = k === 'w' ? e.clientX : e.clientY,
          b = cur();
        const mv = q => go(b + a - (k === 'w' ? q.clientX : q.clientY)),
          up = () => {
            el.removeEventListener('pointermove', mv);
            el.removeEventListener('pointerup', up);
          };
        el.addEventListener('pointermove', mv);
        el.addEventListener('pointerup', up);
      });
      el.addEventListener('keydown', e => {
        const d = { ArrowLeft: 20, ArrowUp: 20, ArrowRight: -20, ArrowDown: -20 }[e.key];
        if (d) {
          e.preventDefault();
          go(cur() + d);
        }
      });
    };
    make(
      this.$('splitV'),
      'w',
      () => code.offsetWidth,
      300,
      () => innerWidth * 0.6
    );
    make(
      this.$('splitH'),
      'h',
      () => this.$('dock').offsetHeight,
      90,
      () => code.offsetHeight - 160
    );
  }
  showKeys() {
    const E = AS.el,
      m = AS.mac ? '⌘' : 'Ctrl',
      K = [
        [m + ' Enter', 'Run or stop'],
        [m + ' Z', 'Undo'],
        [m + ' S', 'Save as a file'],
        [m + ' U', 'Send to a real Uno'],
        ['F1', 'Look up the word at the cursor'],
        [m + ' K', 'Look it up'],
        ['R', 'Turn the selected part'],
        ['I', 'Explain the selected part'],
        ['Delete', 'Remove the selected items'],
        ['Esc', 'Cancel'],
        ['Arrows', 'Move the selected items'],
        ['Shift and drag', 'Select the items in a frame'],
        ['Shift and click', 'Add an item to the selection'],
        ['S', 'Frame tool on or off'],
        [m + ' A', 'Select all items'],
        [m + ' C, X, V', 'Copy, cut and paste'],
        [m + ' D', 'Duplicate the selected items'],
        ['Space and drag', 'Move the view'],
        ['+, − and 0', 'Zoom in, zoom out and show all'],
        ['F8', 'Continue'],
        ['F9', 'Set a stop point on this line'],
        ['F10', 'Step'],
        ['F11', 'Step in'],
        [m + ' /', 'Make a comment of the line'],
        ['Shift and click', 'Keep a push button down while the sketch runs'],
        ['Esc, then Tab', 'Go out of the code editor'],
        ['Up and down', 'Go to the next block, or to the next place'],
        ['M or C', 'Move or copy the selected block'],
        ['Enter', 'Change the fields of the block, or put it in the place']
      ],
      d = E(
        'dialog',
        { class: 'small' },
        E('h2', {}, 'Keys'),
        E(
          'table',
          { class: 'keys' },
          E(
            'tbody',
            {},
            K.map(([k, t]) => E('tr', {}, E('th', { scope: 'row' }, E('kbd', {}, k)), E('td', {}, t)))
          )
        ),
        E('div', { class: 'row end' }, AS.btn({ text: 'Close', on: () => d.close() }))
      );
    document.body.append(d);
    d.addEventListener('close', () => d.remove());
    d.showModal();
  }

  // ---------- Project ----------
  snapshot() {
    return JSON.stringify({ parts: this.project.parts, wires: this.project.wires });
  }
  full() {
    return JSON.stringify({ parts: this.project.parts, wires: this.project.wires, code: this.editor.code });
  }
  /** One undo step with the code, the stop lines and the cursor. */
  step(code = this.editor.code, at = [this.editor.ta.selectionStart, this.editor.ta.selectionEnd]) {
    return JSON.stringify({ ...JSON.parse(this.snapshot()), code, stops: [...this.editor.bps], at });
  }
  push(before) {
    this.undoL.push(before);
    let size = this.undoL.reduce((n, s) => n + s.length, 0);
    while (this.undoL.length > STEPS.most || (this.undoL.length > STEPS.least && size > STEPS.letters))
      size -= this.undoL.shift().length;
    this.redoL = [];
    this.undoButtons();
  }
  undoButtons() {
    this.bUndo.disabled = this.blocks.back.disabled = !this.undoL.length;
    this.bRedo.disabled = this.blocks.again.disabled = !this.redoL.length;
  }
  commit(before) {
    if (before === this.snapshot()) {
      this.ws.render();
      return;
    }
    this.push(before);
    this.learn.begin();
    this.changed();
  }
  restore(s) {
    const o = JSON.parse(s);
    this.project.parts = o.parts;
    this.project.wires = o.wires;
    if (o.code !== undefined && o.code !== this.editor.code) {
      this.editor.putBack(o.code, o.stops, o.at);
      this.compile();
    }
    this.changed();
  }
  undo() {
    this.jump(this.undoL, this.redoL);
  }
  redo() {
    this.jump(this.redoL, this.undoL);
  }
  jump(a, b) {
    this.ws.cancelPending();
    this.ws.stopPlacing();
    this.typing = null;
    let s = a.pop();
    while (s && this.isNow(s)) s = a.pop();
    if (!s) return this.undoButtons();
    b.push(JSON.parse(s).code !== undefined ? this.step() : this.snapshot());
    this.restore(s);
  }
  /** True if this step changes nothing. */
  isNow(s) {
    const { parts, wires, code = this.editor.code } = JSON.parse(s);
    return code === this.editor.code && JSON.stringify({ parts, wires }) === this.snapshot();
  }
  /** Undo and Redo of the full project, for a field that has its own undo in the browser. */
  undoKey(e) {
    const k = e.key.toLowerCase();
    if (!(e.metaKey || e.ctrlKey) || e.altKey || (k !== 'z' && k !== 'y')) return false;
    e.preventDefault();
    e.stopPropagation();
    k === 'z' && !e.shiftKey ? this.undo() : this.redo();
    return true;
  }
  changed() {
    if (this.msgbar?.first && !this.isEmpty()) this.msgbar.remove(); // The tip for an empty bench.
    this.learn.touched = true;
    this.sim.update(this.project);
    this.ws.render();
    this.arena.sync();
    this.saveSoon();
    this.undoButtons();
    this.pdirty = true;
    this.learn.poll();
    this.coach.sync();
    this.saved2();
    this.uno.show();
    if (this.ws.auto) this.ws.fitAll();
    if (this.ws.sel) this.inspect(this.ws.sel);
  }
  load(p, cur) {
    if (this.sim.state !== 'idle') this.sim.stop();
    this.project = p;
    this.cur = cur;
    this.uno.done = '';
    this.needs = new Set();
    this.filed = AS.store.get('filed.' + AS.slotOf(cur));
    this.desk.sync();
    this.msgbar?.remove();
    this.sim.project = p;
    this.sim.circuit = null;
    this.sim.held.clear();
    this.sim.R = null;
    this.sim.runProblems.clear();
    this.undoL = [];
    this.redoL = [];
    this.typing = null;
    this.ws.meter.set(false);
    this.ws.cancel();
    this.ws.group.clear();
    this.ws.sel = null;
    this.inspect(null);
    this.editor.setCode(p.code);
    this.blocks.load();
    this.dock.onSerial('', true);
    this.compile();
    const l = /lesson|build/.test(cur.type) && AS.itemOf(cur),
      n = AS.lessons.indexOf(l) + 1;
    this.lessonId = cur.type === 'free' && !cur.task ? null : AS.slotOf(cur);
    const x = AS.examples.find(q => q.id === cur.id),
      g = cur.type === 'challenge' && AS.challenges.find(q => q.id === cur.id);
    this.name.value = l ? (n ? `${n}. ${l.title}` : l.title) : g ? g.title : x ? x.title : p.name;
    this.name.readOnly = !!l || !!g;
    this.arena.track(!!g);
    p.name = this.name.value;
    if (l) this.learn.start(l);
    else {
      this.learn.leave();
      if (g) this.learn.play(g);
      else this.learn.showList();
    }
    this.ws.auto = true;
    this.changed();
    this.learn.touched = false;
    this.learn.why();
    this.stage();
    this.$('tabs').children[0].querySelector('span').textContent = l ? (n ? 'Step' : 'Stage') : g ? 'Goal' : 'Lessons';
    this.$('tabs').children[1].querySelector('span').textContent = g ? 'Track' : 'Circuit';
    this.codeTitle.textContent = this.level < 6 ? 'Sketch (your code)' : 'Sketch';
    this.err.hidden = true;
    this.welcome();
    this.ws.fitAll();
    AS.store.set('cur', cur);
    this.time();
    this.address();
  }
  address() {
    if (this.opts.onOpen) this.opts.onOpen(this.cur, this.name.value || 'My project');
  }
  // The first help in a place with no lesson steps.
  welcome() {
    const x = this.cur.type === 'example' && AS.examples.find(q => q.id === this.cur.id);
    if (x)
      this.tell('This is a complete project. Click Run. Then change a number in the sketch and see what happens.', {
        title: x.title + '.'
      });
    else if (this.cur.type === 'free' && this.isEmpty() && !AS.store.get('tip.free')) {
      const go = fn => () => {
        AS.store.set('tip.free', true);
        fn();
      };
      this.tell('1. Drag a part to the breadboard. 2. Drag from a pin to a hole to make a wire. 3. Click Run.', {
        title: 'Start here.',
        icon: 'bulb',
        first: true,
        buttons: [
          [
            'Open an example',
            go(() => (this.toggleLessons(true), this.setTab('learn'), this.learn.showList('projects')))
          ],
          ['Go to lesson 1', go(() => this.openLesson(AS.lessons[0]))]
        ]
      });
    }
  }
  open(cur, make) {
    this.saveNow();
    this._sv = null;
    this.load(AS.cleanProject(AS.store.get('p.' + AS.slotOf(cur))) || make(), cur);
  }
  openLesson(l) {
    this.open({ type: 'lesson', id: l.id }, () => l.start());
    this.toggleLessons(true);
    this.setTab('learn');
  }
  openBuild(p) {
    this.open({ type: 'build', id: p.id }, () => p.start());
    this.toggleLessons(true);
    this.setTab('learn');
  }
  openChallenge(c) {
    this.open({ type: 'challenge', id: c.id }, () => c.start());
    this.toggleLessons(true);
    this.setTab('learn');
  }
  openExample(x) {
    this.open({ type: 'example', id: x.id }, () => x.make());
    this.setTab('work');
    this.dock.show(['charge'].includes(x.id) ? 'plot' : 'serial');
  }
  freeId() {
    return { type: 'free', id: 'free-' + Date.now().toString(36) };
  }
  openMine(id) {
    this.open({ type: 'free', id }, () => AS.newProject());
    this.setTab('work');
  }
  newProject() {
    if (this.cur.type !== 'free' || this.cur.task || !this.isEmpty()) this.open(this.freeId(), () => AS.newProject());
    this.setTab('work');
  }
  removeMine(id) {
    AS.store.set(
      'mine',
      this.mine().filter(q => q.id !== id)
    );
    AS.store.del('p.' + id);
    if (AS.slotOf(this.cur) === id) this.load(AS.newProject(), this.freeId());
    this.learn.list();
  }
  removeTask(place) {
    const open = this.cur.task === place;
    AS.classWork.remove(place);
    delete this.learn.prog[AS.slotOf({ task: place })];
    this.learn.keep();
    if (open) this.load(AS.newProject(), this.freeId());
    this.learn.list();
  }
  // A new circuit and sketch in the same project. Undo goes back.
  replace(p) {
    this.push(this.step());
    if (this.sim.state !== 'idle') this.sim.stop();
    this.project.parts = p.parts;
    this.project.wires = p.wires;
    this.editor.setCode(p.code);
    this.ws.select(null);
    this.compile();
    this.ws.auto = true;
    this.changed();
  }
  resetLesson() {
    const l = this.learn.lesson,
      g = this.learn.game;
    this.replace(AS.classWork.start(this.cur));
    if (g) {
      g.run.reset();
      g.show();
    }
    if (l) {
      this.learn.run.done.clear();
      this.learn.run.h.resetRun();
      this.learn.save();
      this.learn.touched = false;
      this.learn.show();
      this.coach.reset();
      this.coach.sync();
    }
    if (l) {
      this.learn.begun = this.learn.chal = false;
      this.learn.passed = [];
      this.learn.show();
      this.coach.sync();
    }
    AS.toast(AS.touch('This is the original. Click Undo to go back.'));
  }
  // l: a lesson with its step s, or a challenge.
  showAnswer(l, s) {
    if (!s) {
      this.replace(l.solution());
      this.learn.game.run.reset();
      this.learn.game.draw();
      AS.toast('This is one answer. Click Run to see it. Undo brings your work back.');
      return;
    }
    this.learn.helped = true;
    this.replace(JSON.parse(JSON.stringify(s.sol ? s.sol() : l.solution())));
    this.learn.run.h.resetRun();
    this.learn.poll();
    AS.toast(
      s.run
        ? 'This is one answer. Read it, then click Run. Undo brings your work back.'
        : 'This is one answer. Undo brings your work back.'
    );
  }
  saveSoon() {
    clearTimeout(this._st);
    this._st = setTimeout(() => this.saveNow(), 600);
  }
  // The list of the own projects: [{ id, name, t }], the newest first.
  mine() {
    const L = AS.store.get('mine');
    return Array.isArray(L) ? L.filter(q => q && /^free(-\w+)?$/.test(q.id)).sort((a, b) => b.t - a.t) : [];
  }
  isEmpty() {
    const p = this.project;
    return p.parts.length <= 2 && !p.wires.length && !p.name && this.editor.code === AS.newProject().code;
  }
  saveNow() {
    clearTimeout(this._st);
    if (!this.editor) return;
    this.project.code = this.editor.code;
    if (this.cur.type === 'free' && !this.cur.task) {
      const L = this.mine(),
        e = L.find(q => q.id === this.cur.id),
        s = JSON.stringify(this.project);
      if (e || !this.isEmpty()) {
        if (s !== this._sv || !e)
          AS.store.set(
            'mine',
            L.filter(q => q !== e).concat({ id: this.cur.id, name: this.project.name, t: Date.now() })
          );
        this._sv = s;
      }
    }
    if (!AS.store.set('p.' + AS.slotOf(this.cur), this.project) && !this.warned) {
      this.warned = true;
      AS.toast('The browser cannot save. Click Save to keep a file.', 'bad');
    }
    this.saved2();
  }

  // ---------- Code ----------
  syncCode() {
    this.project.code = this.editor.code;
    this.compile();
  }
  textChanged({ before, by, at }) {
    this.project.code = this.editor.code;
    this.markStale();
    if (by === 'typing') this.typed(before, at);
    if (by !== 'app') this.codeChanged();
  }
  /** One undo step is one word, or letters that the person removes one after the other. A pause also ends it. */
  typed(before, [from, to]) {
    const now = performance.now(),
      { code } = this.editor,
      way = code.length - before.length,
      last = this.typing,
      more =
        last &&
        this.undoL.at(-1) === last.step &&
        now - last.time < PAUSE &&
        from === to &&
        from === last.end &&
        way === last.way &&
        (way === -1 ||
          (before === code.slice(0, from) + code.slice(from + 1) &&
            !NEW_WORD.test(code.slice(Math.max(0, from - 1), from + 1)))),
      step = more ? last.step : this.step(before, [from, to]);
    // An example of the code guide has its step already.
    if (noCursor(this.undoL.at(-1)) === noCursor(step)) this.undoL[this.undoL.length - 1] = step;
    else this.push(step);
    this.typing = { step, way, time: now, end: this.editor.ta.selectionStart };
  }
  codeChanged() {
    this.saveSoon();
    this.learn.begin();
    if (this.learn.lesson) this.coach.nudge();
    clearTimeout(this._ct);
    this._ct = setTimeout(() => {
      this.uno.show();
      this.compile();
      this.learn.touched = true;
      this.learn.poll();
      this.coach.sync();
    }, 400);
  }
  /** The board runs an older sketch. Its line numbers do not agree with the text. The button changes to "Run again". */
  markStale() {
    if (this.sim.state === 'idle' || this.stale) return;
    this.stale = true;
    this.editor.setExec(0);
    if (this.learn.lesson) this.trayStep();
    this.runLabel();
    this.status();
  }
  compile() {
    clearTimeout(this._ct);
    const idle = this.sim.state === 'idle',
      c = idle ? this.sim.compile() : AS.cpp.compile(this.editor.code);
    this.editor.setMarkers(c.diagnostics);
    this.showError(c);
    if (c.ok) {
      this.editor.meta = c.meta;
      this.editor.valid = new Set(c.meta.stmtLines);
    }
    this.codeOk = c.ok;
    if (this.learn.lesson && this.learn.mode) this.coach.beat();
    this.pdirty = true;
    this.checkSoon();
    return c;
  }

  // The server checks the sketch with a real C++ compiler. The simulator does not wait for the result.
  checkSoon() {
    const code = this.editor.code;
    if (code === this.cpp.code) return;
    this.cpp = { code: null, list: [], status: '' };
    clearTimeout(this._cpt);
    if (!this.codeOk) return;
    this._cpt = setTimeout(async () => {
      const r = await AS.checkCpp(code, this.signal);
      if (!r || this.signal.aborted || this.editor.code !== code) return;
      this.cpp = {
        code,
        status: r.status,
        compiler: r.compiler,
        list: r.diagnostics.map(d => ({
          code: 'CPP',
          severity: 'warn',
          source: 'code',
          message: `The C++ compiler says: ${d.message}`,
          fix: d.severity === 'error' ? 'The simulator can run this sketch. The Arduino IDE cannot compile it.' : '',
          refs: [{ line: d.line, col: d.col }]
        }))
      };
      this.pdirty = true;
    }, 900);
  }

  // ---------- Run ----------
  toggleRun() {
    if (this.sim.state === 'idle' || this.stale) this.run();
    else this.sim.stop();
  }
  run() {
    this.learn.begin();
    this.learn.touched = true;
    this.audio.wake();
    this.project.code = this.editor.code;
    if (this.sim.state !== 'idle') this.sim.stop();
    this.stale = false;
    this.ws.cancelPending();
    this.dock.old = {};
    this.compile();
    this.sim.setBreakpoints(this.editor.bps);
    this.editor.setExec(0);
    if (this.learn.run) this.learn.run.h.resetRun();
    this.coach.ran = this.coach.ready();
    if (!this.sim.start()) {
      const p = this.sim.problems().find(q => q.severity === 'error'),
        c = AS.cpp.compile(this.editor.code);
      this.pdirty = true;
      if (!c.ok) {
        this.layout.needCode();
        this.setTab('code');
        this.showError(c, 'run');
      } else {
        this.dock.show('prob');
        AS.toast(p ? p.message : 'The sketch cannot start.', 'bad');
      }
      if (p) this.showProblem(p);
      return;
    }
    if (AS.small() && document.body.dataset.tab === 'learn') this.setTab('work');
    if (this.dock.cur === 'prob') this.dock.show(this.level < 4 ? 'look' : 'serial');
    if (this.dock.cur === 'look' && this.level < 4 && !this.dock.set) this.dock.close(true);
    this.dock.sendRow();
    this.sim.speed = +this.speed.value;
    this.last = 0;
    this.ws.controls();
    this.ws.render();
  }
  resume() {
    this.editor.setExec(0);
    this.sim.resume();
  }
  onState() {
    const s = this.sim.state,
      run = s !== 'idle';
    this.dock.hint();
    if (!run) this.stale = false;
    this.runLabel();
    this.bPause.disabled = !(s === 'running' || s === 'paused');
    this.bPause.setAttribute('aria-pressed', s === 'paused');
    document.body.dataset.run = s;
    this.dbg.hidden = s !== 'paused';
    if (s === 'paused') {
      const d = this.sim.debugInfo();
      this.editor.setExec(d && !this.stale ? d.line : 0, true);
      this.dock.vars(true);
      if (this.editor.bps.size) {
        this.layout.needCode();
        this.dock.show('vars');
      }
    } else if (s === 'error') {
      this.layout.needCode();
      this.editor.setExec(this.stale ? 0 : this.sim.errorLine, true);
      this.dock.show('prob');
    } else this.editor.setExec(0);
    this.status();
    if (this.ws.nl) {
      this.ws.controls();
      for (const [id, v] of this.ws.views) v.update(this.sim.part(id), this.sim);
      this.ws.diagram.frame();
    }
    this.arena.frame();
    this.audio.frame();
    this.pdirty = true;
    if (s === 'paused') this.dock.vars(true);
    if (this.trayStep) {
      if (s === 'running') this.coach.used = new Set();
      this.coach.sync();
      if (this.learn.lesson) this.trayStep(); // Its text depends on the run.
    }
  }
  runLabel() {
    const run = this.sim.state !== 'idle',
      t = this.stale ? 'Run again' : run ? 'Stop' : 'Run';
    this.bRun.replaceChildren(AS.icon(run && !this.stale ? 'stop' : 'run'), AS.el('span', {}, t));
    this.bRun.setAttribute('aria-label', t);
    this.bRun.classList.toggle('on', run && !this.stale);
  }
  status() {
    const s = this.sim.state;
    this.msg.className = 'cmsg' + (s === 'error' ? ' bad' : '');
    this.msg.textContent =
      s === 'paused'
        ? `Paused at line ${this.editor.exec}`
        : s === 'error'
          ? 'Stopped by an error'
          : this.stale
            ? AS.touch('You changed the sketch. Click Run again.')
            : '';
  }
  press(id, down, key) {
    this.sim.press(id, down, key);
    if (this.sim.state === 'idle' && !key) {
      this.ws.views.get(id)?.update(this.sim.part(id) || { st: { down }, props: {} }, this.sim);
      this.ws.meter.show();
    }
    if (down) this.coach.operated(id);
  }
  setProp(id, k, v) {
    this.sim.setProp(id, k, v);
    this.coach.operated(id);
    const e = this.ws.views.get(id),
      p = this.project.parts.find(q => q.id === id);
    if (e && p) {
      e.sig = p.kind + JSON.stringify(p.props);
      e.update(this.sim.part(id), this.sim);
    }
    this.ws.diagram.frame();
    document.querySelectorAll(`[data-ctl="${id}.${k}"]`).forEach(c => c._set(v));
    if (k === 'map') this.arena.sync();
    this.live();
    this.saveSoon();
  }
  showProblem(p) {
    const r = p.refs.find(q => q.line && p.source !== 'circuit') || p.refs[0];
    if (!r) return;
    if (r.line) {
      this.layout.needCode();
      this.setTab('code');
      this.editor.goto(r.line, r.col || 1);
    } else if (r.part) {
      this.setTab('work');
      this.ws.reveal(r);
    } else if (r.wire) {
      this.setTab('work');
      this.ws.select({ wire: r.wire });
    } else if (r.uno !== undefined) {
      this.setTab('work');
      const u = this.project.parts.find(q => q.kind === 'uno');
      this.ws.highlight({ part: u.id, pin: AS.pinName(r.uno) });
    }
  }

  loop(t) {
    if (this.signal.aborted) return;
    requestAnimationFrame(q => this.loop(q));
    const dt = this.last ? t - this.last : 16;
    this.last = t;
    this.n++;
    const S = this.sim;
    if (S.state === 'running') {
      S.frame(dt, this.tick || (this.tick = () => this.learn.tick()));
      this.ws.frame(this.n);
      this.arena.frame();
      if (this.n % 6 === 0) {
        if (this.learn.view === 'lesson') this.learn.why();
        if (this.learn.lesson) this.coach.beat();
        if (this.learn.game) this.learn.game.frame();
        this.time();
        this.live();
      }
    } else if (S.state === 'paused' && this.n % 12 === 0) {
      this.ws.frame(this.n);
      this.learn.poll();
      this.time();
      this.live();
    }
    this.ws.meter.frame(this.n);
    this.audio.frame();
    this.dock.frame(this.n);
    if (this.pdirty && (this.n % 8 === 0 || S.state === 'idle')) {
      this.pdirty = false;
      const L = S.problems().concat(this.cpp.list);
      this.dock.problems(L);
      this.callout(L);
      this.ws.setBadges(
        L.filter(p => p.source !== 'code' && p.severity !== 'info').flatMap(p =>
          p.refs
            .filter(r => r.part || r.uno !== undefined)
            .map(r =>
              r.part ? { part: r.part, sev: p.severity } : { part: 'uno', pin: AS.pinName(r.uno), sev: p.severity }
            )
        )
      );
    }
  }
  time() {
    const s = this.sim.us / 1e6,
      x = s < 1 && this.sim.speed < 1 ? (s * 1000).toFixed(2) + ' ms' : s.toFixed(1) + ' s';
    const slow =
      this.sim.state === 'running' && this.sim.rate < 0.9 && this.sim.speed >= 1
        ? `, ${Math.round(this.sim.rate * this.sim.speed * 100)} %`
        : '';
    this.clock.textContent = x + slow;
  }

  // ---------- Selected part ----------
  onSelect(s) {
    this.inspect(s);
  }
  control(p, c, small) {
    const E = AS.el,
      fmt = c.fmt || (v => String(v));
    if (c.type === 'button')
      return E(
        'button',
        {
          type: 'button',
          class: 'btn',
          onclick: () => {
            if (this.sim.state === 'idle') {
              AS.toast('Click Run first.');
              return;
            }
            this.sim.act(p.id, c.act);
          }
        },
        c.label
      );
    if (c.type === 'toggle') {
      const b = E('button', {
        type: 'button',
        class: 'btn',
        'data-ctl': p.id + '.' + c.prop,
        onclick: () => this.setProp(p.id, c.prop, !p.props[c.prop])
      });
      b._set = v => {
        b.textContent = v ? 'Right' : 'Left';
      };
      b._set(p.props[c.prop]);
      return E('label', { class: 'ctlrow' }, E('span', {}, c.label), b);
    }
    const lo = c.log ? Math.log(c.min) : c.min,
      hi = c.log ? Math.log(c.max) : c.max,
      r = E('input', {
        type: 'range',
        min: String(lo),
        max: String(hi),
        step: String(c.log ? (hi - lo) / 400 : c.step || 1),
        'aria-label': `${p.id} ${c.label}`,
        oninput: () => this.setProp(p.id, c.prop, c.log ? Math.exp(+r.value) : +r.value)
      }),
      o = E('output', {});
    const l = E(
      'label',
      { class: 'ctlrow' + (small ? ' s' : ''), 'data-ctl': p.id + '.' + c.prop },
      E('span', {}, c.label),
      r,
      o
    );
    l._set = v => {
      const x = String(c.log ? Math.log(v) : v);
      if (document.activeElement !== r || Math.abs(+r.value - +x) > (hi - lo) / 200) r.value = x;
      o.textContent = fmt(+v);
      r.setAttribute('aria-valuetext', fmt(+v));
    };
    l._set(p.props[c.prop]);
    return l;
  }
  inspect(s) {
    const E = AS.el,
      B = AS.btn,
      I = this.insp;
    I.hidden = !s;
    I.textContent = '';
    this.liveEl = null;
    if (!s) return;
    if (this.ws.group.many) {
      const ids = this.ws.group.parts,
        b = this.ws.bounds(ids.size ? this.project.parts.filter(q => ids.has(q.id)) : null);
      I.classList.toggle('left', this.ws.screen(b.x + b.w / 2, 0).x > this.ws.root.clientWidth / 2);
      I.append(...this.ws.group.panel());
      return;
    }
    if (s.wire) {
      const w = this.project.wires.find(q => q.id === s.wire);
      if (!w) return;
      const edit = fn => {
        const b = this.snapshot();
        fn();
        this.commit(b);
      };
      I.append(
        E('header', {}, E('strong', {}, 'Wire'), B({ icon: 'close', label: 'Close', on: () => this.ws.select(null) })),
        E('p', {}, `${AS.placeName(this.project, w.a)} to ${AS.placeName(this.project, w.b)}`),
        E(
          'div',
          { class: 'swatches', role: 'group', 'aria-label': 'Color' },
          ['#d5342b', '#2b2f33', ...AS.WIRE_COLORS].map(c =>
            E('button', {
              type: 'button',
              style: 'background:' + c,
              'aria-label': AS.colorName(c),
              title: AS.colorName(c),
              'aria-pressed': String(w.color === c),
              onclick: () =>
                edit(() => {
                  w.color = c;
                })
            })
          )
        ),
        E(
          'div',
          { class: 'row' },
          w.via.length
            ? B({
                text: 'Remove corners',
                on: () =>
                  edit(() => {
                    w.via = [];
                  })
              })
            : null,
          B({ icon: 'trash', text: 'Delete', on: () => this.ws.remove() })
        )
      );
      return;
    }
    const p = this.project.parts.find(q => q.id === s.part);
    if (!p) return;
    const bx = this.ws.bounds([p]),
      cx = this.ws.screen(bx.x + bx.w / 2, 0).x;
    I.classList.toggle('left', cx > this.ws.root.clientWidth / 2);
    const d = AS.parts.get(p.kind),
      sock = AS.geom.isSocket(p.kind),
      set = (k, v) => {
        const b = this.snapshot();
        this.sim.setProp(p.id, k, v);
        this.commit(b);
      };
    I.append(
      E(
        'header',
        {},
        E('strong', {}, d.name),
        E('span', { class: 'dim' }, p.id),
        B({ icon: 'close', label: 'Close', on: () => this.ws.select(null) })
      )
    );
    const ctl = new Set(d.controls.map(c => c.prop));
    for (const k in d.props) {
      const t = d.props[k],
        v = p.props[k];
      if (ctl.has(k)) continue;
      if (t.type === 'enum')
        I.append(
          E(
            'label',
            { class: 'field' },
            E('span', {}, t.label),
            E(
              'select',
              { onchange: e => set(k, e.target.value) },
              t.values.map(x =>
                E(
                  'option',
                  { value: x, selected: x === v },
                  (t.names && t.names[x]) || x + (t.unit ? ' ' + t.unit : '')
                )
              )
            )
          )
        );
      else if (t.type === 'bool')
        I.append(
          E(
            'label',
            { class: 'field check' },
            E('input', { type: 'checkbox', checked: !!v, onchange: e => set(k, e.target.checked) }),
            E('span', {}, t.label)
          )
        );
      else if (t.type === 'text') {
        let was = null;
        const i = E('textarea', {
          rows: '4',
          maxlength: String(t.max),
          onfocus: () => {
            was = this.snapshot();
          },
          oninput: () => {
            p.props[k] = i.value;
            this.ws.render();
            this.saveSoon();
          },
          // One step of Undo for the full text. The panel must stay, because the next click can be in it.
          onblur: () => {
            if (was && was !== this.snapshot()) {
              this.push(was);
            }
            was = null;
          }
        });
        i.value = v;
        I.append(E('label', { class: 'field tall' }, E('span', {}, t.label), i));
      } else if (t.type === 'time') {
        let was = null;
        const put = x => {
            if (AS.clock.read(x) !== null) this.setProp(p.id, k, x.length < 19 ? x + ':00' : x);
          },
          i = E('input', {
            type: 'datetime-local',
            step: '1',
            min: '2000-01-01T00:00:00',
            max: '2099-12-31T23:59:59',
            onfocus: () => {
              was = this.snapshot();
            },
            oninput: () => put(i.value),
            // One step of Undo for the full time.
            onblur: () => {
              if (was && was !== this.snapshot()) {
                this.push(was);
              }
              was = null;
            }
          });
        i.value = v;
        I.append(
          E('label', { class: 'field tall' }, E('span', {}, t.label), i),
          B({ text: 'Set the clock to this time', on: () => put(i.value) }),
          B({
            text: 'Use the time of this computer',
            on: () => {
              const d = new Date();
              set(k, AS.clock.text(Math.floor(d / 1000) - d.getTimezoneOffset() * 60));
            }
          })
        );
      } else if (t.type === 'number') {
        const f = x => (k === 'ohms' ? AS.util.ohms(x) : x + ' ' + t.unit),
          i = E('input', {
            type: 'number',
            value: String(v),
            min: String(t.min),
            max: String(t.max),
            step: 'any',
            onchange: () => {
              const n = parseFloat(i.value);
              if (Number.isFinite(n)) set(k, AS.util.clamp(n, t.min, t.max));
              else i.value = v;
            }
          });
        I.append(
          E('label', { class: 'field' }, E('span', {}, t.label), i, E('span', {}, t.unit)),
          E(
            'div',
            { class: 'presets' },
            t.presets.map(x =>
              E('button', { type: 'button', 'aria-pressed': String(x === v), onclick: () => set(k, x) }, f(x))
            )
          )
        );
        if (k === 'ohms') I.append(E('p', { class: 'dim' }, `Color bands: ${AS.bands(v).join(', ')}.`));
      }
    }
    for (const c of d.controls) I.append(this.control(p, c));
    this.liveEl = E('p', { class: 'livev' });
    this.liveP = p.id;
    I.append(this.liveEl, E('p', { class: 'dim' }, d.about));
    if (p.kind !== 'uno')
      I.append(
        E(
          'div',
          { class: 'row' },
          sock || !d.pins.length ? null : B({ icon: 'rotate', text: 'Turn', key: 'R', on: () => this.ws.rotate() }),
          d.single
            ? null
            : B({
                icon: 'copy',
                label: 'Duplicate',
                key: AS.mac ? '⌘ D' : 'Ctrl D',
                on: () => this.ws.group.duplicate()
              }),
          B({ icon: 'trash', text: 'Delete', on: () => this.ws.remove() })
        )
      );
    this.live();
  }
  /** The text field of the selected note gets the keyboard. */
  editNote() {
    // The mouse press that puts the note must end first, because it takes the focus.
    setTimeout(() => this.insp.querySelector('textarea')?.focus(), 0);
  }
  live() {
    // measured values of the selected part
    if (!this.liveEl) return;
    const P = this.sim.part(this.liveP),
      s = P && this.sim.state !== 'idle' ? P.st : null;
    let t = '';
    const ma = i => (Math.abs(i * 1000) < 0.05 ? '0' : (i * 1000).toFixed(1)) + ' mA',
      V = (a, b) => (P.net[a].v - P.net[b].v).toFixed(2) + ' V';
    if (s)
      switch (P.def.kind) {
        case 'led':
          t = s.burned ? 'This LED is burned.' : `Current: ${ma(s.i)}. Limit: 20 mA.`;
          break;
        case 'resistor':
          t = `Current: ${ma(Math.abs(s.i || 0))}. Voltage: ${Math.abs(P.net.A.v - P.net.B.v).toFixed(2)} V.`;
          break;
        case 'capacitor':
          t = `Voltage: ${(s.v || 0).toFixed(2)} V.`;
          break;
        case 'motor':
          t = `Speed: ${Math.round(Math.abs(s.rpm))} rpm. Current: ${ma(Math.abs(s.i || 0))}.`;
          break;
        case 'battery':
          t = `Current: ${ma(s.i || 0)}.`;
          break;
        case 'npn':
          t = `Collector current: ${ma(s.i || 0)}. Base: ${V('B', 'E')}.`;
          break;
        case 'servo':
          t = `Angle: ${Math.round(s.angle)}°.`;
          break;
        case 'buzzer':
          t = s.f ? `Tone: ${Math.round(s.f)} Hz.` : 'No sound.';
          break;
        case 'button':
          t = s.down ? 'Down.' : 'Open.';
          break;
        case 'ldr':
          t = `Voltage: ${Math.abs(P.net.A.v - P.net.B.v).toFixed(2)} V.`;
          break;
        case 'tmp36':
        case 'lm35':
        case 'soil':
          t = `Output: ${V('OUT', 'GND')}.`;
          break;
        case 'joystick':
          t = `Left and right: ${V('VRX', 'GND')}. Up and down: ${V('VRY', 'GND')}. Switch: ${s.down ? 'closed' : 'open'}.`;
          break;
        case 'keypad': {
          const k = Object.keys(s.down).filter(q => s.down[q]);
          t = k.length ? `Key ${k.join(', ')}: closed.` : 'No key is pressed.';
          break;
        }
        case 'stepper':
          t = `Angle: ${s.angle.toFixed(1)}°. Speed: ${Math.abs(s.rpm).toFixed(1)} turns per minute.`;
          break;
        case 'ir-receiver':
          t = `Output: ${V('OUT', 'GND')}. ${s.on ? 'It sees light.' : 'It sees no light.'}`;
          break;
        case 'remote': {
          const k = P.def.keys.find(q => q.id === s.last);
          t = k ? `Key ${k.id}: command 0x${k.cmd.toString(16).toUpperCase().padStart(2, '0')}.` : 'Press a key.';
          break;
        }
        case 'relay-module':
          t = s.on ? 'On. COM connects to NO.' : 'Off. COM connects to NC.';
          break;
        case 'oled':
          t = s.pow ? `Pixels on: ${s.lit}. Current: ${s.ma} mA.` : 'No power.';
          break;
        case '74hc595':
          t = `Outputs Q7 to Q0: ${(s.out | 256).toString(2).slice(1)}`;
          break;
      }
    const part = this.project.parts.find(q => q.id === this.liveP);
    if (part && part.kind === 'ds3231') {
      const c = AS.parts.get(part.kind).shown(part, P, !!s);
      t = `${AS.clock.show(c.s)}.${c.lost ? ' The clock lost its time.' : ''}`;
    }
    if (this.liveEl.textContent !== t) this.liveEl.textContent = t;
    this.liveEl.hidden = !t;
  }
  toggleLessons(on = this.layout.k !== 'learn') {
    this.layout.set(on ? 'learn' : this.layout.k && this.layout.k !== 'learn' ? this.layout.k : this.layout.last);
    if (on && !this.learn.view) this.learn.showList();
  }

  // ---------- Keyboard ----------
  keys() {
    document.addEventListener(
      'keydown',
      e => {
        if (document.querySelector('dialog[open]')) return;
        const mod = e.metaKey || e.ctrlKey,
          el = document.activeElement,
          typing = el && /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName) && el.type !== 'range' && el.type !== 'checkbox',
          k = e.key;
        if (mod && k === 'Enter') {
          e.preventDefault();
          if (this.stale) this.run();
          else this.toggleRun();
          return;
        }
        if (mod && k.toLowerCase() === 's') {
          e.preventDefault();
          this.files.save();
          return;
        }
        if (mod && k.toLowerCase() === 'u' && !e.shiftKey && !e.altKey) {
          e.preventDefault();
          this.uno.click();
          return;
        }
        if (k === 'F1' || (mod && k.toLowerCase() === 'k')) {
          e.preventDefault();
          if (k === 'F1' && !this.wordChip.hidden) this.look.word();
          else this.look.open();
          return;
        }
        if (k === 'F8') {
          e.preventDefault();
          if (this.sim.state === 'paused') this.resume();
          return;
        }
        if (k === 'F10' || k === 'F11') {
          if (this.sim.state === 'paused') {
            e.preventDefault();
            this.sim.step(k === 'F10' ? 'over' : 'into');
          }
          return;
        }
        if (k === 'F9') {
          e.preventDefault();
          this.editor.toggleBp(this.editor.caret().line);
          return;
        }
        if (k === 'Escape' && !typing) {
          this.ws.cancel();
          return;
        }
        if (typing) return;
        if (mod && k.toLowerCase() === 'z') {
          e.preventDefault();
          if (e.shiftKey) this.redo();
          else this.undo();
          return;
        }
        if (mod && k.toLowerCase() === 'y') {
          e.preventDefault();
          this.redo();
          return;
        }
        const G = this.ws.group,
          edit = { c: () => G.copy(), x: () => G.cut(), v: () => G.paste(), d: () => G.duplicate(), a: () => G.all() }[
            k.toLowerCase()
          ];
        if (mod) {
          const text = 'cx'.includes(k.toLowerCase()) && String(getSelection());
          if (!edit || text || e.shiftKey || e.altKey) return;
          e.preventDefault();
          edit();
          return;
        }
        const D = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
        if (D && G.many) {
          e.preventDefault();
          G.nudge(...D);
          return;
        }
        if (k === 'Delete' || k === 'Backspace') {
          if (this.ws.sel) {
            e.preventDefault();
            this.ws.remove();
          }
        } else if (k.toLowerCase() === 'r') this.ws.rotate();
        else if (k.toLowerCase() === 'i') this.ws.explainSel();
        else if (k.toLowerCase() === 's') this.ws.setFraming(!this.ws.framing);
        else if (k === '+' || k === '=') this.ws.zoomBy(1.25);
        else if (k === '-') this.ws.zoomBy(1 / 1.25);
        else if (k === '0') this.ws.fitAll(true);
      },
      { signal: this.signal }
    );
  }
};
AS.mac = /Mac|iP(hone|ad)/.test(navigator.platform || navigator.userAgent);
