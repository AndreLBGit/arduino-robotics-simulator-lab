// Project files, the build guide and the text of the lessons.
export default ({ AS, test, near, eq, ok }) => {
  const copy = x => JSON.parse(JSON.stringify(x)),
    all = AS.lessons
      .flatMap(l => [l.start(), l.solution && l.solution(), l.challenge && l.challenge.sol()])
      .concat(AS.examples.map(e => e.make()))
      .filter(Boolean);

  test('a good project does not change', () => {
    for (const p of all) {
      const q = AS.cleanProject(copy(p));
      eq(q.parts, p.parts, 'parts');
      eq(q.wires, p.wires, 'wires');
      eq(q.code, p.code, 'code');
    }
  });
  test('bad data gives null', () => {
    for (const x of [null, 5, 'a', [], {}, { parts: 3 }, { parts: [], wires: [] }, { parts: [], wires: [], code: 4 }])
      eq(AS.cleanProject(x), null);
  });
  test('bad parts, wires and values go away', () => {
    const p = copy(AS.lessons[1].solution()),
      n = p.parts.length,
      w = p.wires.length;
    p.parts.push(
      { id: 'X1', kind: 'rocket', x: 1, y: 1 },
      { id: '<img>', kind: 'led', x: 1, y: 1 },
      { id: 'L9', kind: 'led', x: 'a', y: 1 },
      null,
      copy(p.parts[2])
    );
    p.wires.push(
      null,
      { id: 'q', a: { part: 'uno', pin: '99' }, b: { part: 'bb1', pin: 'a1' } },
      { id: 'r', a: { part: 'none', pin: '1' }, b: { part: 'bb1', pin: 'a1' } }
    );
    p.parts.find(q => q.kind === 'resistor').props.ohms = 'much';
    p.wires[0].color = 'url(x)"';
    const q = AS.cleanProject(p);
    eq(q.parts.length, n, 'parts');
    eq(q.wires.length, w, 'wires');
    ok(typeof q.parts.find(r => r.kind === 'resistor').props.ohms === 'number', 'ohms');
    ok(/^#[0-9a-f]{6}$/i.test(q.wires[0].color), 'color');
  });
  test('color bands', () => {
    eq(AS.bands(220), ['red', 'red', 'brown', 'gold']);
    eq(AS.bands(1000), ['brown', 'black', 'red', 'gold']);
    eq(AS.bands(4700), ['yellow', 'violet', 'red', 'gold']);
    eq(AS.bands(10000), ['brown', 'black', 'orange', 'gold']);
    eq(AS.bands(4.7), ['yellow', 'violet', 'gold', 'gold']);
    eq(AS.bands(1e6), ['brown', 'black', 'green', 'gold']);
  });
  test('build guide: each lesson answer is ready', () => {
    for (const l of AS.lessons) {
      const p = l.solution ? l.solution() : l.start(),
        g = AS.buildGuide(p, new AS.Sim(p)),
        no = g.checks.find(c => !c.ok);
      ok(!no, `${l.id}: ${no && no.text + ' ' + no.fix}`);
      eq(g.rows.filter(r => r.kind === 'wire').length, p.wires.length, l.id + ' wires');
      ok(
        g.rows.every(r => r.how && !/undefined|NaN/.test(r.what + r.how)),
        l.id + ' text'
      );
    }
  });
  test('build guide: the parts list', () => {
    const p = AS.lessons[1].solution(),
      g = AS.buildGuide(p, new AS.Sim(p));
    ok(
      g.parts.some(q => q.n === 1 && /220/.test(q.text)),
      'resistor'
    );
    ok(
      g.parts.some(q => /LED/.test(q.text)),
      'LED'
    );
    eq(g.parts.find(q => /male to male/.test(q.text)).n, p.wires.length, 'wires');
  });
  test('build guide: an LED without a resistor is not ready', () => {
    const p = AS.lessons[1].steps[4].sol(),
      g = AS.buildGuide(p, new AS.Sim(p));
    ok(g.checks.some(c => !c.ok && /resistor/.test(c.text)));
  });

  test('the text is short and simple', () => {
    const bad = [],
      look = (where, t) => {
        if (!t || /^\/\/|[{}]|^\w+[ (.][^]*;\s*$|= .*;/.test(t)) return; // code
        if (/;/.test(t.replace(/`[^`]*`/g, ''))) bad.push(`${where}: semicolon: ${t}`);
        if (/\b(please|simply|just|in order to|utilize|ensure|etc|e\.g\.|i\.e\.)\b/i.test(t))
          bad.push(`${where}: word: ${t}`);
        for (const s of t.split(/(?<=[.?!:])\s+/))
          if (s.split(/\s+/).length > 20) bad.push(`${where}: ${s.split(/\s+/).length} words: ${s}`);
      };
    for (const l of AS.lessons) {
      [l.title, ...l.intro, ...l.wrap, ...(l.real || [])].forEach(t => look(l.id, t));
      for (const s of l.steps.concat(l.challenge || []))
        [...s.text, s.hint].forEach(t => look(l.id + ' ' + (s.id || 'challenge'), t));
    }
    for (const c of AS.challenges) [c.title, c.about, ...c.goal, ...c.rules, c.tip].forEach(t => look(c.id, t));
    for (const e of AS.examples) look(e.id, e.title + '. ' + e.about);
    for (const d of AS.parts.all()) [d.about, ...(d.real || [])].forEach(t => look(d.kind, t));
    ok(!bad.length, '\n' + bad.join('\n'));
  });
};
