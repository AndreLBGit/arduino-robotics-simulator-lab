// Class mode: the task in a link and the work in a file.
export default ({ AS, test, ok, eq }) => {
  const { classTask, handIn } = AS,
    copy = x => JSON.parse(JSON.stringify(x)),
    make = more => classTask.clean({ title: 'Blink two LEDs', start: { type: 'lesson', id: 'L02' }, ...more }),
    free = () => make({ start: { type: 'free' }, project: AS.lessons[1].solution() }),
    write = more =>
      handIn.write({
        task: make(),
        student: 'Asha',
        project: AS.lessons[1].solution(),
        cur: { type: 'lesson', id: 'L02' },
        ...more
      });

  test('Class: a task keeps its values and gets a random id', () => {
    const t = make({ text: 'One.\r\n\r\nTwo.', group: ' 7  B ', due: '2028-02-29' });
    eq(
      { ...t, id: '' },
      {
        v: 1,
        id: '',
        title: 'Blink two LEDs',
        text: 'One.\n\nTwo.',
        group: '7 B',
        due: '2028-02-29',
        start: { type: 'lesson', id: 'L02' }
      }
    );
    ok(/^[0-9a-f]{24}$/.test(t.id) && make().id !== t.id, 'id');
    eq(classTask.clean(copy(t)), t, 'a clean task does not change');
  });
  test('Class: only a free task has a project', () => {
    ok(!('project' in make({ project: AS.newProject() })));
    eq(free().project, AS.cleanProject(AS.lessons[1].solution()));
    eq(make({ start: { type: 'free' } }), null);
  });
  test('Class: wrong values do not go in', () => {
    const t = make({ title: '\u202eA\u0000B\n' + 'x'.repeat(999), text: 'y'.repeat(9999), due: '2027-02-30' });
    ok(t.title.startsWith('A B x') && t.title.length <= 80, t.title);
    eq([t.text.length, t.due], [2000, '']);
    eq(make({ title: 5, text: {}, group: [] }).title, AS.lessons[1].title);
    ok(make({ title: '🤖'.repeat(99) }).title.isWellFormed(), 'no half of a letter');
    for (const bad of [null, 1, 'x', [], {}, { start: null }]) eq(classTask.clean(bad), null, JSON.stringify(bad));
    for (const start of [
      { type: 'lesson', id: 'L99' },
      { type: 'constructor', id: 'x' },
      { type: '__proto__' },
      'free'
    ])
      eq(make({ start }), null, JSON.stringify(start));
    for (const id of ['../../x', 5, '', null, 'x'.repeat(99)]) eq(make({ id }), null, 'id ' + id);
    eq(make({ v: 2 }), null, 'a later version');
  });
  test('Class: a link gives the same task again', async () => {
    for (const t of [make({ text: 'Zwei LEDs 🤖' }), free()]) {
      const link = await classTask.pack(t);
      ok(/^1\.[\w-]+$/.test(link), 'letters of a link');
      eq(await classTask.unpack(link), t);
    }
  });
  test('Class: a damaged or too large link gives nothing', async () => {
    const link = await classTask.pack(make()),
      noId = { ...make(), id: undefined },
      others = await Promise.all(
        [noId, AS.newProject(), [], null, { ...make(), x: ' '.repeat(1.9e6) }].map(AS.share.pack)
      );
    ok(await classTask.unpack(others.pop()), 'more fields are not a problem');
    for (const bad of ['', '1.', '1.%%', link.slice(0, 40), 'x'.repeat(99999), null, ...others])
      eq(await classTask.unpack(bad), null, String(bad).slice(0, 30));
  });

  test('Class: a hand-in file comes back, and it is also a project file', () => {
    const text = write({ progress: { done: ['led', 'res'] }, stops: [3] }),
      work = handIn.read(text),
      file = AS.file.read(text);
    eq([work.task.title, work.student], ['Blink two LEDs', 'Asha']);
    ok(Math.abs(Date.now() - Date.parse(work.at)) < 60000, work.at);
    eq(work.place, { type: 'lesson', id: 'L02', stops: [3], done: ['led', 'res'], help: false });
    eq(file, { project: work.project, place: work.place });
    eq(file.project, AS.cleanProject(AS.lessons[1].solution()));
    eq(handIn.read(write({ task: free() })).task.start, { type: 'free' });
  });
  test('Class: the copy id separates two students with the same name', () => {
    const copy = classTask.newId(),
      read = more => handIn.read(write(more)).copy;
    ok(copy !== classTask.newId(), 'each id is new');
    eq([read({ copy }), read()], [copy, '']);
    for (const bad of ['../../x', 5, null, {}, 'x'.repeat(99)]) {
      eq(read({ copy: bad }), '', 'write ' + bad);
      const o = JSON.parse(write({ copy }));
      o.handIn.copy = bad;
      eq(handIn.read(JSON.stringify(o)).copy, '', 'read ' + bad);
    }
  });
  test('Class: a damaged hand-in file gives nothing', () => {
    const change = f => {
      const o = JSON.parse(write());
      f(o);
      return JSON.stringify(o);
    };
    const bad = [
      '',
      '{',
      'null',
      null,
      ' '.repeat(AS.file.MAX + 1),
      write().slice(0, 500),
      AS.file.write({ project: AS.newProject(), cur: { type: 'free', id: 'free' } }),
      change(o => delete o.parts),
      change(o => (o.handIn = [])),
      change(o => (o.handIn.v = 9)),
      change(o => delete o.handIn.task.id),
      change(o => (o.handIn.task.start.id = 'no')),
      change(o => (o.handIn.task.start.type = { toString: 1 })),
      change(o => (o.name = { toString: 1 }))
    ];
    bad.forEach((t, i) => eq(handIn.read(t), null, 'file ' + i));
    const odd = change(o => {
      Object.assign(o.handIn, { student: { a: 1 }, at: 'yesterday' });
      o.place = { type: 'constructor', id: 'x' };
    });
    eq([handIn.read(odd).student, handIn.read(odd).at, handIn.read(odd).place.type], ['', '', 'free']);
  });
  test('Class: the name of a hand-in file is safe', () => {
    eq(handIn.name(make(), 'Asha'), 'Asha - Blink two LEDs.json');
    eq(handIn.name(make({ title: 'a/b:c' }), '../<Asha>\n'), 'Asha - a b c.json');
    for (const empty of ['\u200b', '\u200d\u200c', '\u3164', '\u2060\u00ad'])
      eq(handIn.name(make(), empty), 'Student - Blink two LEDs.json', 'an invisible name');
    eq(handIn.name(make(), ''), 'Student - Blink two LEDs.json');
    eq(handIn.name(make(), 'आशा'), 'आशा - Blink two LEDs.json');
  });
  test('Class: a table for a spreadsheet has no formula', () => {
    const cells = ['=1+1', '+1', '-1', '@A1', '|x', '%x', '\t=1', ' =1', '\u200b=1', '＝1'],
      text = handIn.csv([['Name', 'Mark'], ...cells.map(c => [c, 5])]),
      rows = text.slice(1).split('\r\n');
    eq([text[0], rows[0], rows.at(-1)], ['\ufeff', 'Name,Mark', '']);
    rows.slice(1, -1).forEach((r, i) => ok(/^"?'/.test(r) && r.endsWith(',5'), `${cells[i]} gives ${r}`));
  });
  test('Class: a table is also safe if ; or a tab splits its cells', () => {
    const [, row] = handIn.csv([['x'], ['a;=1+1; -2\t@b\n+3;c']]).split('\r\n');
    eq(row, `"a;'=1+1;' -2\t'@b\n'+3;c"`);
  });
  test('Class: a table keeps each cell in its place', () => {
    eq(
      handIn.csv([['Say "hi", Asha', 'a\nb', -2.5, null, 'x;y', 'आशा']]),
      '\ufeff"Say ""hi"", Asha","a\nb",-2.5,,"x;y",आशा\r\n'
    );
    eq(handIn.csv([]), '\ufeff');
  });
};
