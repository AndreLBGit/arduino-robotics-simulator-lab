// Work that does not reach its goal must not be complete. Each case changes the answer of a lesson, project or challenge.
// ITEM=L07 limits it to one item. PART=0/10 runs one tenth of the cases. WIRES=1 removes each wire, one at a time.
// Without it, each answer loses only its first important wire from a pin of the Uno, and each run gets two times the
// time of the answer. With it, each run gets its full time.
export default ({ AS, test, ok }) => {
  const { ITEM, PART, WIRES } = process.env,
    [part, parts] = (PART || '0/1').split('/').map(Number);

  // These changes do not touch the goal in the text, so the work is still complete.
  const HARMLESS = {
    L01: /no (parts|wires)$/, // The light is on the board of the Uno.
    L02: /extra task: .*(LED2|R2\b|\.9-|a15-)/, // The first LED is sufficient for the lesson.
    L04: /no (parts|wires)$/, // The goal is a text in the Serial tab.
    L06: /extra task: .*(LED1|R1\b|constant|\b8-|a22-)/, // The lesson before the extra task has no LED.
    L10: /LED1|R1\b|constant|\b8-|a23-/, // The LED is for the extra task.
    L12: /empty loop/, // The melody is in setup().
    L20: /extra task: no bb1$/, // The extra task needs only a wire on the Uno.
    L18: /LED1|R1\b|constant|\b8-|a18-|HIGH and LOW/, // The goal is the count. A count at the release is also correct.
    L23: /BTN1|\b2-|a29-/, // The button is for the extra task.
    L24: /empty loop|5V-BOT1|GND1-BOT1/, // The way is in setup(). The motors have their own battery.
    L25: /pins of ENA and IN1/, // The robot still drives 3 meters with no contact.
    L26: /pins of (ENA and IN1|LEFT and MID|MID and RIGHT)/ // The robot still follows the line to the goal.
  };
  // A robot reaches its goal without the wires of the sensors that the sketch does not need, and without the pins for driving back.
  const SPARE = /IN2|IN4|TRIG|ECHO|LEFT|MID|RIGHT/;

  const setArgument = (code, name, value) =>
    code.replace(
      new RegExp(`\\b${name}\\(((?:[^()]|\\([^()]*\\))*),(?:[^(),]|\\([^()]*\\))*\\)`, 'g'),
      (_, first) => `${name}(${first}, ${value})`
    );
  const constant = (code, level, pwm) => setArgument(setArgument(code, 'digitalWrite', level), 'analogWrite', pwm);

  // One wrong place in the sketch. Each case breaks a sentence in the text of the item: [name, old code, new code, state].
  // The state is "part" if it is not here.
  const NO_SAVE = ['nothing goes into the EEPROM', /EEPROM\.update\([^;]*;/g, ';'];
  const WRONG_CODE = {
    L03: [['yellow stays on', 'digitalWrite(YELLOW, LOW);', '']],
    L05: [
      ['the LED stays on after the release', 'digitalWrite(LED, LOW);', ''],
      ['the LED is on until the press', '== LOW', '== HIGH']
    ],
    L19: [
      ['yellow comes before the press', 'digitalRead(2) == LOW', 'digitalRead(2) == HIGH'],
      ['yellow comes with no button', 'digitalRead(2) == LOW', 'true']
    ],
    'b-reaction': [
      ['the wrong player gets the point', '? 1 : 2', '? 2 : 1'],
      ['player 1 always wins', '? 1 : 2', '? 1 : 1', 'look'] // The game of player 1 is correct.
    ],
    'b-parking': [
      ['no green and no yellow pixels', /, (0, 120|120, 80), 0\);/g, ', 150, 0, 0);', 'look'],
      ['no yellow pixels', ', 120, 80, 0);', ', 150, 0, 0);', 'look']
    ],
    'b-logger': [NO_SAVE],
    'b-arm': [NO_SAVE]
  };
  // The same for the answer of the extra task.
  const WRONG_EXTRA = {
    L05: [['the LED stays on after the release', 'digitalWrite(8, LOW);', '']],
    L19: [['yellow comes before the press', 'digitalRead(2) == LOW', 'digitalRead(2) == HIGH']]
  };
  // The usual mistakes of a beginner, for the lessons with a button, a sensor or a state.
  const INPUT = /digitalRead|analogRead|pulseIn|switch \(/;
  function mistakes(code) {
    if (!INPUT.test(code)) return [];
    const pins = [...code.matchAll(/^const int (\w+) = (\w+);/gm)],
      lows = [...code.matchAll(/digitalWrite\((?!TRIG)[^()]*, LOW\);/g)];
    return [
      ['HIGH and LOW exchanged', code.replace(/== (HIGH|LOW)/g, (_, v) => (v === 'LOW' ? '== HIGH' : '== LOW'))],
      ['empty else', code.replace(/else \{[^{}]*\}/g, 'else {}')],
      ...lows.map(m => [`without ${m[0]}`, code.slice(0, m.index) + code.slice(m.index + m[0].length)]),
      ...pins.slice(1).map((b, i) => {
        const a = pins[i];
        return [
          `pins of ${a[1]} and ${b[1]} exchanged`,
          code.replace(a[0], `const int ${a[1]} = ${b[2]};`).replace(b[0], `const int ${b[1]} = ${a[2]};`)
        ];
      })
    ];
  }

  function wrongWorks(answer, named, usual) {
    const out = [],
      add = (name, change) => {
        const p = structuredClone(answer);
        change(p);
        if (JSON.stringify(p) !== JSON.stringify(answer)) out.push([name, p]);
      },
      wiresOf = (p, id) => p.wires.filter(w => w.a.part === id || w.b.part === id);
    add('no parts', p => {
      p.parts = p.parts.filter(q => q.kind === 'uno');
      p.wires = [];
    });
    add('no wires', p => (p.wires = []));
    add('empty loop', p => (p.code = p.code.replace(/void\s+loop\s*\(\s*\)/, 'void oldLoop()') + '\nvoid loop() {}\n'));
    add('constant high', p => (p.code = constant(p.code, 'HIGH', '255')));
    add('constant low', p => (p.code = constant(p.code, 'LOW', '0')));
    for (const [name, from, to, state = 'part'] of named) {
      add(name, p => (p.code = p.code.replaceAll(from, to)));
      out.at(-1).push(state);
    }
    if (usual) for (const [name, code] of mistakes(answer.code)) add(name, p => (p.code = code));
    const leads = AS.geom.leads(answer);
    for (const q of answer.parts)
      if (q.kind !== 'uno' && (wiresOf(answer, q.id).length || leads.some(l => l.part === q.id)))
        add('no ' + q.id, p => {
          const gone = wiresOf(p, q.id);
          p.wires = p.wires.filter(w => !gone.includes(w));
          p.parts = p.parts.filter(r => r.id !== q.id);
        });
    for (const w of answer.wires)
      add(`no wire ${w.a.part}.${w.a.pin}-${w.b.part}.${w.b.pin}`, p => (p.wires = p.wires.filter(x => x.id !== w.id)));
    return out;
  }

  // A copy of a step that remembers when the answer passes it.
  const timed = s => {
    const copy = {
      ...s,
      check: h => {
        const good = s.check(h);
        if (good) copy.passed = h.t;
        return good;
      }
    };
    return copy;
  };
  // The steps that finished work must prove. Without the other steps, wrong work ends sooner.
  function proofOf(x) {
    const last = x.steps.at(-1),
      keeps = last.keeps || [];
    return {
      ...x,
      id: x.id + '-proof',
      steps: x.steps.filter(s => !s.run || s === last || keeps.includes(s.id)).map(timed),
      challenge: x.challenge && timed(x.challenge)
    };
  }
  const shortened = new Map();
  function shorten(proof, start, answers) {
    if (WIRES || !proof.steps) return null;
    if (!shortened.has(proof))
      shortened.set(
        proof,
        (async () => {
          for (const a of answers) await AS.recheck(start, a, slow);
          for (const s of [...proof.steps, proof.challenge])
            if (s?.passed) s.runMs = Math.min(s.runMs || 3000, 2 * s.passed + 2000);
        })()
      );
    return shortened.get(proof);
  }
  // Without a limit, a slow computer cannot hide a wrong result behind the message about too much time.
  const slow = { maxWork: Infinity };
  const cases = [];
  const collect = (type, list) => {
    for (const x of [...list]) {
      if (ITEM && x.id !== ITEM) continue;
      const last = x.steps?.at(-1),
        proof = x.steps ? AS.listPut(list, proofOf(x)) : x,
        start = { type, id: proof.id },
        answers = [last?.sol ? last.sol() : x.solution(), ...(x.challenge ? [x.challenge.sol()] : [])],
        put = (answer, prefix = '') => {
          const robot = answer.parts.some(p => p.kind === 'robot'),
            list = wrongWorks(answer, (prefix ? WRONG_EXTRA : WRONG_CODE)[x.id] || [], type === 'lesson' && !prefix)
              .map(([name, project, state]) => ({
                state,
                item: x,
                name: prefix + name,
                project,
                start,
                proof,
                answers
              }))
              .filter(c => !HARMLESS[x.id]?.test(c.name) && !(robot && /no wire/.test(c.name) && SPARE.test(c.name))),
            first = list.find(c => /no wire uno\.A?\d/.test(c.name));
          cases.push(...list.filter(c => WIRES || c === first || !c.name.includes('no wire')));
        };
      answers.forEach((a, i) => put(a, i ? 'extra task: ' : ''));
    }
  };
  collect('lesson', AS.lessons);
  collect('build', AS.projects);
  collect('challenge', AS.challenges);

  cases.forEach(({ state, item, name, project, start, proof, answers }, i) => {
    if (i % parts !== part) return;
    test(`Wrong work ${item.id}: ${name}`, async () => {
      await shorten(proof, start, answers);
      const r = await AS.recheck(start, project, slow);
      ok((state ? r.state === state : r.state !== 'complete') && r.problems.length, JSON.stringify(r));
    });
  });
};
