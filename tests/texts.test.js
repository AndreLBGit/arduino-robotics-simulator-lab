// The texts of the lessons: the writing rule, the yellow marks, and a learner who does exactly what the text says.
export default ({ AS, test, eq, ok }) => {
  const isCode = t => /[;{}]\s*(\/\/.*)?$/.test(t) && !/\. [A-Z]/.test(t);
  const blocks = s => s.text.filter(isCode);
  const line = (code, text) => code.slice(0, code.indexOf(text)).split('\n').length;

  // One sentence for each idea. An instruction has 20 words at most, a description has 25.
  const rule = (t, max, where) => {
    if (isCode(t)) return;
    ok(/[.?!]$/.test(t), `${where}: "${t}" has no full stop`);
    for (const s of t.split(/[.?!:]\s+/)) ok(s.split(/\s+/).length <= max, `${where}: "${s}" is too long`);
    ok(!/\b(please|just|simply|easily|obviously)\b/i.test(t), `${where}: "${t}" has a filler word`);
  };
  test('each lesson has all texts, and they follow the writing rule', () => {
    AS.lessons.forEach(l => {
      const W = l.id;
      for (const k of ['make', 'made', 'words', 'intro', 'wrap']) ok(l[k] && l[k].length, `${W} has no ${k}`);
      ok(l.intro.length <= 2, W + ' has a long start text');
      ok(!/[.]$/.test(l.made), W + ': "made" is a part of a sentence');
      for (const t of [l.make, ...l.intro, ...l.wrap, ...(l.more || []), ...(l.real || [])]) rule(t, 25, W);
      for (const id of l.words) ok(AS.words.get(id), `${W}: the word ${id} is not in the word list`);
      for (const s of l.steps.concat(l.challenge || [])) {
        const w = `${W} ${s.id || 'challenge'}`;
        ok(s.title && !/[.]$/.test(s.title), w + ' has no title');
        ok(s.title.split(' ').length <= 6, w + ' has a long title');
        ok(s.see, w + ' does not say what you see');
        s.text.forEach(t => rule(t, 20, w));
        rule(s.see, 25, w);
        if (l.steps.includes(s)) {
          ok(s.because, w + ' does not say why');
          rule(s.because, 25, w);
        }
        if (s.hint && !s.hint.includes('\n')) rule(s.hint.replace(/[^.?!;)]$/, '$&.'), 25, w);
        if (s.try) rule(s.try, 25, w);
      }
    });
  });
  test('each word has one short text', () => {
    for (const w of AS.words.all) {
      ok(w.say.split(/\. /).length <= 3, w.id + ' is too long');
      for (const s of w.say.split(/\. /)) ok(s.split(/\s+/).length <= 25, `${w.id}: "${s}" is too long`);
    }
  });
  test('"Click Run" is the first action only when the code stays as it is', () => {
    for (const l of AS.lessons)
      for (const s of l.steps) {
        const code = [].concat(s.at || []).some(a => a.code);
        if (/^Click Run/.test(s.text[0])) ok(!code, `${l.id} ${s.id}: the code changes before Run`);
        if (code) ok(/Click Run|click Run/.test(s.text.join(' ')), `${l.id} ${s.id} does not say when to click Run`);
      }
  });

  // ---------- A learner follows the text ----------
  const inside = (code, fn, text) => {
    const a = code.indexOf('{', code.indexOf(`void ${fn}()`)) + 1;
    let d = 1,
      b = a;
    for (; d; b++) d += code[b] === '{' ? 1 : code[b] === '}' ? -1 : 0;
    return code.slice(0, a) + '\n' + text + '\n' + code.slice(b - 1);
  };
  const put = {
    change: (code, from, to) => (ok(code.includes(from), 'not in the sketch: ' + from), code.split(from).join(to)),
    above: (code, at, text) => put.change(code, at, text + '\n\n' + at),
    below: (code, at, text) => put.change(code, at, at + '\n' + text),
    inside,
    end: (code, text) => code + '\n' + text + '\n',
    // "line 7": the text of the lesson and the sketch must have the same number.
    line: (code, n, at) => (eq(line(code, at), n, `the text "${at}" is not in line ${n}`), code)
  };
  // One entry for each step with a change of the code: (code, blocks of the text, hint) => new code
  const DO = {
    'L01 fast': c => put.change(c, '1000', '200'),
    'L03 code': (c, b, h) => {
      const [g, y] = h.split('\n\n');
      return put.change(put.change(c, '// Add the green light here.', g), '// Add the yellow light here.', y);
    },
    'L04 count': (c, b) => inside(put.above(c, 'void setup()', b[0]), 'loop', b[1]),
    'L05 pull': c =>
      put.change(put.line(c, 5, 'pinMode(BUTTON'), 'pinMode(BUTTON, INPUT)', 'pinMode(BUTTON, INPUT_PULLUP)'),
    'L07 half': c => put.change(c, '20', '128'),
    'L07 fade': (c, b) => inside(c, 'loop', b[0]),
    'L08 map': (c, b) => put.change(put.line(c, 7, 'int bright'), 'int bright = value;', b[0]),
    'L09 code': (c, b) => put.below(put.line(c, 8, 'Serial.println(light);'), 'Serial.println(light);', b[0]),
    'L10 temp': (c, b) =>
      put.change(
        put.below(put.line(c, 7, 'float voltage'), 'float voltage = value * 5.0 / 1024;', b[0]),
        'Serial.println(voltage)',
        'Serial.println(temperature)'
      ),
    'L11 run': c => put.change(put.line(c, 13, 'analogWrite(GREEN'), 'GREEN, 0)', 'GREEN, 80)'),
    'L11 fn': (c, b) => put.end(inside(c, 'loop', b[1]), b[0]),
    'L12 array': (c, b) => inside(put.above(c, 'void setup()', b[0]), 'setup', b[1]),
    'L13 sweep': (c, b) => inside(c, 'loop', b[0]),
    'L14 speed': (c, b) => inside(c, 'loop', b[0]),
    'L15 cm': c => put.change(put.line(c, 16, 'Serial.println(time)'), 'println(time)', 'println(time / 58)'),
    'L16 temp': (c, b) => inside(c, 'loop', b[0]),
    'L17 one': (c, b) => {
      const four = '  digitalWrite(8, HIGH);\n  delay(500);\n  digitalWrite(8, LOW);\n  delay(500);';
      return put.change(put.above(c, 'void setup()', b[0]), four, b[1]);
    },
    'L17 two': (c, b, h) => {
      const [top, setup, loop] = h.split(/\n\n\/\/ in \w+\(\):\n/);
      c = put.change(put.above(c, 'void setup()', top), 'void setup() {', 'void setup() {\n' + setup);
      return put.change(c, 'void loop() {', 'void loop() {\n' + loop);
    },
    'L18 fix': (c, b) => {
      c = put.line(c, 16, 'if (state != lastState)');
      return put.change(put.above(c, 'void setup()', b[0]), 'if (state != lastState) {', b[1]);
    },
    'L19 fsm': (c, b, h) => {
      const [g, y] = h.split('case YELLOW:\n').map(t => t.replace('case GREEN:\n', '').replace(/\s*break;\s*$/, ''));
      c = put.change(put.change(c, 'digitalWrite(8, HIGH);\n', ''), '// If the button is down: change to YELLOW.', g);
      c = put.change(c, '// Yellow light. After 1 second: change to RED.', y);
      const r = 'digitalWrite(9, LOW);\ndigitalWrite(10, HIGH);\nif (t > 3000) {\nstate = GREEN;\nsince = millis();\n}';
      return put.change(c, '// Red light. After 3 seconds: change to GREEN.', r);
    },
    'L20 isr': (c, b) => {
      c = put.change(put.line(c, 1, 'int count = 0;'), 'int count = 0;', b[0]);
      c = put.below(c, 'pinMode(2, INPUT_PULLUP);', b[1]);
      return put.end(put.change(c, '  if (digitalRead(2) == LOW) {\n    count++;\n  }\n', ''), b[2]);
    },
    'L21 count': (c, b) => inside(c, 'loop', b[0]),
    'L22 all': (c, b) => inside(put.above(c, 'void setup()', b[0]), 'loop', b[1]),
    'L23 three': (c, b, h) => {
      const [setup, loop] = h.replace('// in setup():\n', '').split('\n\n// in loop():\n');
      c = put.below(put.below(c, 'Blinker red(10, 200);', b[0]), 'red.begin();', setup);
      return put.below(c, 'red.update();', loop);
    },
    // The learner looks for the correct time. Three trials are sufficient here.
    'L24 turn': (c, b) =>
      [500, 400, 350].map(n =>
        put.below(
          put.change(put.line(c, 17, 'delay(1000);'), 'delay(1000);', 'delay(2000);'),
          'delay(2000);',
          b[0].replace('500', n)
        )
      ),
    'L25 avoid': (c, b, h) => put.change(c, '// If the distance is too small: go back and turn.', h),
    'L26 follow': (c, b, h) => {
      const [top, loop] = h.replace(/ +\/\/ above setup\(\)/, '').split('\n\n// in loop():\n');
      return put.change(put.above(c, 'void setup()', top), 'drive(150, 150);', loop);
    }
  };
  const pass = (L, step, code) => {
    const p = JSON.parse(JSON.stringify(step.sol ? step.sol() : L.solution()));
    p.code = code;
    const sim = new AS.Sim(p),
      run = new AS.LessonRun(L, sim),
      acts = (step.do || []).slice();
    for (const s of L.steps) {
      if (s === step) break;
      run.done.add(s.id);
    }
    run.h.resetRun();
    sim.compile();
    ok(sim.compiled.ok, 'does not compile: ' + JSON.stringify(sim.compiled.diagnostics[0]) + '\n' + code);
    ok(sim.start(), 'does not start');
    while (sim.ms < (step.runMs || 3000) && sim.state === 'running' && !run.done.has(step.id)) {
      sim.runFor(20);
      while (acts.length && acts[0][0] <= sim.ms) {
        const [, a, id, k, v] = acts.shift();
        if (a === 'set') sim.setProp(id, k, v);
        else sim.press(id, a === 'press');
      }
      run.poll();
      if (run.error) throw run.error;
    }
    return run.done.has(step.id) ? '' : run.why[step.id] || 'the check failed';
  };
  for (const L of AS.lessons)
    test(`${L.id}: the text gives a sketch that works`, () => {
      let code = L.start().code;
      for (const s of L.steps) {
        const id = `${L.id} ${s.id}`,
          marks = [].concat(s.at || []).filter(a => a.code);
        if (!marks.length) {
          ok(!DO[id], id + ' has no mark');
          continue;
        }
        ok(DO[id], id + ': the test does not know this step');
        for (const m of marks.slice(0, 1))
          ok(code.includes(m.code), `${id}: the mark "${m.code}" is not in the sketch`);
        const tries = [].concat(DO[id](code, blocks(s), s.hint || '')),
          why = [];
        const good = tries.find(c => {
          const w = pass(L, s, c);
          if (w) why.push(w);
          return !w;
        });
        ok(good, `${id}: ${why.join(' / ')}`);
        code = good;
        // After the change no yellow mark stays, so the next mark is the Run button.
        for (const m of marks)
          ok(
            m.until ? new RegExp(m.until).test(code) : !code.includes(m.code),
            `${id}: the mark "${m.code}" does not go away`
          );
      }
    });
};
