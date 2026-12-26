// The wire test: a sketch that tries each part of a circuit. Here a person follows its text in the simulator.
export default ({ AS, test, ok, eq }) => {
  // uses: the ids of the buttons and sensors that the person uses.
  const run = (project, uses = () => true) => {
    const t = AS.wireTest(project),
      s = new AS.Sim({ ...JSON.parse(JSON.stringify(project)), code: t.code });
    ok(s.start(), 'the sketch has an error: ' + (s.problems()[0] || {}).message);
    for (let n = 0; s.ms < 60000 && !s.serial.includes('is complete.'); n++) {
      s.runFor(100);
      for (const q of project.parts) {
        if (!uses(q.id)) continue;
        if (q.kind === 'button') s.press(q.id, n % 8 < 4);
        if (q.kind === 'pot') s.setProp(q.id, 'pos', n % 20 < 10 ? 0.1 : 0.9);
        if (q.kind === 'ldr') s.setProp(q.id, 'lux', n % 20 < 10 ? 10 : 900);
      }
    }
    ok(s.serial.includes('is complete.'), 'the test does not end');
    eq(
      s
        .problems()
        .filter(q => q.severity === 'error')
        .map(q => q.message),
      [],
      'problems'
    );
    return { ...t, text: s.serial.replace(/\r/g, '') };
  };
  const last = id =>
    AS.projects
      .find(p => p.id === id)
      .steps.at(-1)
      .sol();

  test('all parts of a good circuit give a signal', () => {
    for (const id of ['b-reaction', 'b-safe', 'b-mood', 'b-arm']) {
      const r = run(last(id)),
        m = /Parts with a signal: (\d+) of (\d+)/.exec(r.text);
      ok(m && m[1] === m[2] && +m[1] > 1, id + ': ' + (m && m[0]));
      eq(r.skipped, [], id);
    }
  });
  test('a missing wire gives a clear line', () => {
    const p = last('b-reaction');
    p.wires = p.wires.filter(w => ![w.a, w.b].some(e => e.part === 'uno' && e.pin === '3'));
    const r = run(p);
    ok(/BTN2: The test cannot check this part/.test(r.text), r.text);
    ok(/BTN1: OK/.test(r.text), 'button 1');
  });
  test('a button that nobody presses gives no signal', () => {
    const r = run(last('b-reaction'), id => id !== 'BTN2');
    ok(/BTN2: NO SIGNAL/.test(r.text) && /signal: 1 of 2/.test(r.text), r.text);
  });
  test('the robot car: the two motors and the sensors', () => {
    const t = AS.wireTest(last('b-store'));
    for (const w of ['left wheel', 'right wheel', 'Distance sensor', 'Middle line sensor']) ok(t.code.includes(w), w);
    ok(AS.cpp.compile(t.code).ok, 'compile');
  });
  test('each lesson gives a wire test that compiles, and needs no library to install', () => {
    for (const l of AS.lessons.concat(AS.projects)) {
      const t = AS.wireTest(l.solution ? l.solution() : l.steps.at(-1).sol()),
        c = AS.cpp.compile(t.code);
      ok(c.ok, l.id + ': ' + (c.diagnostics[0] || {}).message);
      ok(!/#include <(?!Wire\.h)/.test(t.code), l.id + ' needs a library');
    }
  });
};
