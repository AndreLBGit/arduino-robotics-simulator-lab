// Project files: a person saves a file, and the simulator later starts at the same point.
export default ({ AS, test, ok, eq }) => {
  const copy = x => JSON.parse(JSON.stringify(x)),
    lesson = AS.lessons[1];

  test('File: a lesson keeps its circuit, its code, its steps and its stop lines', () => {
    const project = lesson.solution();
    project.code = project.code.replace('500', '123');
    const r = AS.file.read(
      AS.file.write({
        project,
        cur: { type: 'lesson', id: 'L02' },
        progress: { done: ['led', 'res', 'wire'], help: true },
        stops: [7, 2]
      })
    );
    eq(r.project, AS.cleanProject(copy(project)));
    eq(r.place, { type: 'lesson', id: 'L02', stops: [2, 7], done: ['led', 'res', 'wire'], help: true });
    const run = new AS.LessonRun(lesson, new AS.Sim(r.project), r.place.done);
    eq(run.current().id, lesson.steps[3].id, 'the next step');
  });
  test('File: each lesson, challenge and example comes back', () => {
    const all = [
      ...AS.lessons.map(l => ['lesson', l.id, l.solution ? l.solution() : l.start()]),
      ...AS.challenges.map(c => ['challenge', c.id, c.start()]),
      ...AS.examples.map(x => ['example', x.id, x.make()])
    ];
    for (const [type, id, project] of all) {
      const r = AS.file.read(AS.file.write({ project, cur: { type, id } }));
      eq([r.place.type, r.place.id], [type, id]);
      eq(r.project.wires, project.wires, id);
      eq(r.project.code, project.code, id);
    }
  });
  test('File: a free project keeps its name, its notes and the values of its parts', () => {
    const project = AS.newProject();
    project.name = 'Night light';
    project.parts.push({
      id: 'POT1',
      kind: 'pot',
      x: 5,
      y: 5,
      rot: 0,
      props: { ...AS.parts.defaults('pot'), pos: 0.25 }
    });
    const r = AS.file.read(AS.file.write({ project, cur: { type: 'free', id: 'free-ab12' } }));
    eq(r.place, { type: 'free', id: 'free-ab12', stops: [] });
    eq(r.project.name, 'Night light');
    eq(r.project.parts, AS.cleanProject(copy(project)).parts);
  });
  test('File: a challenge keeps its best result', () => {
    const c = AS.challenges[0],
      r = AS.file.read(
        AS.file.write({ project: c.start(), cur: { type: 'challenge', id: c.id }, progress: { best: 9.5, stars: 2 } })
      );
    eq(r.place, { type: 'challenge', id: c.id, stops: [], best: 9.5, stars: 2 });
  });
  test('File: an old file opens as a free project', () => {
    eq(AS.file.read(JSON.stringify(lesson.solution())).place, { type: 'free', id: null, stops: [] });
  });
  test('File: wrong values do not go in', () => {
    const o = JSON.parse(AS.file.write({ project: lesson.start(), cur: { type: 'lesson', id: 'L02' } }));
    o.place = { type: 'lesson', id: 'L02', done: ['led', 'wire', 'x'], stops: [0, -1, 3, 1e9, 'a'], help: 'yes' };
    eq(AS.file.read(JSON.stringify(o)).place, { type: 'lesson', id: 'L02', stops: [3], done: ['led'], help: false });
    o.place = { type: 'lesson', id: '../x' };
    eq(AS.file.read(JSON.stringify(o)).place.type, 'free');
    for (const bad of ['', 'no', '[]', '{}', 'null', '{"parts":[]}', null]) eq(AS.file.read(bad), null, String(bad));
  });
  test('File: the name of the file is safe', () => {
    eq(AS.file.name({ type: 'lesson', id: 'L05' }, ''), `Lesson 5 - ${AS.lessons[4].title}.json`);
    eq(AS.file.name({ type: 'free', id: 'free' }, 'My <robot> / 2'), 'My robot 2.json');
    ok(AS.file.name({ type: 'free', id: 'free' }, '') === 'My project.json');
  });
};
