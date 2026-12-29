// Correct work that differs from the answer. A check that is too strict refuses it.
// ITEM=L11 limits it to one item. PART=0/3 runs one third of the cases.
export default ({ AS, test, ok }) => {
  const { ITEM, PART } = process.env,
    [part, parts] = (PART || '0/1').split('/').map(Number),
    slow = { maxWork: Infinity },
    cases = [];
  const answer = x => x.steps.at(-1).sol?.() ?? x.solution();
  const add = (type, id, name, change) => {
    if (ITEM && id !== ITEM) return;
    const item = AS.itemOf({ type, id }),
      work = answer(item),
      old = JSON.stringify(work);
    change(work);
    cases.push({ type, id, name, work, changed: JSON.stringify(work) !== old });
  };
  const code = (from, to) => p => (p.code = p.code.replaceAll(from, to));

  for (const { id, ...x } of AS.lessons) {
    const { parts } = answer(x),
      series = p => p.parts.filter(q => q.kind === 'resistor' && q.props.ohms === 220);
    if (series({ parts }).length)
      for (const ohms of [330, 470])
        add('lesson', id, `${ohms} ohm`, p => series(p).forEach(r => (r.props.ohms = ohms)));
    if (parts.some(q => q.kind === 'led'))
      add('lesson', id, 'other LED colors', p => {
        for (const q of p.parts) if (q.kind === 'led') q.props.color = q.props.color === 'blue' ? 'red' : 'blue';
      });
  }
  for (const ms of [100, 2000]) add('lesson', 'L02', `delay(${ms})`, code(/delay\(\d+\)/g, `delay(${ms})`));
  for (const ms of [500, 3000]) add('lesson', 'L03', `delay(${ms})`, code(/delay\(\d+\)/g, `delay(${ms})`));
  add('lesson', 'L05', 'the opposite question', p => {
    code('== LOW', '== HIGH')(p);
    p.code = p.code.replace(/LED, (HIGH|LOW)/g, (_, v) => (v === 'LOW' ? 'LED, HIGH' : 'LED, LOW'));
  });
  add('lesson', 'L05', 'a short delay', code('void loop() {', 'void loop() {\n  delay(10);'));
  for (const ms of [200, 1500]) add('lesson', 'L11', `delay(${ms})`, code('delay(500)', `delay(${ms})`));
  add('lesson', 'L11', 'dark orange', code('setColor(255, 80, 0)', 'setColor(255, 60, 0)'));
  add('lesson', 'L11', 'the colors of the text', p => {
    code('setColor(255, 80, 0)', 'setColor(0, 255, 0)')(p);
    code('setColor(120, 0, 255)', 'setColor(0, 0, 255)')(p);
  });
  add('lesson', 'L11', 'other order of the colors', p => {
    code('const int RED = 11;', 'const int RED = 10;')(p);
    code('const int GREEN = 10;', 'const int GREEN = 11;')(p);
  });
  add('lesson', 'L19', 'other times', p => {
    code('t > 1000', 't > 1200')(p);
    code('t > 3000', 't > 2700')(p);
  });
  add('build', 'b-reaction', 'other words for the winner', code('"Winner: player "', '"The winner is player "'));
  add(
    'build',
    'b-reaction',
    'the light goes off at the press',
    code('score[winner - 1]++;', 'score[winner - 1]++;\n  digitalWrite(LIGHT, LOW);')
  );
  add('build', 'b-parking', 'other bright colors', p => {
    code('0, 120, 0)', '0, 60, 0)')(p);
    code('120, 80, 0)', '200, 200, 0)')(p);
  });
  for (const id of ['b-logger', 'b-arm'])
    add('build', id, 'write() in place of update()', code('EEPROM.update', 'EEPROM.write'));

  cases.forEach(({ type, id, name, work, changed }, i) => {
    if (i % parts !== part) return;
    test(`Other correct work ${id}: ${name}`, async () => {
      ok(changed, 'the answer has no place for this change');
      const r = await AS.recheck({ type, id }, work, slow);
      ok(r.state === 'complete', JSON.stringify(r));
    });
  });
};
