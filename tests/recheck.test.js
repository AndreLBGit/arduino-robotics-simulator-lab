// The checks run again on the work of a student. The answer of each item is complete, and its start is not.
// ITEM=L07 limits it to one item. PART=0/8 runs one eighth of them.
import { faults } from './helpers.js';

export default ({ AS, test, ok, eq }) => {
  const { ITEM, PART } = process.env,
    byPerson = ['b-memory'];
  const rename = (project, names) => {
    const swap = id => names[id] ?? id;
    for (const p of project.parts) p.id = swap(p.id);
    for (const w of project.wires) for (const e of [w.a, w.b]) e.part = swap(e.part);
    return project;
  };
  const answer = x => {
    const last = x.steps?.at(-1);
    return last?.sol ? last.sol() : x.solution();
  };
  // The same work with other names, and with the parts in the opposite order.
  const renamed = project => {
    const names = Object.fromEntries(
      project.parts.map((p, i) => [p.id, p.kind === 'uno' ? p.id : p.kind.replace(/\W/g, '') + (90 - i)])
    );
    const p = rename(structuredClone(project), names);
    p.parts.reverse();
    return p;
  };
  // The result must not depend on the speed of the computer.
  const slow = { maxWork: Infinity };
  const items = [
    ...AS.lessons.map(x => ['lesson', x]),
    ...AS.projects.map(x => ['build', x]),
    ...AS.challenges.map(x => ['challenge', x])
  ];
  const [part, parts] = (PART || '0/1').split('/').map(Number);
  items
    .filter(([, x], i) => (ITEM ? x.id === ITEM : i % parts === part))
    .forEach(([type, x]) => {
      const start = { type, id: x.id },
        steps = x.steps?.length ?? 1;
      test(`Recheck ${x.id}: the answer is complete`, async () => {
        const r = await AS.recheck(start, answer(x), slow);
        if (byPerson.includes(x.id)) return eq(r.state, 'look');
        eq([r.state, r.done, r.total, r.problems], ['complete', steps, steps, []]);
        if (type === 'challenge') ok(r.score > 0 && r.stars === 2, JSON.stringify(r));
      });
      test(`Recheck ${x.id}: the answer with other names is complete`, async () => {
        const r = await AS.recheck(start, renamed(answer(x)), slow);
        eq(r.state, byPerson.includes(x.id) ? 'look' : 'complete', JSON.stringify(r));
      });
      test(`Recheck ${x.id}: the start is not complete`, async () => {
        const r = await AS.recheck(start, x.start(), slow);
        eq(r.state, byPerson.includes(x.id) ? 'look' : 'part', JSON.stringify(r));
        ok(r.done < r.total && r.total === steps && r.problems.length, JSON.stringify(r));
      });
      if (x.challenge)
        test(`Recheck ${x.id}: the answer of the extra task is also complete`, async () => {
          const r = await AS.recheck(start, x.challenge.sol(), slow);
          eq([r.state, r.done], ['complete', steps]);
        });
    });
  if (ITEM || part) return;

  const lesson = (id, change) => {
    const project = AS.lessons.find(l => l.id === id).solution();
    change?.(project);
    return project;
  };
  const check = (id, project, options) => AS.recheck({ type: 'lesson', id }, project, options);
  test('Recheck: it uses the task and the work, not the result in the file', async () => {
    const task = AS.classTask.clean({ start: { type: 'lesson', id: 'L02' } }),
      write = project =>
        AS.handIn.write({
          task,
          student: 'Asha',
          project,
          cur: { type: 'lesson', id: 'L02' },
          progress: { done: ['led', 'res', 'wire', 'run', 'burn', 'fix'] }
        }),
      state = async project => (await AS.handIn.check(AS.handIn.read(write(project)))).state;
    eq([await state(AS.lessons[1].start()), await state(lesson('L02'))], ['part', 'complete']);
  });
  test('Recheck: it finds the parts of a student that have other names', async () => {
    eq((await check('L05', rename(lesson('L05'), { BTN1: 'BTN7' }))).state, 'complete');
    const P = AS.projects.find(p => p.id === 'b-reaction'),
      swapped = rename(answer(P), { BTN1: 'BTN2', BTN2: 'BTN1' });
    eq((await AS.recheck({ type: 'build', id: P.id }, swapped)).state, 'complete');
  });
  test('Recheck: a stage in the middle counts the stages before it', async () => {
    const P = AS.projects.find(p => p.id === 'b-square'),
      r = await AS.recheck({ type: 'build', id: P.id }, P.steps[2].sol());
    eq([r.state, r.done, r.total], ['part', 3, 5]);
    ok(r.problems[0].startsWith(`Step 4, ${P.steps[3].title}: `), r.problems[0]);
  });
  test('Recheck: a circuit step must pass on its own', async () => {
    const L = AS.lessons.find(l => l.id === 'L14'),
      P = answer(L);
    P.parts = P.parts.filter(p => p.kind !== 'diode');
    const r = await check('L14', P);
    eq([r.state, r.done, r.total], ['part', 3, 4]);
    ok(r.problems[0].startsWith('Step 2, '), r.problems[0]);
  });
  test('Recheck: L05 tells why the repair does not work', async () => {
    const P = answer(AS.lessons.find(l => l.id === 'L05'));
    P.code = P.code.replace('digitalWrite(LED, LOW)', 'digitalWrite(LED, HIGH)');
    const r = await check('L05', P);
    eq([r.state, r.done, r.total], ['part', 2, 4]);
    ok(r.problems[0].endsWith('The LED must go off when you release the button.'), r.problems[0]);
  });
  test('Recheck: a lost early stage needs the teacher', async () => {
    const P = AS.projects.find(p => p.id === 'b-plant'),
      work = answer(P);
    work.parts = work.parts.filter(p => p.id !== 'LED1');
    const r = await AS.recheck({ type: 'build', id: P.id }, work);
    eq([r.state, r.done, r.total], ['look', 3, 4]);
    ok(r.problems[0].startsWith('Step 3, '), r.problems[0]);
  });
  test('Recheck: work without the EEPROM gets the true reason', async () => {
    for (const id of ['b-logger', 'b-arm']) {
      const P = AS.projects.find(p => p.id === id),
        r = await AS.recheck({ type: 'build', id }, P.steps.at(-2).sol());
      eq([r.state, r.done], ['part', 4], id);
      ok(/in the EEPROM,/.test(r.problems[0]), r.problems[0]);
    }
  });
  test('Recheck: other random times do not change the result', async () => {
    const P = AS.projects.find(p => p.id === 'b-reaction'),
      work = answer(P);
    for (const times of ['1200, 2500', '2000, 6000']) {
      const p = structuredClone(work);
      p.code = p.code.replace('1000, 4000', times);
      ok(p.code !== work.code, 'the answer uses random(1000, 4000)');
      eq((await AS.recheck({ type: 'build', id: P.id }, p)).state, 'complete', times);
    }
  });
  test('Recheck: a sketch with an error is not complete, and the message shows it', async () => {
    const r = await check(
      'L02',
      lesson('L02', p => (p.code = p.code.replace(';', '')))
    );
    eq([r.state, r.done], ['part', 3]);
    ok(r.problems[0].includes("';'"), r.problems[0]);
  });
  test('Recheck: a problem that starts after the goal also goes into the list', async () => {
    const P = lesson('L02', p => (p.parts.find(q => q.kind === 'resistor').props.ohms = 47)),
      s = new AS.Sim(structuredClone(P));
    s.start();
    s.runFor(3000);
    ok(faults(s).length, 'the test needs a circuit with a problem');
    const r = await check('L02', P);
    ok(
      faults(s).every(t => r.problems.includes(t)),
      JSON.stringify(r)
    );
  });
  test('Recheck: a different serial speed is not a problem', async () => {
    const r = await check(
      'L04',
      lesson('L04', p => (p.code = p.code.replace('9600', '115200')))
    );
    eq([r.state, r.problems], ['complete', []]);
  });
  test('Recheck: work with no checks needs the teacher', async () => {
    const x = AS.examples[0];
    for (const [start, project] of [
      [{ type: 'example', id: x.id }, x.make()],
      [{ type: 'free' }, lesson('L02')]
    ]) {
      const r = await AS.recheck(start, project);
      eq([r.state, r.done, r.total], ['look', 0, 0]);
    }
  });
  test('Recheck: an endless loop gives the page its turns', async () => {
    let turns = 0,
      on = true;
    const count = () => {
      turns++;
      if (on) setTimeout(count);
    };
    setTimeout(count);
    const r = await check(
      'L19',
      lesson('L19', p => (p.code = 'void setup() { while (true) digitalRead(2); }\nvoid loop() {}'))
    );
    on = false;
    eq(r.state, 'part');
    ok(turns >= 3, 'turns: ' + turns);
  });
  test('Recheck: hostile sketches end with a result', async () => {
    const codes = [
      'int f() { while (true); return 1; }\nint g = f();\nvoid setup() {}\nvoid loop() {}',
      'int f(int a) { return f(a + 1); }\nvoid setup() { f(1); }\nvoid loop() {}',
      'String s = "ab";\nvoid setup() { while (true) s += s; }\nvoid loop() {}',
      `#define E\n#define F(x) x x\nint a = ${'F('.repeat(40)}E${')'.repeat(40)} 1;\nvoid setup() {}\nvoid loop() {}`,
      `int x = ${'('.repeat(50000)}1${')'.repeat(50000)};\nvoid setup() {}\nvoid loop() {}`
    ];
    for (const code of codes) {
      const r = await check(
        'L02',
        lesson('L02', p => (p.code = code))
      );
      eq(r.state, 'part', code.slice(0, 40));
      ok(r.problems.length, code.slice(0, 40));
    }
  });
  test('Recheck: too much work for the computer gives no false result', async () => {
    const r = await check('L19', lesson('L19'), { maxWork: 1 });
    eq([r.state, r.problems], ['look', ['The check takes too much time.']]);
  });
  test('Recheck: the page can stop it', async () => {
    const stop = new AbortController(),
      wait = check('L19', lesson('L19'), { signal: stop.signal }).then(
        () => 'end',
        e => e.name
      );
    setTimeout(() => stop.abort());
    eq(await wait, 'AbortError');
    eq(await check('L02', lesson('L02'), { signal: stop.signal }).catch(e => e.name), 'AbortError');
  });
};
