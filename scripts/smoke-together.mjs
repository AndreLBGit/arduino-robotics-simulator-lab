// The browser tests of the multimeter and the circuit diagram at the same time. scripts/smoke.mjs runs them.
import AS from '../lib/engine/index.js';

const led = () =>
    AS.mk()
      .power()
      .led('LED1', '8', 5, 'red')
      .done('void setup() { pinMode(8, OUTPUT); digitalWrite(8, HIGH); }\nvoid loop() {}\n'),
  SIZES = [
    { viewport: { width: 1280, height: 800 } },
    { viewport: { width: 1024, height: 640 } },
    { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }
  ];

export const togetherTests = ({ open, ok }) => {
  const check = async options => {
    const t = await open('/project/new', options),
      { page } = t,
      { width } = options.viewport,
      press = target => target[options.hasTouch ? 'tap' : 'click'](),
      tool = async name => {
        const button = page.getByRole('button', { name });
        if (!(await button.isVisible())) await press(page.getByRole('button', { name: 'More tools' }));
        await press(button);
      },
      picture = () => page.evaluate(() => window.AS.diagramSvg(window.AS.app.ws.diagram.d)),
      volts = text => page.waitForFunction(t => document.querySelector('.dvolts').textContent === t, text),
      meter = page.getByRole('region', { name: 'Multimeter' }),
      diagram = page.getByRole('region', { name: 'Circuit diagram' });
    await page.evaluate(p => window.AS.app.load(p, { type: 'free', id: 'both' }), led());
    if (options.hasTouch) await page.evaluate(() => window.AS.app.setTab('work'));
    await tool(/^Circuit diagram$/);
    await tool(/^Multimeter/);
    await meter.waitFor();
    await diagram.waitFor();
    const before = await picture(),
      project = await page.evaluate(() => JSON.stringify(window.AS.app.project));

    const [m, tools, d, uno] = await Promise.all([
      meter.boundingBox(),
      page.locator('.tools').boundingBox(),
      diagram.boundingBox(),
      page.locator('.mat [data-id="uno"]').boundingBox()
    ]);
    ok(m.y + m.height <= d.y || m.x + m.width <= d.x, `${width} px: the multimeter covers the diagram`);
    ok(m.y + m.height <= tools.y, `${width} px: the multimeter covers the tools of the breadboard`);
    ok(uno.y + uno.height <= d.y || uno.x + uno.width <= d.x, `${width} px: the diagram covers the Uno`);
    ok(uno.x >= m.x + m.width || uno.y >= m.y + m.height, `${width} px: the multimeter covers the Uno`);
    ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${width} px: the page is wide`);

    await press(meter.locator('input[value="ma"]'));
    await page.evaluate(() => {
      const { project, ws } = window.AS.app;
      ws.meter.setWire(project.wires.find(w => [w.a.pin, w.b.pin].includes('8')).id);
      window.AS.app.run();
    });
    await page.waitForFunction(() => Math.abs(document.querySelector('.mv').textContent - 12.5) < 0.05);
    const [x, y] = await page.evaluate(() => {
      const net = window.AS.app.ws.nl.netOf('R1', 'A'),
        r = [...document.querySelectorAll('.dhits path')].find(p => p.dataset.net === net).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    });
    if (options.hasTouch) await page.touchscreen.tap(x, y);
    else await page.mouse.click(x, y);
    await volts('4.69 V');
    ok((await picture()) === before, `${width} px: the open wire changes the diagram`);
    ok(
      await page.evaluate(() => window.AS.app.sim.part('LED1').st.b > 0.5 && !!document.querySelector('.amp')),
      'the meter is not in series'
    );
    await page.evaluate(() => {
      const { meter } = window.AS.app.ws;
      meter.meter.blown.add('ma');
      meter.changed();
    });
    await page.waitForFunction(() =>
      document.querySelector('.dvolts').textContent.startsWith('The two sides of the multimeter: ')
    );
    ok((await page.locator('.dvolts').textContent()).includes('5.00 V'), 'the Uno side does not have 5 V');
    await press(meter.getByRole('button', { name: 'Put in a new fuse' }));
    await volts('4.69 V');

    await page.locator('.dparts > [data-part="R1"]').press('Enter');
    ok(await page.evaluate(() => window.AS.app.ws.sel?.part === 'R1'), 'the diagram does not select the part');
    ok(!(await page.locator('.insp').isVisible()), 'the settings of the part cover the breadboard');
    await page.locator('.dparts > [data-part="R1"]').press('+');
    ok(await page.evaluate(() => !window.AS.app.ws.diagram.auto), 'the key + does not zoom the diagram');
    const state = () =>
      page.evaluate(() => {
        const { ws } = window.AS.app;
        return [ws.meter.open, ws.card.open, !!ws.diagram.pinned, !!ws.sel, ws.diagram.open].map(Number).join('');
      });
    const states = [await state()];
    for (let i = 0; i < 4; i++) {
      await page.keyboard.press('Escape');
      states.push(await state());
    }
    ok(states.join() === '11111,01111,00111,00011,00001', `${width} px: Escape gives ${states}`);
    await page.waitForFunction(() => !window.AS.app.sim.circuit.probe && !document.querySelector('.amp'));
    ok((await page.evaluate(() => JSON.stringify(window.AS.app.project))) === project, 'the project is different');
    return t;
  };
  return Object.fromEntries(
    SIZES.map(options => [
      `together: the multimeter and the circuit diagram at ${options.viewport.width} px`,
      () => check(options)
    ])
  );
};
