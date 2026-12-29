// The browser tests of the teacher side of class mode. scripts/smoke.mjs runs them.
import fs from 'node:fs';
import AS from '../lib/engine/index.js';

const lesson = AS.lessons[1],
  ownCircuit = AS.cleanProject({ ...AS.examples[0].make(), name: 'My lights' }),
  tasks = {
    lesson: AS.classTask.clean({ title: 'Two LEDs', group: '7B', start: { type: 'lesson', id: lesson.id } }),
    free: AS.classTask.clean({ title: 'Free work', group: '7B', start: { type: 'free' }, project: ownCircuit })
  },
  solution = () => (lesson.solution ?? lesson.steps.findLast(s => s.sol).sol)();

/** The file of a student. The time makes one file newer than a different one. */
function handIn(student, { task = tasks.lesson, project = solution(), minute = 0, code } = {}) {
  const work = { ...project, ...(code && { code }) },
    file = JSON.parse(AS.handIn.write({ task, student, project: work, cur: task.start, progress: {}, stops: [] }));
  file.handIn.at = new Date(Date.UTC(2027, 0, 11, 9, minute)).toISOString();
  return {
    name: AS.handIn.name(task, student),
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file))
  };
}
const plain = (name, text) => ({ name, mimeType: 'application/json', buffer: Buffer.from(text) });
const drop = (page, files) =>
  page.evaluate(
    list => {
      const dataTransfer = new DataTransfer();
      for (const { name, text } of list) dataTransfer.items.add(new File([text], name));
      for (const type of ['dragover', 'drop'])
        window.dispatchEvent(new DragEvent(type, { dataTransfer, bubbles: true, cancelable: true }));
    },
    files.map(f => ({ name: f.name, text: f.buffer.toString() }))
  );

export const classTests = ({ open, ok }) => {
  const fits = async page =>
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
  const review = async options => {
    const t = await open('/class/review', options);
    return {
      ...t,
      files: t.page.getByLabel('Files of your students'),
      row: name =>
        t.page.getByRole('row').filter({ has: t.page.getByRole('button', { name: `Open the work: ${name}` }) }),
      checked: () => t.page.getByText(/^All \d+ files are checked$/).waitFor({ timeout: 60000 })
    };
  };
  const result = row => row.locator('[data-label="Result"]').innerText();
  const makeLink = async page => {
    await page.getByRole('button', { name: 'Make the link' }).click();
    const link = await page.getByLabel('Link for your class').inputValue();
    return AS.classTask.unpack(link.split('/class/task#t=')[1]);
  };

  return {
    async 'class: a link for each kind of start'() {
      const t = await open('/', { viewport: { width: 1280, height: 860 } }),
        { page } = t;
      await page.evaluate(project => {
        localStorage.setItem('as.mine', JSON.stringify([{ id: 'free-1', name: project.name, t: 1 }]));
        localStorage.setItem('as.p.free-1', JSON.stringify(project));
      }, ownCircuit);
      await page.getByRole('link', { name: 'Make a class task' }).click();
      await page.getByRole('heading', { name: 'Give your class an Arduino task' }).waitFor();
      await page.getByLabel('Instructions').fill('Use two pins.');
      await page.getByLabel('Class', { exact: false }).last().fill('7B');
      const ids = [];
      for (const [name, type] of [
        ['Lesson', 'lesson'],
        ['Project', 'build'],
        ['Robot challenge', 'challenge'],
        ['Example', 'example'],
        ['My own circuit', 'free']
      ]) {
        await page.getByRole('radio', { name, exact: true }).check({ force: true });
        const task = await makeLink(page);
        ok(task?.start.type === type, `the link of "${name}" is not correct`);
        ok(task.text === 'Use two pins.' && task.group === '7B', 'the instructions are not in the link');
        ok(type !== 'free' || task.project.parts.length === ownCircuit.parts.length, 'the circuit is not in the link');
        ids.push(task.id);
      }
      await page.evaluate(project => {
        localStorage.setItem('as.p.free-1', JSON.stringify({ ...project, code: '// A new start' }));
      }, ownCircuit);
      await page.getByLabel('Instructions').fill('Use three pins.');
      const changed = await makeLink(page);
      ok(changed.project.code === '// A new start', 'the link has the old circuit');
      ids.push(changed.id);
      await page.getByRole('radio', { name: 'Lesson' }).check({ force: true });
      await page.getByRole('combobox').selectOption({ index: 4 });
      ids.push((await makeLink(page)).id);
      ok(new Set(ids).size === 7, 'a different start has the id of an old task');
      await page.getByLabel('Title').fill('A different title');
      ok(!(await page.getByLabel('Link for your class').count()), 'the old link stays after a change');
      ok((await makeLink(page)).title === 'A different title', 'the title is not in the link');
      await page.getByRole('link', { name: 'Open the link as a student' }).waitFor();
      return t;
    },
    async 'class: a circuit that is too large for a link'() {
      const t = await open('/class', { viewport: { width: 390, height: 844 } }),
        { page } = t;
      await page.evaluate(project => {
        let code = '';
        while (code.length < 150000) code += `// ${crypto.randomUUID()}\n`;
        localStorage.setItem('as.mine', JSON.stringify([{ id: 'free-1', name: 'Large', t: 1 }]));
        localStorage.setItem('as.p.free-1', JSON.stringify({ ...project, code }));
      }, ownCircuit);
      await page.getByRole('radio', { name: 'My own circuit' }).check({ force: true });
      await page.getByRole('button', { name: 'Make the link' }).click();
      await page.getByText('This circuit is too large for a link.').waitFor();
      await fits(page);
      return t;
    },
    async 'class: 30 files, wrong files and a sketch that does not end'() {
      const t = await review({ viewport: { width: 1280, height: 860 } }),
        { page, files, row, checked } = t,
        names = Array.from({ length: 26 }, (_, i) => `Student ${i + 1}`);
      await files.setInputFiles([
        ...names.map(name => handIn(name)),
        handIn('Zoë', { project: lesson.start() }),
        handIn('Ravi', { code: 'void setup() { while (true) {} }\nvoid loop() {}' }),
        handIn('Mia', { minute: 1, project: lesson.start() }),
        handIn('mia', { minute: 5 }),
        plain('photo.json', 'not a file of the app'),
        plain('own.json', AS.file.write({ project: ownCircuit, cur: { type: 'free' } })),
        plain('class.zip', 'PK')
      ]);
      await page.getByText('3 files did not open').waitFor();
      await page.getByLabel('Mark: Student 1, Two LEDs').fill('8', { timeout: 2000 });
      const slow = await page.evaluate(async () => {
        let last = performance.now(),
          most = 0;
        for (let i = 0; i < 60; i++) {
          await new Promise(requestAnimationFrame);
          most = Math.max(most, performance.now() - last);
          last = performance.now();
        }
        return most;
      });
      ok(slow < 500, `the page stopped for ${Math.round(slow)} ms`);
      await checked();
      ok((await page.locator('tbody tr').count()) === 29, 'the table does not have 29 rows');
      ok((await result(row('Student 7,'))) === 'Complete', 'a correct work is not complete');
      for (const name of ['Zoë', 'Ravi'])
        ok((await result(row(name))) !== 'Complete', `the work of ${name} is complete`);
      ok((await result(row('mia'))) === 'Complete', 'the newest work is not in the row');
      await row('mia').getByText('1 older file').click();
      await row('mia').getByText('Not complete').waitFor();

      await drop(page, [handIn('Late', { task: tasks.free }), handIn('Student 1')]);
      await page.getByText('This file is already in the table.').waitFor();
      await checked();
      await row('Late').getByText('Look at it').waitFor();
      await page.getByLabel('Task', { exact: true }).selectOption({ label: 'Free work (7B)' });
      ok((await page.locator('tbody tr').count()) === 1, 'the list of tasks does not work');
      return t;
    },
    async 'class: marks stay, a copy opens, CSV and delete'() {
      const t = await review({ viewport: { width: 1280, height: 860 }, acceptDownloads: true }),
        { page, files, row, checked } = t;
      await files.setInputFiles([handIn('Zoë'), handIn('=1+1', { minute: 2 }), handIn('李雷')]);
      await checked();
      await page.getByLabel('Mark: Zoë, Two LEDs').fill('9');
      await page.getByLabel('Note: Zoë, Two LEDs').fill('Good work');
      await page.reload();
      await row('Zoë').waitFor();
      ok((await page.getByLabel('Mark: Zoë, Two LEDs').inputValue()) === '9', 'the mark did not stay');
      ok((await page.getByLabel('Note: Zoë, Two LEDs').inputValue()) === 'Good work', 'the note did not stay');

      const [download] = await Promise.all([
          page.waitForEvent('download'),
          page.getByRole('button', { name: 'Save as CSV' }).click()
        ]),
        bytes = fs.readFileSync(await download.path()),
        csv = bytes.toString('utf8');
      ok(bytes.subarray(0, 3).equals(Buffer.from([0xef, 0xbb, 0xbf])), 'a spreadsheet does not see UTF-8');
      ok(
        ['Zoë', '李雷', 'Good work', 'Complete'].every(text => csv.includes(text)),
        'the CSV is not complete'
      );
      ok(!/(^|,|\n)"?=1/.test(csv), 'a name is a formula');

      await page.getByRole('button', { name: 'Open the work: Zoë' }).click();
      await page.waitForURL('**/project/free-class_*');
      await page.waitForFunction(() => window.AS?.app?.project.name === 'Zoë - Two LEDs');
      ok(
        await page.evaluate(() => window.AS.app.cur.type === 'free' && !window.AS.store.get('progress')?.L02),
        'the work changed the lesson of the teacher'
      );
      ok((await page.evaluate(() => window.AS.app.mine().length)) === 1, 'one work gives more than one project');
      await page.goBack();
      await row('Zoë').waitFor();
      await page.waitForFunction(() => document.activeElement?.textContent === 'Zoë');

      await page.getByRole('button', { name: 'Delete the work: Zoë' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
      ok(await row('Zoë').isVisible(), 'Cancel deletes the work');
      await page.getByRole('button', { name: 'Delete all' }).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Delete all' }).click();
      await page.reload();
      await page.getByRole('button', { name: 'Select files' }).waitFor();
      await page.waitForTimeout(300);
      ok(!(await page.locator('tbody tr').count()), 'the works stay after Delete all');
      return t;
    },
    async 'class: the table with a finger'() {
      const t = await review({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
        { page, files, checked } = t;
      await files.setInputFiles([
        handIn('Asha'),
        handIn('A-very-long-name-with-no-space-at-all'),
        plain('x.json', '{}')
      ]);
      await checked();
      await fits(page);
      const robots = await page.locator('meta[name="robots"]').getAttribute('content');
      ok(robots.includes('noindex'), 'the page is in the search index');
      await page.getByRole('button', { name: 'Open the work: Asha' }).tap();
      await page.waitForFunction(() => window.AS?.app?.project.name === 'Asha - Two LEDs');
      return t;
    }
  };
};
