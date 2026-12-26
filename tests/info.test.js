// The hover cards: each port, area, hole and leg has a text, and each text follows the writing rule.
export default ({ AS, test, eq, ok }) => {
  const kinds = AS.parts.all().map(d => d.kind);
  const project = { parts: kinds.map((kind, i) => ({ id: 'P' + i, kind, x: 0, y: 0, rot: 0, props: {} })), wires: [] };
  const id = kind => 'P' + kinds.indexOf(kind);
  const check = (i, where) => {
    ok(i && i.title && i.lines.length && i.tags.length, where + ' has no text');
    for (const l of i.lines.concat(i.warn || [])) {
      ok(/^[A-Z0-9]/.test(l) || /^(analog|attach)\w+\(/.test(l), `${where}: "${l}" does not start correctly`);
      ok(l.endsWith('.'), `${where}: "${l}" has no full stop`);
      ok(!l.includes(';'), `${where}: "${l}" has a semicolon`);
      for (const s of l.split(/\.\s+/)) ok(s.split(/\s+/).length <= 25, `${where}: "${s}" is too long`);
    }
  };

  test('each port of the Uno has a text', () => {
    for (const s of AS.geom.SOCKETS.uno) check(AS.info.of(project, { part: id('uno'), pin: s.name }), 'Uno ' + s.name);
  });
  test('the PWM tag is on the correct pins', () => {
    const L = AS.geom.SOCKETS.uno.map(s => s.name).filter(n => AS.info.port(n).tags.includes('PWM'));
    eq(
      L.map(Number)
        .sort((a, b) => a - b)
        .join(),
      '3,5,6,9,10,11'
    );
  });
  test('each area of the Uno has a text and its center finds it', () => {
    for (const a of AS.info.areas) {
      check(AS.info.of(project, { part: id('uno'), area: a.id }), a.id);
      eq(AS.info.areaAt(a.box[0] + a.box[2] / 2, a.box[1] + a.box[3] / 2), a.id);
    }
    eq(AS.info.areaAt(15, 9), null, 'the name of the board is not an area');
  });
  test('each hole of the breadboards has a text', () => {
    for (const kind of ['breadboard-half', 'breadboard-full'])
      for (const s of AS.geom.SOCKETS[kind])
        check(AS.info.of(project, { part: id(kind), pin: s.name }), kind + ' ' + s.name);
    ok(AS.info.of(project, { part: id('breadboard-half'), pin: 'c7' }).lines[0].includes('a7 to e7'));
    ok(AS.info.of(project, { part: id('breadboard-half'), pin: 'h7' }).lines[0].includes('f7 to j7'));
  });
  test('each part and each leg has a text', () => {
    for (const d of AS.parts.all()) {
      check(AS.info.of(project, { part: id(d.kind) }), d.kind);
      if (!AS.geom.isSocket(d.kind))
        for (const q of d.pins) check(AS.info.of(project, { part: id(d.kind), pin: q.name }), `${d.kind} ${q.name}`);
    }
  });
  test('an unknown target gives null', () => {
    eq(AS.info.of(project, { part: 'no' }), null);
    eq(AS.info.of(project, null), null);
    eq(AS.info.of(project, { part: id('led'), pin: 'Z' }), null);
  });
};
