// The browser tests of the block view. scripts/smoke.mjs runs them.
const DESKTOP = { viewport: { width: 1500, height: 900 } },
  PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

export const blockTests = ({ open, load, ok, finger }) => {
  const code = page => page.evaluate(() => window.AS.app.editor.code),
    same = async (page, text, why) => {
      const now = await code(page);
      ok(now === text, `${why}: ${JSON.stringify(now)}`);
    },
    has = async (page, text) =>
      ok((await code(page)).includes(text), `the sketch has no "${text}": ${await code(page)}`),
    blocks = async (path, options = DESKTOP) => {
      const t = await open(path + '?view=blocks', options);
      await t.page.locator('.bcanvas .blk').first().waitFor();
      return t;
    },
    card = (page, name) => page.locator('.bpal').getByRole('button', { name, exact: true }).first(),
    place = (page, name) => page.locator('.bcanvas').getByRole('button', { name, exact: true }),
    block = (page, name) => page.locator('.bcanvas').getByRole('group', { name }).first(),
    middle = async e => {
      const b = await e.boundingBox();
      return [b.x + b.width / 2, b.y + b.height / 2];
    },
    /** The three ways to work: each one can add a block and change a field. */
    mouse = page => ({
      async add(name, where) {
        await page.getByLabel('Search blocks').fill(name.split(' ').slice(0, 2).join(' '));
        await card(page, name).click();
        // The left end is the field itself, also if a block is in it.
        await place(page, where).click({ position: { x: 8, y: 10 } });
      },
      async set(name, value) {
        const f = page.locator('.bcanvas').getByLabel(name, { exact: true });
        if ((await f.evaluate(e => e.tagName)) === 'SELECT') await f.selectOption(value);
        else {
          await f.fill(value);
          await f.press('Enter');
        }
      }
    }),
    touch = page => ({
      async add(name, where, group) {
        await page.locator('.bchips').getByRole('button', { name: group, exact: true }).tap();
        await card(page, name).tap();
        await place(page, where).tap();
      },
      set: mouse(page).set
    }),
    keyboard = page => {
      const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') || ''),
        until = async (key, name) => {
          for (let i = 0; i < 60 && (await focused()) !== name; i++) await page.keyboard.press(key);
          ok((await focused()) === name, `the keyboard does not find "${name}", but "${await focused()}"`);
        };
      return {
        until,
        focused,
        async add(name, where) {
          await card(page, name).focus();
          await page.keyboard.press('Enter');
          await until('ArrowUp', where);
          await page.keyboard.press('Enter');
        },
        async set(name, value) {
          await page.keyboard.press('Enter');
          await until('Tab', name);
          const list = await page.evaluate(() => document.activeElement.tagName === 'SELECT');
          if (list) await page.keyboard.type(value);
          else {
            await page.keyboard.press('ControlOrMeta+a');
            await page.keyboard.type(value);
            await page.keyboard.press('Enter');
          }
        }
      };
    };
  const NOTE = 'note: This code runs again and again.',
    BLINK =
      'void setup() {\n  // This code runs one time.\n  pinMode(13, OUTPUT);\n\n}\n\nvoid loop() {\n  // This code runs again and again.\n  digitalWrite(13, HIGH);\n  delay(250);\n  digitalWrite(13, LOW);\n  delay(1000);\n\n}\n',
    /** Builds a sketch that blinks, from the empty project. */
    blink = async (page, ui) => {
      await ui.add('set pin 13 as OUTPUT', 'in setup, after note: This code runs one time.', 'Pins');
      await ui.add('set pin 13 to HIGH', `in loop, after ${NOTE}`, 'Pins');
      await ui.add('wait 1000 milliseconds', 'in loop, after set pin 13 to HIGH', 'Time');
      await ui.set('time in wait 1000 milliseconds', '250');
      await ui.add('set pin 13 to HIGH', 'in loop, after wait 250 milliseconds', 'Pins');
      await page
        .locator('.bcanvas')
        .getByLabel('value in set pin 13 to HIGH', { exact: true })
        .last()
        .selectOption('LOW');
      await ui.add('wait 1000 milliseconds', 'in loop, after set pin 13 to LOW', 'Time');
      await same(page, BLINK, 'the sketch is different');
    },
    /** Runs the sketch until pin 13 was high and low. */
    seesBlink = async (page, start) => {
      await start();
      for (const level of [true, false, true])
        await page.waitForFunction(on => window.AS.app.sim.circuit.pins[13].net.v > 2.5 === on, level);
    },
    /** Puts the parts and the wires of the answer of this step on the bench. The sketch stays. */
    circuit = page =>
      page.evaluate(() => {
        const A = window.AS.app,
          before = A.snapshot(),
          s = A.coach.planOf(A.learn.lesson, A.learn.step);
        A.project.parts = s.parts;
        A.project.wires = s.wires;
        A.commit(before);
      }),
    /** Runs the sketch, and does the actions of the step until it passes. */
    pass = async (page, id) => {
      await page.waitForFunction(() => window.AS.app.codeOk);
      await page.waitForTimeout(500);
      await page.evaluate(() => {
        const A = window.AS.app;
        A.run();
        A.sim.speed = 5;
        const acts = [...(A.learn.step?.do || [])],
          go = () => {
            while (acts.length && A.sim.ms >= acts[0][0]) {
              const [, act, part, prop, value] = acts.shift();
              if (act === 'set') A.setProp(part, prop, value);
              else A.press(part, act === 'press');
            }
            if (acts.length) setTimeout(go, 10);
          };
        go();
      });
      await page
        .waitForFunction(q => window.AS.app.learn.run.done.has(q), id, { timeout: 25000 })
        .catch(async () => ok(false, `step ${id} does not pass: ${await code(page)}`));
      await page.evaluate(() => {
        window.AS.app.sim.stop();
        window.AS.app.learn.next();
      });
    };

  return {
    async 'blocks: a blinking LED with the mouse'() {
      const t = await blocks('/project/new'),
        { page } = t;
      await blink(page, mouse(page));
      await seesBlink(page, () => page.locator('.run').click());
      ok((await page.locator('.run').innerText()).includes('Stop'), 'the button does not show Stop');
      await mouse(page).set('time in wait 250 milliseconds', '300');
      await page.getByRole('button', { name: 'Run again' }).waitFor();
      await same(page, BLINK.replace('250', '300'), 'the delay');
      return t;
    },
    async 'blocks: a blinking LED with a finger at 390 px'() {
      const t = await blocks('/project/new', PHONE),
        { page } = t;
      ok(!(await page.locator('.ed').isVisible()), 'the code takes space from the blocks');
      ok((await page.locator('.bcanvas').boundingBox()).width === 390, 'the blocks do not have the full width');
      await blink(page, touch(page));
      const press = await finger(page),
        icon = block(page, /^wait 1000 milliseconds/).locator('.bicon'),
        [x, y] = await middle(icon),
        [tx, ty] = await middle(block(page, /^wait 250 milliseconds/)),
        cdp = await page.context().newCDPSession(page),
        send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points });
      ok(press, 'no finger');
      await send('touchStart', [{ x, y }]);
      for (let i = 1; i <= 8; i++)
        await send('touchMove', [{ x: x + ((tx - x) * i) / 8, y: y + ((ty + 14 - y) * i) / 8 }]);
      await send('touchEnd', []);
      ok(
        /delay\(250\);\n {2}delay\(1000\);/.test(await code(page)),
        `the drag did not move the block: ${await code(page)}`
      );
      await page.locator('.bfoot').getByRole('button', { name: 'Undo' }).tap();
      await same(page, BLINK, 'undo of the drag');
      await seesBlink(page, () => page.locator('.run').tap());
      await page.locator('#tabs').getByRole('button', { name: 'Blocks' }).tap();
      await page.locator('.views').getByRole('button', { name: 'Code' }).tap();
      ok(await page.locator('.ed').isVisible(), 'one tap does not show the code');
      return t;
    },
    async 'blocks: a blinking LED with the keyboard only'() {
      const t = await blocks('/project/new'),
        { page } = t,
        keys = keyboard(page);
      await blink(page, keys);
      await keys.until('ArrowUp', 'wait 250 milliseconds, in loop, after set pin 13 to HIGH');
      await page.keyboard.press('c');
      ok((await code(page)).match(/delay\(250\)/g).length === 2, 'C does not copy');
      await page.keyboard.press('m');
      await keys.until('ArrowUp', 'in setup, at the start');
      await page.keyboard.press('Enter');
      ok(/setup\(\) \{\n {2}delay\(250\);/.test(await code(page)), 'M does not move the block');
      ok(
        (await keys.focused()) === 'wait 250 milliseconds, in setup, at the start',
        'the focus is not on the moved block'
      );
      ok(
        (await page.locator('.blive').innerText()).includes('in setup, at the start'),
        'a screen reader does not hear the place'
      );
      await page.keyboard.press('Delete');
      await same(page, BLINK, 'Delete');
      await page.keyboard.press('ControlOrMeta+z');
      ok((await code(page)).match(/delay\(250\)/g).length === 2, 'the keyboard does not undo');
      await page.keyboard.press('ControlOrMeta+Shift+z');
      await seesBlink(page, () => page.keyboard.press('ControlOrMeta+Enter'));
      return t;
    },
    async 'blocks: an if with a sensor, a drag, a copy and a removal'() {
      const t = await blocks('/project/new'),
        { page } = t,
        ui = mouse(page),
        drag = async (from, to, dy = 0) => {
          await page.mouse.move(...from);
          await page.mouse.down();
          await page.mouse.move(from[0] + 12, from[1] + 4);
          await page.mouse.move(to[0], to[1] + dy, { steps: 10 });
          await page.mouse.up();
        };
      await ui.add('if read pin 2 == LOW', `in loop, after ${NOTE}`);
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.add('measure pin A0', 'a in 0 < 10');
      await ui.set('b in measure pin A0 < 10', '500');
      await has(page, 'if (analogRead(A0) < 500) {');
      const empty = page.locator('.bempty').first();
      await page.getByLabel('Search blocks').fill('set pin');
      await drag(await middle(card(page, 'set pin 13 to HIGH')), await middle(empty));
      await has(page, 'if (analogRead(A0) < 500) {\n    digitalWrite(13, HIGH);\n  }');
      await block(page, /^set pin 13 to HIGH/)
        .locator('.bicon')
        .click();
      const lines = await page.evaluate(() => window.AS.app.editor.picked.join());
      ok(lines === '9,9', `the code marks the lines ${lines}`);
      await page.getByRole('button', { name: 'Copy', exact: true }).click();
      ok((await code(page)).match(/digitalWrite/g).length === 2, 'no copy');
      const grip = await middle(block(page, /^set pin 13 to HIGH/).locator('.bicon'));
      await drag(grip, await middle(page.locator('.bpal')));
      ok((await code(page)).match(/digitalWrite/g).length === 1, 'a drag to the list does not remove the block');
      await page.locator('.ta').evaluate(e => {
        e.focus();
        e.setSelectionRange(e.value.indexOf('analogRead'), e.value.indexOf('analogRead'));
        e.click();
      });
      ok(
        (await page.locator('.blk.sel').getAttribute('aria-label')).startsWith('measure pin A0'),
        'a click on the code selects no block'
      );
      return t;
    },
    async 'blocks: undo and redo in one order with wires, text and stop lines'() {
      const t = await blocks('/example/alarm'),
        { page } = t,
        ui = mouse(page),
        state = () =>
          page.evaluate(() => {
            const A = window.AS.app;
            return JSON.stringify([A.editor.code, A.project.wires.length, [...A.editor.bps]]);
          }),
        undo = page.getByRole('button', { name: 'Undo', exact: true }),
        redo = page.getByRole('button', { name: 'Redo', exact: true }),
        seen = [];
      await page.evaluate(() => window.AS.app.editor.setStops([8]));
      seen.push(await state());
      await ui.add('wait 1000 milliseconds', 'in setup, at the start');
      ok((await page.evaluate(() => [...window.AS.app.editor.bps].join())) === '9', 'the stop line does not move');
      seen.push(await state());
      await page.evaluate(() => {
        const { ws, project } = window.AS.app;
        ws.select({ wire: project.wires[0].id });
        ws.remove();
      });
      seen.push(await state());
      await page.locator('.ta').press('ControlOrMeta+End');
      await page.keyboard.type('// end');
      seen.push(await state());
      await page.evaluate(() => window.AS.app.look.put(window.AS.lookup.find('millis')[0]));
      seen.push(await state());
      await page.locator('.views').getByRole('button', { name: 'Code' }).click();
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await ui.set('time in wait 1000 milliseconds', '40');
      seen.push(await state());
      await page.evaluate(() => window.AS.app.ws.select({ wire: window.AS.app.project.wires[0].id }));
      await page.locator('.bfoot').getByRole('button', { name: 'Delete', exact: true }).focus();
      await page.keyboard.press('Backspace');
      ok((await state()) === seen.at(-1), 'a key in the block view removes a wire');
      ok(new Set(seen).size === 6, 'an edit has no effect');
      for (const s of seen.slice(0, -1).reverse()) {
        await undo.click();
        ok((await state()) === s, `undo: ${await state()} is not ${s}`);
      }
      ok(await undo.isDisabled(), 'there are too many undo steps');
      for (const s of seen.slice(1)) {
        await redo.click();
        ok((await state()) === s, `redo: ${await state()} is not ${s}`);
      }
      return t;
    },
    async 'blocks: the choice of the view stays, and the first view is the code'() {
      const t = await open('/example/alarm', DESKTOP),
        { page } = t;
      ok(!(await page.locator('.blocks').isVisible()), 'the first view is not the code');
      const before = await code(page);
      await page.locator('.views').getByRole('button', { name: 'Blocks' }).click();
      await mouse(page).set('note in play note 900 on pin 7', '950');
      await page.waitForTimeout(800);
      await load(page);
      await page.locator('.bcanvas .blk').first().waitFor();
      await same(page, before.replace('900', '950'), 'after the reload');
      await page.locator('.views').getByRole('button', { name: 'Code' }).click();
      await load(page);
      ok(!(await page.locator('.blocks').isVisible()), 'the choice does not stay');
      return t;
    },
    async 'blocks: a missing brace, a wrong value and a code block'() {
      const t = await blocks('/project/new'),
        { page } = t,
        text = 'void setup() {\n}\n\nvoid loop() {\n  PORTB  |=  (1<<5) ;   /* keep */\n  delay(1000);\n}\n',
        type = s => page.evaluate(q => window.AS.app.editor.replaceAll(q), s);
      await type(text);
      const own = page.locator('.blk.g-code');
      ok(
        (await own.locator('.bcode').innerText()) === 'PORTB  |=  (1<<5) ;   /* keep */',
        'the text of the code block'
      );
      const field = page.locator('.bcanvas').getByLabel('time in wait 1000 milliseconds', { exact: true });
      await field.fill('12);');
      await field.press('Enter');
      ok(await page.locator('.bwhy').isVisible(), 'no reason for the wrong value');
      await same(page, text, 'a wrong value changes the sketch');
      await mouse(page).set('time in wait 1000 milliseconds', '20');
      await own.locator('.bicon').click();
      await page.getByRole('button', { name: 'Move', exact: true }).click();
      await place(page, 'in loop, after wait 20 milliseconds').click();
      await has(page, '  delay(20);\n  PORTB  |=  (1<<5) ;');
      await own.getByRole('button', { name: 'Open in the code' }).click();
      ok((await page.evaluate(() => window.AS.app.editor.caret().line)) === 6, 'the button opens a different line');
      await type(text.replace('loop() {', 'loop() '));
      await page.locator('.bbroken').waitFor();
      ok((await page.locator('.bcanvas .blk').count()) === 0, 'the view guesses the blocks');
      await page.getByRole('button', { name: 'Show the line' }).first().click();
      await type(text);
      await own.waitFor();
      return t;
    },
    async 'blocks: a pause, an error and a stop line show at the block'() {
      const t = await blocks('/example/alarm'),
        { page } = t;
      await page.evaluate(() => {
        window.AS.app.editor.setStops([3]);
        window.AS.app.run();
      });
      await page.locator('.blk.ex').waitFor();
      ok(
        (await page.locator('.blk.ex').getAttribute('aria-label')).startsWith('set pin 8 as OUTPUT'),
        'the present block'
      );
      await page.evaluate(() => {
        const A = window.AS.app;
        A.sim.stop();
        A.editor.replaceAll(A.editor.code.replace('900', 'nine'));
      });
      await page.locator('.blk.bad > .bwhy').waitFor();
      ok(
        (await page.locator('.blk.bad').first().getAttribute('aria-label')).includes('nine'),
        'the error is at a different block'
      );
      return t;
    },
    async 'blocks: lesson 1 with blocks only'() {
      const t = await blocks('/lesson/1'),
        { page } = t;
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await pass(page, 'run');
      const marked = page.locator('.blk.coachhere');
      await marked.first().waitFor();
      ok((await marked.count()) === 2, `the coach marks ${await marked.count()} blocks`);
      ok(
        (await marked.first().getAttribute('aria-label')).startsWith('wait 1000'),
        'the coach marks a different block'
      );
      for (let i = 0; i < 2; i++) {
        const f = marked.first().locator('input').first();
        await f.fill('200');
        await f.press('Enter');
        await page.waitForTimeout(100);
      }
      await pass(page, 'fast');
      return t;
    },
    async 'blocks: lesson 9 with a light sensor and blocks only'() {
      const t = await blocks('/lesson/9'),
        { page } = t,
        ui = mouse(page);
      await page.getByRole('button', { name: 'Start', exact: true }).click();
      await circuit(page);
      for (let i = 0; i < 2; i++) await page.evaluate(() => window.AS.app.learn.next());
      await pass(page, 'read');
      await ui.add('if read pin 2 == LOW , else', 'in loop, after show light and start a new line');
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.set('a in 0 < 10', 'light');
      await ui.set('b in light < 10', '700');
      await ui.add('set pin 13 to HIGH', 'in if light < 700');
      await ui.set('pin in set pin 13 to HIGH', '8');
      await ui.add('set pin 13 to HIGH', 'in if light < 700, else');
      await ui.set('pin in set pin 13 to HIGH', '8');
      await page
        .locator('.bcanvas')
        .getByLabel('value in set pin 8 to HIGH', { exact: true })
        .last()
        .selectOption('LOW');
      await pass(page, 'code');
      return t;
    },
    async 'blocks: the project Plant guard with blocks only'() {
      const t = await blocks('/build/plant'),
        { page } = t,
        ui = mouse(page),
        field = (name, value, nth) => {
          const f = page.locator('.bcanvas').getByLabel(name, { exact: true });
          return (nth === 'last' ? f.last() : f.first())
            .fill(value)
            .then(() => (nth === 'last' ? f.last() : f.first()).press('Enter'));
        };
      await page.getByRole('button', { name: 'Start stage 1' }).click();

      await circuit(page);
      await ui.add('start the Serial Monitor at speed 9600', 'in setup');
      await ui.add('show Hello and start a new line', 'in loop');
      await ui.add('measure pin A0', 'value in show Hello and start a new line');
      await ui.add('wait 1000 milliseconds', 'in loop, after show measure pin A0 and start a new line');
      await ui.set('time in wait 1000 milliseconds', '500');
      await pass(page, 'measure');

      await circuit(page);
      await ui.add('LCD lcd : start', 'in setup, at the start');
      await ui.add('LCD lcd : light on', 'in setup, after LCD lcd : start');
      await ui.add('make int number = 0', 'in loop, at the start');
      await ui.set('name in make int number = 0', 'water');
      await ui.add('keep 0 between 0 and 255', 'value in make int water = 0');
      await ui.set('high in keep 0 between 0 and 255', '100');
      await ui.add('change 0 from 0 - 1023 to 0 - 255', 'value in keep 0 between 0 and 100');
      await ui.add('measure pin A0', 'value in change 0 from 0 - 1023 to 0 - 255');
      await ui.set('low in change measure pin A0 from 0 - 1023 to 0 - 255', '614');
      await ui.set('high in change measure pin A0 from 614 - 1023 to 0 - 255', '266');
      await ui.set('newHigh in change measure pin A0 from 614 - 266 to 0 - 255', '100');
      const water = 'make int water = keep change measure pin A0 from 614 - 266 to 0 - 100 between 0 and 100';
      await ui.add('LCD lcd : go to column 0 , row 0', `in loop, after ${water}`);
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : go to column 0 , row 0');
      await field('value in LCD lcd : show Hello', 'Water: ');
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : show Water: ');
      await ui.add('variable', 'value in LCD lcd : show Hello');
      await ui.add('LCD lcd : show Hello', 'in loop, after LCD lcd : show water');
      await field('value in LCD lcd : show Hello', ' %   ');
      await pass(page, 'percent');

      await circuit(page);
      await ui.add('make bool flag = false', 'at the top of the sketch, at the start');
      await ui.set('name in make bool flag = false', 'dry');
      await ui.add('set pin 13 as OUTPUT', 'in setup, at the start');
      await ui.set('pin in set pin 13 as OUTPUT', '8');
      await ui.add('set pin 13 as OUTPUT', 'in setup, at the start');
      await ui.set('pin in set pin 13 as OUTPUT', '9');
      const when = async (sign, limit, value) => {
        await ui.add('if read pin 2 == LOW', `in loop, after ${water}`);
        await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
        await ui.set('a in 0 < 10', 'water');
        await ui.set('op in water < 10', sign);
        await ui.set(`b in water ${sign} 10`, limit);
        await ui.add('set number to 0', `in if water ${sign} ${limit}`);
        await ui.set('name in set water to 0', 'dry');
        await ui.set('value in set dry to 0', value);
      };
      await when('<', '30', 'true');
      await when('>', '35', 'false');
      for (const [pin, sign] of [
        ['9', '=='],
        ['8', '!=']
      ]) {
        await ui.add('set pin 13 to HIGH', 'in loop, after if water < 30');
        await ui.set('pin in set pin 13 to HIGH', pin);
        await ui.add('0 < 10', `value in set pin ${pin} to HIGH`);
        await ui.set('a in 0 < 10', 'dry');
        await ui.set('op in dry < 10', sign);
        await ui.set(`b in dry ${sign} 10`, 'true');
      }
      await pass(page, 'lights');

      await circuit(page);
      await ui.add('make long bigNumber = 0', 'at the top of the sketch, at the start');
      await ui.set('name in make long bigNumber = 0', 'last');
      await ui.add('if read pin 2 == LOW', 'in loop, after if water < 30');
      await ui.add('true and true', 'condition in if read pin 2 == LOW');
      await ui.set('a in true and true', 'dry');
      await ui.add('0 < 10', 'b in dry and true');
      await ui.set('op in 0 < 10', '>');
      await ui.set('b in 0 > 10', '2000');
      await ui.add('1 - 1', 'a in 0 > 2000');
      await ui.add('milliseconds since the start', 'a in 1 - 1');
      await ui.set('b in milliseconds since the start - 1', 'last');
      const beep = 'if dry and milliseconds since the start - last > 2000';
      await ui.add('set number to 0', `in ${beep}`);
      await ui.add('milliseconds since the start', 'value in set last to 0');
      await ui.add('play note 440 on pin 8 for 500 milliseconds', `in ${beep}, at the start`);
      await ui.set('pin in play note 440 on pin 8 for 500 milliseconds', '6');
      await ui.set('time in play note 440 on pin 6 for 500 milliseconds', '100');
      await ui.add('if read pin 2 == LOW , else', `in loop, after ${beep}`);
      await ui.add('0 < 10', 'condition in if read pin 2 == LOW');
      await ui.set('a in 0 < 10', 'dry');
      await ui.set('op in dry < 10', '==');
      await ui.set('b in dry == 10', 'true');
      await ui.add('LCD lcd : show Hello', 'in if dry == true');
      await field('value in LCD lcd : show Hello', 'Give me water ');
      await ui.add('LCD lcd : show Hello', 'in if dry == true, else');
      await field('value in LCD lcd : show Hello', ' '.repeat(14));
      await ui.add('LCD lcd : go to column 0 , row 0', `in loop, after ${beep}`);
      await page
        .locator('.bcanvas')
        .getByLabel('row in LCD lcd : go to column 0 , row 0', { exact: true })
        .first()
        .fill('1');
      await page.keyboard.press('Enter');
      await ui.set('time in wait 500 milliseconds', '200');
      await pass(page, 'call');
      ok(!(await page.locator('.blk.g-code').count()), 'the sketch has a code block');
      return t;
    },
    async 'blocks: each sketch opens and stays the same'() {
      const t = await blocks('/project/new'),
        { page } = t;
      const bad = await page.evaluate(async () => {
        const AS = window.AS,
          A = AS.app,
          list = [
            ...AS.lessons.map(l => () => A.openLesson(l)),
            ...AS.projects.map(l => () => A.openBuild(l)),
            ...AS.challenges.map(c => () => A.openChallenge(c)),
            ...AS.examples.map(x => () => A.openExample(x))
          ],
          out = [];
        const look = name => {
          const before = A.editor.code;
          A.blocks.set(true);
          const n = document.querySelectorAll('.bcanvas .blk').length;
          A.blocks.set(false);
          if (A.editor.code !== before) out.push(name + ' changed');
          if (n < 2) out.push(`${name} has ${n} blocks`);
        };
        for (const go of list) {
          go();
          look(A.cur.id);
          const l = A.learn.lesson || A.learn.game?.c,
            answers = l ? [...(l.steps || []).map(s => s.sol?.()), l.solution?.()].filter(Boolean) : [];
          for (const [i, s] of answers.entries()) {
            A.editor.setCode(s.code);
            look(`${A.cur.id} answer ${i + 1}`);
          }
          await new Promise(r => setTimeout(r));
        }
        return { out, n: list.length };
      });
      ok(bad.n > 60, `only ${bad.n} sketches`);
      ok(!bad.out.length, bad.out.join(', '));
      return t;
    },
    async 'blocks: an edit in the largest project shows in 100 ms'() {
      const t = await blocks('/build/square'),
        { page } = t;
      const ms = await page.evaluate(() => {
        const A = window.AS.app,
          L = window.AS.projects.flatMap(l => l.steps.map(s => s.sol().code)).sort((a, b) => b.length - a.length),
          times = [];
        A.editor.setCode(L[0]);
        A.blocks.sync();
        for (let i = 0; i < 15; i++) {
          const e = A.blocks.tree.all.find(q => q.block.kind === 'delay' || q.block.kind === 'digitalWrite'),
            start = performance.now();
          A.blocks.select(e.block.key);
          A.blocks.copy();
          document.body.getBoundingClientRect();
          times.push(performance.now() - start);
        }
        return { ms: Math.round(times.sort((a, b) => a - b)[7]), most: Math.round(times.at(-1)), size: L[0].length };
      });
      console.log(`     an edit in ${ms.size} letters: ${ms.ms} ms, the slowest ${ms.most} ms`);
      ok(ms.ms < 100, `an edit takes ${ms.ms} ms`);
      return t;
    }
  };
};
