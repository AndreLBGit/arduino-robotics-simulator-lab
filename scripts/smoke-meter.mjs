// The browser tests of the multimeter. scripts/smoke.mjs runs them.
import AS from '../lib/engine/index.js';

const HIGH8 = 'void setup() { pinMode(8, OUTPUT); digitalWrite(8, HIGH); }\nvoid loop() {}\n',
  MA = (3.2 / 256) * 1000,
  led = () => AS.mk().power().led('LED1', '8', 5, 'red').done(HIGH8),
  desk = { viewport: { width: 1280, height: 800 } };

export const meterTests = ({ open, ok, finger }) => {
  /** Opens the circuit with an LED and the multimeter. */
  const bench = async (options = desk, key = false) => {
    const t = await open('/project/new', options),
      { page } = t,
      panel = page.getByRole('region', { name: 'Multimeter' }),
      tap = options.hasTouch;
    await page.evaluate(p => window.AS.app.load(p, { type: 'free', id: 'meter' }), led());
    if (tap) await page.evaluate(() => window.AS.app.setTab('work'));
    const button = page.getByRole('button', { name: 'Multimeter: volts, current and resistance' });
    if (!(await button.isVisible())) await page.getByRole('button', { name: 'More tools' })[tap ? 'tap' : 'click']();
    if (key) {
      await button.focus();
      await page.keyboard.press('Enter');
    } else await button[tap ? 'tap' : 'click']();
    await panel.waitFor();
    const hole = name =>
      page
        .evaluate(name => {
          const q = window.AS.app.ws.pointByName(name);
          return [q.x, q.y];
        }, name)
        .then(g => t.at(...g));
    return {
      ...t,
      panel,
      hole,
      dial: id => panel.locator(`input[value="${id}"]`)[tap ? 'tap' : 'click'](),
      click: async name => page.mouse.click(...(await hole(name))),
      run: () => page.evaluate(() => window.AS.app.run()),
      stop: () => page.evaluate(() => window.AS.app.sim.stop()),
      says: text => panel.getByText(text).waitFor(),
      value: async (near, unit, tolerance) => {
        await page.waitForFunction(
          ([near, unit, tolerance]) => {
            const p = document.querySelector('.meter');
            return (
              p.dataset.state === 'ok' &&
              p.querySelector('.mu').textContent === unit &&
              Math.abs(+p.querySelector('.mv').textContent - near) <= tolerance
            );
          },
          [near, unit, tolerance]
        );
      }
    };
  };
  const wireOf = (page, pin) =>
    page.evaluate(pin => window.AS.app.project.wires.find(w => w.a.pin === pin || w.b.pin === pin).id, pin);
  /** A point of the wire that is far from each hole. */
  const onWire = async (t, id) =>
    t.at(
      ...(await t.page.evaluate(id => {
        const { ws } = window.AS.app,
          path = ws.wireEls.get(id).g.querySelector('path'),
          n = path.getTotalLength();
        for (let s = 0.3; s < 0.8; s += 0.01) {
          const q = path.getPointAtLength(n * s),
            g = { x: q.x / 10, y: q.y / 10 };
          if (!ws.endpointAt(g, 0.45) && ws.wireAt(g, 0.3)?.id === id) return [g.x, g.y];
        }
        throw new Error('the wire has no free place');
      }, id))
    );

  return {
    async 'multimeter: volts, minus sign, a moved probe and close'() {
      const t = await bench(),
        { page, panel, says, value } = t,
        before = await page.evaluate(() => JSON.stringify(window.AS.app.project));
      await says('Click a point for the red probe.');
      await t.click('b5');
      await says('Click a point for the black probe (COM).');
      await t.click('bn1');
      await says('Click Run to measure. This dial needs power.');
      await t.run();
      await value(4.69, 'V', 0.02);
      await panel.getByRole('button', { name: 'Swap the red and the black probe' }).click();
      await value(-4.69, 'V', 0.02);
      await panel.getByRole('button', { name: 'Swap the red and the black probe' }).click();
      await page.mouse.move(...(await t.hole('b5')));
      await page.mouse.down();
      await page.mouse.move(...(await t.hole('b9')), { steps: 8 });
      await page.mouse.up();
      await panel.getByText('Red: b9').waitFor();
      await value(1.93, 'V', 0.02);
      await t.click('b20');
      await says('One point has no known voltage. It has no connection to the supply or to GND.');
      ok((await panel.locator('output').innerText()) === '- - -', 'the display shows an invented number');
      ok((await page.evaluate(() => JSON.stringify(window.AS.app.project))) === before, 'the meter is in the project');
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      ok(
        await page.evaluate(() => !window.AS.app.sim.circuit.probe && !document.querySelector('.probe, .amp')),
        'the meter stays in the circuit'
      );
      return t;
    },
    async 'multimeter: current in a wire, a deleted wire and a new project'() {
      const t = await bench(),
        { page, panel, says } = t,
        id = await wireOf(page, '8');
      await t.dial('ma');
      await says('Click a wire. The meter then goes in series in this wire.');
      await page.mouse.click(...(await onWire(t, id)));
      await t.run();
      await t.value(MA, 'mA', 0.03);
      await says('The wire is open. Its current flows through the meter.');
      ok(
        await page.evaluate(id => {
          const { g } = window.AS.app.ws.wireEls.get(id);
          return !!g.querySelector('.amp') && !!g.querySelector('path').getAttribute('stroke-dasharray');
        }, id),
        'the picture shows a closed wire'
      );
      ok(await page.evaluate(() => window.AS.app.sim.part('LED1').st.b > 0.5), 'the LED is dark');
      await page.evaluate(id => {
        const A = window.AS.app,
          s = A.snapshot();
        A.project.wires = A.project.wires.filter(w => w.id !== id);
        A.commit(s);
      }, id);
      await says('Click a wire. The meter then goes in series in this wire.');
      ok(await page.evaluate(() => !window.AS.app.sim.circuit.probe), 'the meter stays in the circuit');
      await page.evaluate(() => window.AS.app.openLesson(window.AS.lessons[0]));
      await panel.waitFor({ state: 'hidden' });
      ok(await page.evaluate(() => !window.AS.app.sim.meter), 'the new project has the meter');
      return t;
    },
    async 'multimeter: resistance and the sound need a stopped sketch'() {
      const t = await bench(),
        { page, says } = t,
        hears = () => page.evaluate(() => window.AS.app.audio.v.get('#meter')?.f ?? 0);
      await t.dial('ohm');
      await t.click('b5');
      await t.click('b9');
      await t.value(0.22, 'kΩ', 0.0005);
      await t.run();
      await says('Click Stop first. This dial measures only without power.');
      await t.stop();
      await t.dial('beep');
      await says('No beep: 50 Ω or more.');
      ok((await hears()) === 0, 'a sound at 220 Ω');
      await t.panel.getByRole('button', { name: /^Red/ }).click();
      await t.click('d9');
      await says('Beep: the two points are connected.');
      await page.waitForFunction(() => window.AS.app.audio.v.get('#meter')?.f > 0);
      await page.evaluate(() => window.AS.app.audio.toggle());
      ok((await hears()) === 0, 'the Sound setting does not stop the sound');
      return t;
    },
    async 'multimeter: a blown fuse and a new fuse'() {
      const t = await bench(),
        { page, panel, says } = t,
        fuse = panel.getByRole('button', { name: 'Put in a new fuse' });
      await t.dial('ma');
      await t.click('5V');
      await t.click('GND1');
      ok(!(await fuse.isVisible()), 'the fuse is open before the run');
      await t.run();
      await says(/^The fuse is open\. The current was more than 200 mA for 10 ms\./);
      ok(await page.evaluate(() => window.AS.app.sim.state === 'running'), 'the sketch stopped');
      await page.mouse.click(...(await onWire(t, await wireOf(page, '8'))));
      await fuse.click();
      await t.value(MA, 'mA', 0.03);
      return t;
    },
    async 'multimeter: with the keyboard'() {
      const t = await bench(desk, true),
        { page, panel, says } = t;
      await page.waitForFunction(() => document.activeElement.value === 'vdc');
      await panel.locator('summary').focus();
      await page.keyboard.press('Enter');
      const red = panel.getByRole('combobox', { name: 'Red probe' }),
        black = panel.getByRole('combobox', { name: 'Black (COM) probe' });
      await red.focus();
      await page.keyboard.type('zz9');
      await page.keyboard.press('Tab');
      await says('There is no hole or pin with the name zz9.');
      for (const [text, name] of [
        ['D9', '9'],
        ['d9', 'd9']
      ]) {
        await red.fill(text);
        await page.keyboard.press('Tab');
        await panel.getByRole('button', { name: `Red: ${name}`, exact: true }).waitFor();
      }
      await red.fill('b5');
      await page.keyboard.press('Tab');
      await black.focus();
      await page.keyboard.type('gnd');
      await page.keyboard.press('Tab');
      await t.run();
      await t.value(4.69, 'V', 0.02);
      await panel.getByRole('radio', { name: 'DC voltage between two points' }).focus();
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowRight');
      ok(await panel.getByRole('radio', { name: 'Current up to 200 mA' }).isChecked(), 'the arrow keys do not work');
      await panel.getByRole('combobox', { name: 'Wire' }).selectOption(await wireOf(page, '8'));
      const fuse = panel.getByRole('button', { name: 'Put in a new fuse' });
      if (await fuse.isVisible()) await fuse.press('Enter');
      await t.value(MA, 'mA', 0.03);
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'hidden' });
      return t;
    },
    async 'multimeter: with a finger at 390 px'() {
      const t = await bench({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }),
        { page, panel, says } = t,
        press = await finger(page);
      await says('Tap a point for the red probe.');
      await press(...(await t.hole('b5')));
      await says('Tap a point for the black probe (COM).');
      await press(...(await t.hole('bn1')));
      await t.run();
      await t.value(4.69, 'V', 0.02);
      const box = await panel.boundingBox(),
        top = await t.hole('tp1');
      ok(box.x >= 0 && box.x + box.width <= 390, 'the panel is too wide');
      ok(top[1] > box.y + box.height, 'the panel covers the breadboard');
      await t.dial('ma');
      await press(...(await onWire(t, await wireOf(page, '8'))));
      const fuse = panel.getByRole('button', { name: 'Put in a new fuse' });
      if (await fuse.isVisible()) await fuse.tap();
      await t.value(MA, 'mA', 0.03);
      ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the page is too wide');
      return t;
    }
  };
};
