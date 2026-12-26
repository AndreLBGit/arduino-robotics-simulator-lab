// Uses the app in a real browser with a mouse, a keyboard and a finger. Start the app first, then: node scripts/smoke.mjs
// CHANNEL=chromium selects the browser of Playwright. The default is Google Chrome.
import { chromium } from '@playwright/test';
import { noStore } from './no-store.mjs';

const URL0 = process.env.APP_URL || 'http://localhost:3000';
const browser = await chromium.launch({ channel: process.env.CHANNEL || 'chrome' });
const ok = (v, m) => {
  if (!v) throw new Error(m);
};

/** Opens a page with an empty store, so the test does not change your projects. */
async function open(url, options) {
  const context = await browser.newContext(options),
    errors = [];
  await noStore(context);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', e => errors.push(String(e)));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL0 + url);
  if (/lesson|example|project/.test(url)) await page.waitForFunction(() => window.AS && window.AS.app);
  await page.waitForTimeout(300);
  const at = (x, y) =>
    page.evaluate(
      ([gx, gy]) => {
        const w = window.AS.app.ws,
          s = w.screen(gx, gy),
          r = w.svg.getBoundingClientRect();
        return [s.x + r.left, s.y + r.top];
      },
      [x, y]
    );
  const uno = () =>
    page.evaluate(() => window.AS.app.project.parts.filter(p => p.kind === 'uno').map(p => [p.x, p.y])[0]);
  const card = () =>
    page
      .locator('.infocard:visible')
      .innerText({ timeout: 2000 })
      .catch(() => '');
  return { page, at, uno, card, errors };
}

/** Drags the next marked part or wire of the lesson to its place. */
async function dragNext({ page, at }) {
  const a = await page.evaluate(() => {
    const m = window.AS.app.coach.list[0];
    if (!m) return null;
    if (m.type === 'wire') return { from: [m.a.x, m.a.y], to: [m.b.x, m.b.y] };
    const P = window.AS.parts.get(m.kind).pins,
      mid = k => P.reduce((n, q) => n + q[k], 0) / P.length;
    return { card: m.key, to: [m.x + mid('x'), m.y + mid('y')] };
  });
  if (!a) return false;
  let from;
  if (a.card) {
    const b = await page.locator(`#tray [data-card="${a.card}"]`).boundingBox();
    from = [b.x + b.width / 2, b.y + b.height / 2];
  } else from = await at(...a.from);
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move(...(await at(...a.to)), { steps: 12 });
  await page.waitForTimeout(120);
  await page.mouse.up();
  await page.waitForTimeout(350);
  return true;
}

const tests = {
  async 'lesson 2 with a mouse'() {
    const t = await open('/lesson/2', { viewport: { width: 1280, height: 800 } });
    let n = 0;
    while (n < 8 && (await dragNext(t))) n++;
    ok(n === 4, `4 drags are necessary, the test did ${n}`);
    await t.page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await t.page.waitForFunction(() => (window.AS.store.get('progress')?.L02?.done || []).length >= 4);
    return t;
  },
  async 'hover card with a mouse'() {
    const t = await open('/example/weather', { viewport: { width: 1280, height: 800 } }),
      [x, y] = await t.uno(),
      rest = async (dx, dy) => {
        const s = await t.at(x + dx, y + dy);
        await t.page.mouse.move(s[0] - 3, s[1]);
        await t.page.mouse.move(...s);
        await t.page.waitForTimeout(650);
        return t.card();
      };
    ok((await rest(23, 1)).includes('Digital pin 3'), 'pin 3 has no card');
    ok((await rest(17, 14)).includes('ATmega328P'), 'the chip has no card');
    ok((await rest(-1, 5)).includes('USB port'), 'the USB port has no card');
    await t.page.getByRole('button', { name: 'Run', exact: true }).first().click();
    await t.page.waitForTimeout(500);
    ok(/Now: 5\.00 V/.test(await rest(15, 20)), 'the 5V card shows no voltage');
    await t.page.getByRole('button', { name: 'File' }).click();
    await t.page.getByRole('menuitem', { name: 'Ports of the Uno' }).click();
    ok((await t.page.locator('.ports li').count()) === 40, 'the port list is not complete');
    return t;
  },
  async 'explain tool with a finger'() {
    const t = await open('/lesson/2', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
      [x, y] = await t.uno();
    await t.page.getByRole('button', { name: /^Explain/ }).tap();
    await t.page.touchscreen.tap(...(await t.at(x + 14, y + 20)));
    await t.page.waitForTimeout(250);
    ok((await t.card()).includes('3.3 V'), 'the 3.3V port has no card');
    ok((await t.page.evaluate(() => window.AS.app.project.wires.length)) === 0, 'the tap made a wire');
    return t;
  },
  async 'home page'() {
    const t = await open('/', { viewport: { width: 390, height: 844 } });
    ok((await t.page.locator('#lessons li').count()) === 26, 'the home page does not show 26 lessons');
    ok(await t.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
    // The text depends on the saved progress.
    await t.page.getByRole('link', { name: /^(Start lesson 1|Continue: )/ }).click();
    await t.page.waitForURL('**/lesson/*');
    return t;
  }
};

let bad = 0;
await Promise.all(
  Object.entries(tests).map(async ([name, fn]) => {
    try {
      const { errors } = await fn();
      ok(!errors.length, 'errors in the page: ' + errors.join(' | ').slice(0, 400));
      console.log('ok   ' + name);
    } catch (e) {
      bad++;
      console.log(`FAIL ${name}: ${String(e.message || e).split('\n')[0]}`);
    }
  })
);
await browser.close();
process.exit(bad ? 1 : 0);
