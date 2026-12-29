import { createChecker } from '../lib/class/checker.js';
import { cellsOf, copyOf, isLate, markedBefore, readWork, rowsOf, sorted, tasksOf } from '../lib/class/works.js';

const wait = ms => new Promise(done => setTimeout(done, ms));
const noon = day => new Date(2027, 0, day, 12).getTime();

/** A worker that answers with the text of the work. "hang" never answers, and "break" stops with an error. */
function pretend(log) {
  return () => {
    const worker = {
      postMessage(text) {
        log.running++;
        log.most = Math.max(log.most, log.running);
        if (text === 'hang') return;
        setTimeout(() => {
          if (worker.dead) return;
          log.running--;
          if (text === 'break') worker.onerror({});
          else worker.onmessage({ data: { state: 'complete', done: 1, total: 1, problems: [text] } });
        }, 5);
      },
      terminate() {
        worker.dead = true;
        log.stopped++;
      }
    };
    return worker;
  };
}

export default ({ AS, test, eq, ok }) => {
  const task = AS.classTask.clean({ title: 'Two LEDs', due: '2027-01-10', start: { type: 'lesson', id: 'L02' } }),
    work = (id, student, at, more) => ({
      ...{ id, student, at, task, copy: 'copy-one', terms: 'same', result: null, mark: '', note: '' },
      ...more
    });
  const handIn = (student = 'Asha') =>
    AS.handIn.write({
      task,
      student,
      copy: 'copy-one',
      project: AS.lessons[1].start(),
      cur: task.start,
      progress: {},
      stops: []
    });
  const file = (name, text) => new File([text], name);

  test('Class: the newest work of a student is the row, and the older works stay', () => {
    const rows = rowsOf([work('a', 'Asha', 1), work('b', ' asha ', 3), work('c', 'ASHA', 2), work('d', 'Ravi', 1)]);
    eq(
      rows.map(r => [r.id, r.older.map(w => w.id)]),
      [
        ['b', ['c', 'a']],
        ['d', []]
      ]
    );
    eq(rowsOf([work('a', 'Asha', 1), work('b', 'Asha', 2, { task: { ...task, id: 'other-task' } })]).length, 2);
    eq(rowsOf([work('a', 'Asha', 1, { copy: '' }), work('b', 'Asha', 2, { copy: '' })]).length, 2, 'no copy id');
  });
  test('Class: two students with one name have two rows and two lines', () => {
    const other = { copy: 'copy-two', file: 'b.json' },
      works = [work('a', 'Sam', 1), work('b', 'sam', 2, other), work('c', 'Sam', 3), work('d', 'Ravi', 1)],
      rows = rowsOf(works);
    eq(
      rows.map(r => [r.id, r.older.length, r.notices.length]),
      [
        ['c', 1, 1],
        ['b', 0, 1],
        ['d', 0, 0]
      ]
    );
    ok(rows[0].notices[0].startsWith('2 rows have this name'));
    const [head, ...lines] = cellsOf(rows, {});
    eq(
      lines.map(line => [line[0], line[head.indexOf('Files')], !!line[head.indexOf('Notice')]]),
      [
        ['Sam', 2, true],
        ['sam', 1, true],
        ['Ravi', 1, false]
      ]
    );
  });
  test('Class: a file with a changed task has a notice, and its title is not in the list of tasks', () => {
    const forged = work('x', 'Leo', 1, { copy: 'copy-two', terms: 'forged', task: { ...task, title: 'Easy' } }),
      works = [forged, work('a', 'Asha', 1), work('b', 'Ravi', 1)];
    eq(
      rowsOf(works).map(r => r.notices.length),
      [1, 0, 0]
    );
    eq(
      tasksOf(works).map(t => t.title),
      ['Two LEDs']
    );
    eq(
      rowsOf(works.slice(0, 2)).map(r => r.notices.length),
      [1, 1],
      'one against one'
    );
  });
  test('Class: the mark of an older file stays in view and in the CSV', () => {
    const rows = rowsOf([
        work('a', 'Asha', 1, { mark: '9', note: 'Good' }),
        work('b', 'Asha', 2),
        work('c', 'Asha', 3)
      ]),
      [head, line] = cellsOf(rows, {});
    eq(markedBefore(rows[0]).id, 'a');
    eq(
      [line[head.indexOf('Mark')], line[head.indexOf('Older mark')], line[head.indexOf('Older note')]],
      ['', '9', 'Good']
    );
  });
  test('Class: the order by name knows numbers', () => {
    const rows = rowsOf([10, 2, 1].map(n => work('k' + n, 'Kid ' + n, 1)));
    eq(
      sorted(rows, 'name').map(r => r.id),
      ['k1', 'k2', 'k10']
    );
  });
  test('Class: the order of the rows, the tasks and the late works', () => {
    const rows = rowsOf([
      work('a', 'Zoe', noon(10), { result: { state: 'look' } }),
      work('b', 'Émile', noon(11), { result: { state: 'complete' } }),
      work('c', 'Finn', noon(9), { result: { state: 'part' } })
    ]);
    const ids = by => sorted(rows, by).map(r => r.id);
    eq(
      [ids('name'), ids('result'), ids('time')],
      [
        ['b', 'c', 'a'],
        ['a', 'c', 'b'],
        ['b', 'a', 'c']
      ]
    );
    eq(rows.map(isLate), [false, true, false]);
    eq(tasksOf(rows).length, 1);
  });
  test('Class: the table for a spreadsheet has a cell for each column', () => {
    const run = { task: { ...task, start: { type: 'challenge', id: 'c-line' } }, mark: '9', note: 'Good' },
      result = { state: 'part', done: 1, total: 2, score: 14.26, stars: 2, problems: ['One', 'Two'] },
      [head, row] = cellsOf(rowsOf([work('a', 'Zoë', noon(11), { ...run, result, file: 'z.json' })]), {
        'c-line': { name: 'Line', unit: 's' }
      });
    eq(row.length, head.length);
    const cell = name => row[head.indexOf(name)];
    eq(['Student', 'Start', 'Handed in', 'Late', 'Result', 'Score', 'Problems', 'Mark', 'File'].map(cell), [
      'Zoë',
      'Line',
      '2027-01-11 12:00',
      'Late',
      'Not complete',
      '14.3 s',
      'One\nTwo',
      '9',
      'z.json'
    ]);
  });
  test('Class: a wrong file gives a clear reason', async () => {
    const reason = async (name, text) => (await readWork(file(name, text), AS)).error;
    ok((await reason('class.zip', 'PK')).includes('archive'));
    ok((await reason('photo.json', 'not json')).includes('not a file of a class task'));
    ok(
      (await reason('mine.json', AS.file.write({ project: AS.newProject(), cur: { type: 'free' } }))).includes(
        'Hand in'
      )
    );
    const damaged = JSON.parse(handIn());
    damaged.handIn.task.start.id = 'none';
    ok((await reason('damaged.json', JSON.stringify(damaged))).includes('is damaged'));
    ok((await readWork({ name: 'a.json', size: AS.file.MAX + 1 }, AS)).error.includes('too large'));
    ok((await readWork({ name: 'folder', size: 1, text: () => Promise.reject() }, AS)).error.includes('cannot read'));
  });
  test('Class: a work opens as a separate project', async () => {
    const { work: read } = await readWork(file('a.json', handIn()), AS);
    eq([read.student, read.copy, read.task.id, read.result], ['Asha', 'copy-one', task.id, null]);
    ok(Math.abs(read.at - Date.now()) < 5000, 'the time is not correct');
    const open = saved => copyOf({ ...read, id: 'x1' }, AS, () => saved),
      copy = open(null);
    eq([copy.id, copy.project.name], ['free-class_x1', 'Class work: Two LEDs']);
    ok(!JSON.stringify(copy).includes('Asha'), 'the name of the student is in the project');
    eq(copy.project.parts, AS.cleanProject(AS.lessons[1].start()).parts);
    eq(open(copy.project).id, copy.id, 'the same copy opens again');
    ok(open({ ...copy.project, code: '// My change' }).id !== copy.id, 'the copy replaces the change of the teacher');
  });
  test('Class: each work gets a result, also after an endless or a broken check', async () => {
    const log = { running: 0, most: 0, stopped: 0 },
      got = new Map(),
      checker = createChecker((id, result) => got.set(id, result), { limit: 60, start: pretend(log) }),
      texts = ['hang', 'break', ...Array.from({ length: 28 }, (_, i) => `w${i}`)];
    checker.add(texts.map(text => ({ id: text, text })));
    await wait(400);
    eq(got.size, 30);
    ok(got.get('hang').state === 'look' && got.get('hang').problems[0].includes('time'));
    ok(got.get('break').state === 'look' && got.get('break').problems[0].includes('error'));
    eq(got.get('w27').state, 'complete');
    ok(log.most <= 4, `${log.most} checks at the same time`);
    checker.stop();
  });
  test('Class: a work that waits for its check does not get a second check', async () => {
    const got = [],
      checker = createChecker(id => got.push(id), { start: pretend({ running: 0, most: 0, stopped: 0 }) }),
      works = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, text: id }));
    checker.add(works);
    checker.add(works);
    await wait(100);
    eq(got.sort(), ['a', 'b', 'c', 'd', 'e']);
    checker.stop();
  });
  test('Class: a deleted work gets no result', async () => {
    const got = [],
      checker = createChecker(id => got.push(id), { start: pretend({ running: 0, most: 0, stopped: 0 }) });
    checker.add(['a', 'b', 'c', 'd', 'e'].map(id => ({ id, text: id })));
    checker.remove(['a', 'e']);
    await wait(100);
    eq(got.sort(), ['b', 'c', 'd']);
    checker.stop();
  });
};
