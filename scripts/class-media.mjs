// The picture of class mode in the README: the link, the student and the table. All names are invented.
// scripts/media.mjs starts this file: node scripts/media.mjs classes
import AS from '../lib/engine/index.js';
import { noStore } from './no-store.mjs';

const SITE = 'https://arduino-robotics-simulator-lab.vercel.app',
  lesson = AS.lessons.find(l => l.id === 'L05'),
  task = AS.classTask.clean({
    title: lesson.title,
    text: 'Do all steps of the lesson.\nThen write one comment in your sketch.',
    group: 'Class 7B',
    due: '2027-01-15',
    start: { type: 'lesson', id: lesson.id }
  }),
  done = lesson.solution(),
  STUDENTS = [
    ['Asha', done],
    ['Ben', { ...done, code: done.code.replace('digitalWrite(LED, LOW)', 'digitalWrite(LED, HIGH)') }],
    ['Zoë', lesson.start()]
  ];

function handIn([student, project], n) {
  const file = JSON.parse(
    AS.handIn.write({ task, student, copy: AS.classTask.newId(), project, cur: task.start, progress: {}, stops: [] })
  );
  file.handIn.at = new Date(2027, 0, 14, 10, 5 + n * 7).toISOString();
  return {
    name: AS.handIn.name(task, student),
    mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify(file))
  };
}

/** Opens a page of the local app. It has the address of the website, so the link looks as on the website. */
async function open(browser, local, path, width, height) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2 });
  await noStore(context);
  await context.route(SITE + '/**', async route =>
    route.fulfill({ response: await route.fetch({ url: route.request().url().replace(SITE, local) }) })
  );
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  await page.goto(SITE + path);
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important} *{animation:none!important}' });
  return page;
}
const close = async (page, picture) => {
  await page.context().close();
  return `data:image/png;base64,${picture.toString('base64')}`;
};

async function link(browser, local) {
  const page = await open(browser, local, '/class', 1280, 1300);
  await page.getByRole('combobox').selectOption({ index: 4 });
  await page.getByLabel('Instructions').fill(task.text);
  await page.locator('input[name=group]').fill(task.group);
  await page.locator('input[name=due]').fill(task.due);
  await page.getByRole('button', { name: 'Make the link' }).click();
  await page.getByRole('heading', { name: 'Your link is ready' }).waitFor();
  await page.evaluate(() => document.activeElement.blur());
  const form = await page.locator('form').boundingBox(),
    top = (await page.getByLabel('Instructions').boundingBox()).y - 46;
  return close(
    page,
    await page.screenshot({ clip: { x: form.x, y: top, width: form.width, height: form.y + form.height - top } })
  );
}

async function student(browser, local) {
  const page = await open(browser, local, '/class/task#t=' + (await AS.classTask.pack(task)), 390, 844);
  await page.getByLabel('Your first name or a nickname').fill('Asha');
  await page.waitForTimeout(500);
  return close(page, await page.getByRole('dialog').screenshot());
}

async function table(browser, local) {
  const page = await open(browser, local, '/class/review', 1280, 1400);
  await page.locator('button:enabled', { hasText: 'Select files' }).waitFor();
  await page.getByLabel('Files of your students').setInputFiles(STUDENTS.map(handIn));
  await page.getByText(`All ${STUDENTS.length} files are checked`).waitFor({ timeout: 60000 });
  await page.getByLabel(/^Mark: Asha/).fill('10');
  await page.getByLabel(/^Note: Ben/).fill('Look at line 13.');
  await page.evaluate(() => document.activeElement.blur());
  return close(page, await page.locator('table').screenshot());
}

const CSS = `body{margin:0;background:#f2f0e8}
  #flow{width:1280px;box-sizing:border-box;padding:32px 24px;display:grid;grid-template-columns:1fr 390px;gap:20px 40px;color:#1c2326;
    background:linear-gradient(#e4e0d3 1px,transparent 1px) 0 0/32px 32px,linear-gradient(90deg,#e4e0d3 1px,transparent 1px) 0 0/32px 32px,#f2f0e8}
  #flow h2{margin:0 0 14px;display:flex;gap:12px;align-items:center;font:750 30px/1.1 var(--display)}
  #flow b{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:#f2b705;font-size:24px}
  #flow img{display:block;border-radius:12px;box-shadow:0 8px 26px rgb(20 30 34/.18)}
  #flow section:last-child{grid-column:1/-1}`;

export async function classPicture(browser, local, file) {
  const pictures = await Promise.all([link, student, table].map(make => make(browser, local))),
    page = await open(browser, local, '/class', 1280, 900),
    titles = ['Send one link', 'Students open it', 'Check all files on one page'],
    widths = [681, 390, 1232];
  await page.evaluate(
    async ([css, parts]) => {
      document.body.innerHTML = `<style>${css}</style><div id="flow">${parts
        .map(
          ([title, src, w], i) => `<section><h2><b>${i + 1}</b>${title}</h2><img src="${src}" width="${w}"></section>`
        )
        .join('')}</div>`;
      await document.fonts.ready;
      await Promise.all([...document.images].map(i => i.decode()));
    },
    [CSS, pictures.map((src, i) => [titles[i], src, widths[i]])]
  );
  await page.locator('#flow').screenshot({ path: file });
  await page.context().close();
}
