// The code guide. Each example must really run, and each mistake must really be a mistake.
export default ({ AS, test, ok, eq }) => {
  const L = AS.lookup;
  const run = (code, ms = 300) => {
    const p = AS.newProject();
    p.code = code;
    const s = new AS.Sim(p);
    s.compile();
    if (!s.compiled.ok) return s.compiled.diagnostics[0].message + ' line ' + s.compiled.diagnostics[0].line;
    if (!s.start()) return 'does not start';
    s.runFor(ms);
    return s.state === 'error' ? s.problems()[0].message : '';
  };

  test('Code guide: each example compiles and runs', () => {
    for (const e of L.all) {
      const why = run(L.sketch(e));
      ok(!why, `${e.id}: ${why}`);
    }
  });
  test('Code guide: each wrong example gives a message', () => {
    const wrong = L.all.filter(e => e.bad);
    ok(wrong.length >= 4, 'too few mistakes');
    for (const e of wrong) {
      const p = AS.newProject();
      p.code = L.sketch(e, e.bad);
      const s = new AS.Sim(p);
      s.compile();
      ok(e.runs || !s.compiled.ok, e.id + ' compiles');
      ok(s.compiled.diagnostics.length, e.id + ' has no message');
    }
  });
  test('Code guide: the text is short and clear', () => {
    for (const e of L.all) {
      ok(e.say.endsWith('.'), `${e.id}: no full stop`);
      for (const s of e.say.split(/\.\s+/)) ok(s.split(/\s+/).length <= 20, `${e.id}: "${s}" is too long`);
      ok(!/;(?!\s*there)/.test(e.say), `${e.id}: a semicolon in the text`);
      ok(!e.lesson || AS.lessons.some(l => l.id === e.lesson), `${e.id}: no lesson ${e.lesson}`);
    }
    eq(new Set(L.all.map(e => e.id)).size, L.all.length, 'each id is different');
  });
  test('Code guide: a word of the code finds its entry', () => {
    eq(L.of('digitalWrite').id, 'digitalWrite');
    eq(L.of('println', 'Serial').id, 'Serial.println');
    eq(L.of('LOW').id, 'HIGH');
    eq(L.of('sqrt').group, 'more');
    eq(L.of('nothing'), null);
  });
  test('Code guide: the search finds names, signs and plain words', () => {
    const first = q => (L.find(q)[0] || {}).id;
    eq(first('delay'), 'delay');
    eq(first('=='), 'compare');
    eq(first('digitalw'), 'digitalWrite');
    ok(
      L.find('button').some(e => e.id === 'digitalRead'),
      'button'
    );
    ok(
      L.find('buzzer').some(e => e.id === 'tone'),
      'buzzer'
    );
    ok(
      L.find('wait').some(e => e.id === 'delay'),
      'wait'
    );
    ok(L.find('setBrightness').length, 'a function of a library');
    eq(L.find('   ').length, 0);
    eq(L.find('qqqq').length, 0);
  });
  test('Code guide: each function that a lesson uses has an entry', () => {
    const B = AS.cpp.builtins;
    for (const l of AS.lessons)
      for (const p of [l.start(), l.solution && l.solution()].filter(Boolean))
        for (const w of p.code.replace(/\/\/.*|"[^"]*"/g, '').match(/[A-Za-z_]\w*/g) || [])
          if (B.fns[w] || B.keywords.includes(w)) ok(L.of(w), `${l.id}: ${w} has no entry`);
  });
  test('Code guide: Insert puts each example in a correct place', () => {
    const base =
      'int count = 0;\n\nvoid setup() {\n  Serial.begin(9600);\n}\n\nvoid loop() {\n  count++;\n  delay(10);\n}\n';
    for (const e of L.all.filter(q => q.code && q.at !== 'all' && !q.bad)) {
      const r = L.insert(base, e, base.indexOf('count++'));
      ok(r && r.code.includes(e.code.trim().split('\n')[0].trim()), `${e.id}: the code is not in the sketch`);
      eq(run(r.code), '', e.id);
    }
    const again = L.insert(base, L.of('int'), base.indexOf('count++'));
    eq([again.code === base, again.line, again.places], [true, 1, 0], 'code that is there does not go in again');
    eq(L.insert('int a;', L.of('delay'), 0), null, 'a sketch with no loop()');
  });
};
