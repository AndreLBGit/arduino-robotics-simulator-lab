// The browser tests of the circuit diagram. scripts/smoke.mjs runs them.
import { readFile } from 'node:fs/promises';

const DESKTOP = { viewport: { width: 1500, height: 900 } },
  PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

export const diagramTests = ({ open, ok }) => {
  const part = (page, id) => page.locator(`.dparts > [data-part="${id}"]`),
    selected = page => page.evaluate(() => window.AS.app.ws.sel?.part ?? null),
    /** The place of a line of the net at this leg, in px. */
    lineAt = (page, id, pin) =>
      page.evaluate(
        ([id, pin]) => {
          const net = window.AS.app.ws.nl.netOf(id, pin),
            r = [...document.querySelectorAll('.dhits path')].find(p => p.dataset.net === net).getBoundingClientRect();
          return [r.x + r.width / 2, r.y + r.height / 2];
        },
        [id, pin]
      ),
    marked = page =>
      page.evaluate(() => [
        document.querySelectorAll('.dlines .on').length,
        document.querySelectorAll('.wire.net').length
      ]);
  const show = async (path, options = DESKTOP) => {
    const t = await open(path, options),
      button = t.page.getByRole('button', { name: 'Circuit diagram', exact: true });
    if (!(await button.isVisible())) await t.page.getByRole('button', { name: 'More tools' }).click();
    if (options.hasTouch) await button.tap();
    else await button.click();
    await t.page.locator('.dsheet svg').waitFor();
    return { ...t, button };
  };
  const download = async (page, name) => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    return { name: file.suggestedFilename(), data: await readFile(await file.path()) };
  };

  return {
    async 'diagram: it follows each edit, and the project stays the same'() {
      const t = await show('/example/hbridge'),
        { page } = t,
        before = await page.evaluate(() => window.AS.app.snapshot());
      await part(page, 'M1').waitFor();
      ok((await page.evaluate(() => window.AS.app.snapshot())) === before, 'the diagram changes the project');
      ok(await page.evaluate(() => window.AS.app.bUndo.disabled), 'the diagram is in the undo list');
      await part(page, 'M1').click();
      await page.keyboard.press('Delete');
      await part(page, 'M1').waitFor({ state: 'detached' });
      await page.keyboard.press('ControlOrMeta+z');
      await part(page, 'M1').waitFor();
      await page.getByRole('button', { name: 'Close the diagram' }).click();
      ok(!(await page.locator('.diagram').isVisible()), 'the diagram does not close');
      ok((await t.button.getAttribute('aria-pressed')) === 'false', 'the button stays on');
      return t;
    },
    async 'diagram: the selection works in both directions'() {
      const t = await show('/example/alarm'),
        { page } = t;
      await part(page, 'LED1').click();
      ok((await selected(page)) === 'LED1', 'the breadboard does not select the LED');
      ok((await t.card()).includes('LED'), 'no hover text');
      await page.evaluate(() => window.AS.app.ws.select({ part: 'R1' }));
      ok((await part(page, 'R1').getAttribute('aria-pressed')) === 'true', 'the diagram does not mark the resistor');
      ok((await page.locator('.dmarks rect').count()) === 1, 'the diagram marks more than one part');
      await page.mouse.click(...(await lineAt(page, 'R1', 'A')));
      const [lines, wires] = await marked(page);
      ok(lines > 0 && wires > 0, `marks: ${lines} lines, ${wires} wires`);
      ok((await page.locator('.dnow').innerText()).includes('R1 leg 1'), 'no text for the line');
      ok(
        await page.evaluate(() => {
          const net = window.AS.app.ws.nl.netOf('R1', 'A');
          return [...document.querySelectorAll('.dparts > [data-part="R1"] .dlines path')].every(
            p => p.classList.contains('on') === (p.dataset.net === net)
          );
        }),
        'the mark stops before the resistor'
      );
      await page.mouse.click(...(await lineAt(page, 'R1', 'A')));
      ok((await marked(page)).join() === '0,0', 'the mark stays');
      return t;
    },
    async 'diagram: a run shows the light and the voltage'() {
      const t = await show('/example/reaction'),
        { page } = t;
      await page.mouse.click(...(await lineAt(page, 'R1', 'A')));
      await page.evaluate(() => {
        window.spoken = 0;
        new MutationObserver(list => (window.spoken += list.length)).observe(
          document.querySelector('.dnow [role="status"]'),
          { childList: true, characterData: true, subtree: true }
        );
        window.volts = new Set();
        const e = document.querySelector('.dvolts');
        new MutationObserver(() => window.volts.add(e.textContent)).observe(e, { childList: true });
        window.AS.app.run();
      });
      await page.waitForFunction(() => /\d\.\d\d V/.test(document.querySelector('.dvolts').textContent));
      await page.waitForFunction(() => window.volts.size > 1);
      ok((await page.evaluate(() => window.spoken)) === 0, 'a screen reader says each voltage');
      await page.waitForFunction(() =>
        [...document.querySelectorAll('[data-part="LED1"] .dsymbol path')].some(p =>
          /^#(?!fff)/.test(p.getAttribute('fill') ?? '')
        )
      );
      return t;
    },
    async 'diagram: save as SVG and PNG'() {
      const t = await show('/example/alarm', { ...DESKTOP, colorScheme: 'dark' }),
        { page } = t,
        svg = await download(page, 'Save the diagram as SVG'),
        text = svg.data.toString();
      ok(/_diagram\.svg$/.test(svg.name), svg.name);
      ok(
        text.startsWith('<svg xmlns') && text.includes('LED1') && text.includes('fill="#fff"'),
        'the SVG is not complete'
      );
      ok(!/var\(|dhits|style=/.test(text), 'the SVG needs the styles of the app');
      const png = await download(page, 'Save the diagram as PNG');
      ok(/_diagram\.png$/.test(png.name), png.name);
      const { corner, dark, width } = await page.evaluate(
        async bytes => {
          const image = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' })),
            c = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height }),
            g = c.getContext('2d');
          g.drawImage(image, 0, 0);
          const { data } = g.getImageData(0, 0, c.width, c.height);
          let dark = 0;
          for (let i = 0; i < data.length; i += 4) dark += data[i] < 90 ? 1 : 0;
          return { corner: [...data.slice(0, 4)].join(), dark, width: image.width };
        },
        [...png.data]
      );
      ok(corner === '255,255,255,255', 'the background is ' + corner);
      ok(dark > 1000 && width > 500, 'the PNG is empty');
      return t;
    },
    async 'diagram: the list of connections, and the keyboard'() {
      const t = await show('/example/alarm'),
        { page } = t;
      ok((await page.locator('.dlist').ariaSnapshot()).includes('R1 leg 2'), 'a screen reader has no list');
      await page.getByRole('button', { name: 'Show the list of connections' }).click();
      const line = page.getByRole('button', { name: 'R1 leg 2 is connected to LED1 anode.' });
      await line.focus();
      await page.keyboard.press('Enter');
      ok((await line.getAttribute('aria-pressed')) === 'true', 'the list does not mark the line');
      ok((await marked(page))[0] > 0, 'the diagram does not mark the line');
      await part(page, 'BZ1').focus();
      await page.keyboard.press('Enter');
      ok((await selected(page)) === 'BZ1', 'Enter does not select the part');
      const zoom = () => page.evaluate(() => window.AS.app.ws.diagram.view.k),
        k = await zoom();
      await page.keyboard.press('+');
      ok((await zoom()) > k, 'the key + does not zoom');
      await page.keyboard.press('0');
      ok(Math.abs((await zoom()) - k) < 0.01, 'the key 0 does not show the full diagram');
      return t;
    },
    async 'diagram: a finger at 390 px'() {
      const t = await show('/example/alarm', PHONE),
        { page } = t;
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
      await part(page, 'LED1').tap();
      ok((await selected(page)) === 'LED1', 'a tap does not select the part');
      ok(await page.locator('.mat').isVisible(), 'the breadboard is not visible');
      await page.touchscreen.tap(...(await lineAt(page, 'R1', 'A')));
      ok(
        (await marked(page)).every(n => n > 0),
        'a tap does not mark the line'
      );
      return t;
    },
    async 'diagram: dark theme, and an empty project'() {
      const t = await show('/project/new', { ...DESKTOP, colorScheme: 'dark' }),
        { page } = t;
      await page.getByText('There are no parts yet.').first().waitFor();
      ok(
        await page.getByRole('button', { name: 'Save the diagram as SVG' }).isDisabled(),
        'an empty diagram has a save button'
      );
      const filter = await page.evaluate(() => getComputedStyle(document.querySelector('.dsheet')).filter);
      ok(filter.includes('invert'), 'the sheet is white in the dark theme');
      return t;
    }
  };
};
