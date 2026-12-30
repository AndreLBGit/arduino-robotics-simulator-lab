// Makes the pictures and animations of the README. Start the app first (npm run dev), then: node scripts/media.mjs [name,name]
// It needs Google Chrome and ffmpeg. It does not touch the data folder.
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { chromium } from '@playwright/test';
import AS from '../lib/engine/index.js';
import { noStore } from './no-store.mjs';
import { cards, drawings } from './cards.mjs';
import { classPicture } from './class-media.mjs';

const URL0 = process.env.APP_URL || 'http://localhost:3000',
  OUT = 'docs/media',
  only = process.argv[2];
const browser = await chromium.launch({ channel: 'chrome' });

/** Opens the app in a new profile with an empty store. */
async function open(url, { width = 1440, height = 900, dark = false, scale = 1, touch = false, init } = {}) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: scale,
    hasTouch: touch,
    isMobile: touch,
    colorScheme: dark ? 'dark' : 'light'
  });
  await noStore(context);
  await context.addInitScript(() => localStorage.setItem('as.demo', '{"part":true,"wire":true}'));
  if (init) await context.addInitScript({ path: init });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(URL0 + url);
  await page.waitForFunction(() => window.AS && window.AS.app);
  await page.addStyleTag({
    content:
      'nextjs-portal{display:none!important} #pt{position:fixed;left:0;top:0;z-index:9999;pointer-events:none;width:22px;height:22px;margin:-2px 0 0 -3px}'
  });
  await page.evaluate(() => {
    const d = document.createElement('div');
    d.id = 'pt';
    d.innerHTML =
      '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M3 2v16l4.300-4 2.700 6 3-1.300-2.700-5.900H16z" fill="#111" stroke="#fff" stroke-width="1.500"/></svg>';
    document.body.append(d);
    const go = e => {
      d.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
    };
    d.style.transform = 'translate(700px,450px)';
    window.addEventListener('pointermove', go, true);
    window.addEventListener('pointerdown', go, true);
  });
  await page.waitForTimeout(500);
  await page.evaluate(() => window.AS.app.msgbar?.remove()); // The tip covers a part of the circuit.
  return page;
}

/** A mouse with a natural speed. */
function hand(page) {
  let at = [700, 450];
  const move = async (to, ms = 600) => {
    const from = at,
      n = Math.max(4, Math.round(ms / 16));
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        k = t * t * (3 - 2 * t);
      await page.mouse.move(from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k);
      await page.waitForTimeout(12);
    }
    at = to;
  };
  const click = async (to, ms) => {
    await move(to, ms);
    await page.waitForTimeout(120);
    await page.mouse.down();
    await page.waitForTimeout(80);
    await page.mouse.up();
  };
  const drag = async (a, b, ms = 900) => {
    await move(a, 500);
    await page.waitForTimeout(120);
    await page.mouse.down();
    await move(b, ms);
    await page.waitForTimeout(220);
    await page.mouse.up();
    await page.waitForTimeout(450);
  };
  const mid = async loc => {
    const b = await loc.boundingBox();
    return [b.x + b.width / 2, b.y + b.height / 2];
  };
  const at2 = (x, y) =>
    page.evaluate(
      ([gx, gy]) => {
        const w = window.AS.app.ws,
          s = w.screen(gx, gy),
          r = w.svg.getBoundingClientRect();
        return [s.x + r.left, s.y + r.top];
      },
      [x, y]
    );
  return {
    move,
    click,
    drag,
    mid,
    grid: at2,
    button: async (name, ms) => click(await mid(page.getByRole('button', { name, exact: true }).first()), ms)
  };
}

const still = async (page, name, clip) => {
  await page.evaluate(() => {
    document.getElementById('pt').style.display = 'none';
  });
  await page.screenshot({ path: `${OUT}/${name}.png`, clip });
  await page.context().close();
  console.log(name, Math.round(fs.statSync(`${OUT}/${name}.png`).size / 1024) + ' kB');
};

/** Makes the title above a feature picture of the README. */
async function title(text, file) {
  const page = await open('/project/new', { scale: 2 });
  await page.evaluate(text => {
    document.body.innerHTML =
      '<div id="title" style="width:420px;height:46px;box-sizing:border-box;padding:0 14px;display:flex;align-items:center;background:#f2b705;color:#1c2326;font:750 20px/1 var(--display)"></div>';
    document.getElementById('title').textContent = text;
  }, text);
  await page.evaluate(() => document.fonts.ready);
  await page.locator('#title').screenshot({ path: file });
  await page.context().close();
}

/** Records all changes of the page and makes a GIF from them. head: a title above the GIF. area: the part of the page that the GIF shows, [x, y, width, height]. */
async function film(page, name, play, { width = 900, fps = 14, clip, area, head } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'film-')),
    cdp = await page.context().newCDPSession(page),
    frames = [],
    writes = [];
  let open = true;
  const view = page.viewportSize(),
    cut = area
      ? `crop=iw*${area[2] / view.width}:ih*${area[3] / view.height}:iw*${area[0] / view.width}:ih*${area[1] / view.height},`
      : '';
  cdp.on('Page.screencastFrame', f => {
    if (!open) return;
    const file = path.join(dir, String(frames.length).padStart(5, '0') + '.png');
    frames.push([file, f.metadata.timestamp]);
    writes.push(fs.promises.writeFile(file, Buffer.from(f.data, 'base64')));
    cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'png', everyNthFrame: 2 });
  await play(hand(page));
  open = false;
  await cdp.send('Page.stopScreencast');
  await Promise.all(writes);
  const list =
    frames
      .map(([file, t], i) => `file '${file}'\nduration ${Math.max(0.02, (frames[i + 1]?.[1] ?? t + 1) - t).toFixed(3)}`)
      .join('\n') + `\nfile '${frames.at(-1)[0]}'\n`;
  fs.writeFileSync(path.join(dir, 'list.txt'), list);
  if (clip) {
    // A film for the home page, and its first picture.
    const from = ['-y', '-v', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt')];
    execFileSync('ffmpeg', [
      ...from,
      ...[
        '-vf',
        'fps=24,format=yuv420p',
        '-c:v',
        'libx264',
        '-crf',
        '27',
        '-preset',
        'slow',
        '-movflags',
        '+faststart',
        '-an'
      ],
      `public/clips/${name}.mp4`
    ]);
    fs.copyFileSync(frames[0][0], `public/clips/${name}.png`);
    fs.rmSync(dir, { recursive: true });
    await page.context().close();
    return console.log(
      name,
      frames.length,
      'frames',
      Math.round(fs.statSync(`public/clips/${name}.mp4`).size / 1024) + ' kB'
    );
  }
  await title(head, path.join(dir, 'title.png'));
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-f',
    'concat',
    '-safe',
    '0',
    '-i',
    path.join(dir, 'list.txt'),
    '-i',
    path.join(dir, 'title.png'),
    '-filter_complex',
    `[0]${cut}fps=${fps},scale=${width}:-1:flags=lanczos[film];[1]scale=${width}:-1[head];[head][film]vstack,split[a][b];[a]palettegen=max_colors=160:stats_mode=diff[p];[b][p]paletteuse=dither=bayer:bayer_scale=5:diff_mode=rectangle`,
    `${OUT}/${name}.gif`
  ]);
  // A visitor who stops animations sees this picture.
  const gif = `${OUT}/${name}.gif`,
    long = +execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', gif]);
  execFileSync('ffmpeg', [
    '-y',
    '-v',
    'error',
    '-ss',
    String(long * 0.55),
    '-i',
    gif,
    '-frames:v',
    '1',
    gif.replace('.gif', '.png')
  ]);
  fs.rmSync(dir, { recursive: true });
  await page.context().close();
  console.log(name, frames.length, 'frames', Math.round(fs.statSync(`${OUT}/${name}.gif`).size / 1024) + ' kB');
}

/** Does the next marked action of the lesson. */
async function guided(page, h) {
  // The card "It works" has a button for the next step.
  const go = page.locator('.stepcard .go');
  if (await go.isVisible()) {
    await h.click(await h.mid(go), 450);
    await page.waitForTimeout(500);
  }
  const a = await page.evaluate(() => {
    const b = window.AS.app.coach.list[0];
    return (
      b && {
        type: b.type,
        key: b.key,
        kind: b.kind,
        x: b.x,
        y: b.y,
        a: b.a && { x: b.a.x, y: b.a.y },
        b: b.b && { x: b.b.x, y: b.b.y }
      }
    );
  });
  if (!a) return false;
  if (a.type === 'wire') await h.drag(await h.grid(a.a.x, a.a.y), await h.grid(a.b.x, a.b.y));
  else {
    const off = await page.evaluate(k => {
      const p = window.AS.parts.get(k).pins;
      return [p.reduce((s, q) => s + q.x, 0) / p.length, p.reduce((s, q) => s + q.y, 0) / p.length];
    }, a.kind);
    await h.drag(await h.mid(page.locator(`#tray [data-card="${a.key}"]`)), await h.grid(a.x + off[0], a.y + off[1]));
  }
  return true;
}

const jobs = {
  async workbench() {
    for (const dark of [false, true]) {
      const page = await open('/example/weather', { dark, scale: 1.5 });
      await page.evaluate(() => {
        const A = window.AS.app;
        A.toggleLessons(false);
        A.dock.show('plot');
        A.run();
      });
      // The weather changes slowly, so the plotter has two curves.
      for (let i = 0; i < 44; i++) {
        await page.evaluate(k => {
          const A = window.AS.app;
          A.setProp('DHT1', 'temp', Math.round(22 + 5 * Math.sin(k / 6)));
          A.setProp('DHT1', 'hum', Math.round(52 + 11 * Math.cos(k / 8)));
        }, i);
        await page.waitForTimeout(500);
      }
      await still(page, dark ? 'workbench-dark' : 'workbench-light');
    }
  },
  async guided() {
    const page = await open('/lesson/2', { width: 1200, height: 760, scale: 2 });
    await film(
      page,
      'guided-wiring',
      async h => {
        await page.waitForTimeout(500);
        await h.button('Start', 500);
        await page.waitForTimeout(500);
        while (await guided(page, h));
        await h.button('Run');
        await h.move([350, 330], 500); // An empty place: no card opens over the LED.
        await page.waitForTimeout(3200);
      },
      { width: 560, fps: 10, area: [305, 128, 430, 632], head: 'Build with a guide' }
    );
  },
  async explain(look) {
    const page = await open('/example/weather', {
      width: 1200,
      height: 760,
      dark: look === 'dark',
      scale: look ? 1 : 2
    });
    await page.evaluate(() => {
      window.AS.app.toggleLessons(false);
      window.AS.app.run();
    });
    await film(
      page,
      look ? `explain-${look}` : 'hover-cards',
      async h => {
        const [x, y] = await page.evaluate(() => {
          const u = window.AS.app.project.parts.find(p => p.kind === 'uno');
          return [u.x, u.y];
        });
        // Pin 3, the chip, the USB port and the 5V port
        for (const [dx, dy] of [
          [23, 1],
          [17, 14],
          [-0.8, 5],
          [15, 20]
        ]) {
          await h.move(await h.grid(x + dx, y + dy), 650);
          await page.waitForTimeout(2100);
        }
      },
      { clip: look, width: 720, fps: 12, area: [200, 262, 560, 428], head: 'Point and learn' }
    );
  },
  async debug(look) {
    const page = await open('/lesson/18', { width: 1200, height: 760, dark: look === 'dark', scale: look ? 1 : 2 });
    await page.evaluate(() => {
      const A = window.AS.app;
      A.replace(window.AS.lessons[17].solution());
      A.toggleLessons(false);
    });
    // The README shows only the sketch and its variables. The sketch is short there and keeps its width.
    if (!look)
      await page.evaluate(() => {
        const code = document.getElementById('code');
        code.style.setProperty('--dockh', '390px');
        code.parentElement.style.setProperty('--codew', '400px');
      });
    await film(
      page,
      look ? `debug-${look}` : 'debug',
      async h => {
        const line = await page.evaluate(
          () =>
            1 +
            window.AS.app.editor.code.split('\n').findIndex(l => /count(er)?\+\+|\+\+count|presses\+\+|\+ 1;/.test(l))
        );
        console.log('  stop line', line);
        await page.evaluate(l => window.AS.app.editor.reveal(l), line);
        await page.waitForTimeout(400);
        await h.click(await h.mid(page.locator(`.gut [data-l="${line}"]`)));
        await h.button('Run');
        await page.waitForTimeout(500);
        const p = await page.evaluate(() => {
          const q = window.AS.app.project.parts.find(x => x.kind === 'button');
          return [q.x + 1, q.y + 1.5];
        });
        await h.move(await h.grid(...p), 700);
        await page.mouse.down();
        await page.waitForTimeout(900);
        await page.mouse.up();
        await page.waitForTimeout(500);
        for (let i = 0; i < 4; i++) {
          await h.button('Step', 350);
          await page.waitForTimeout(550);
        }
        await h.button('Continue', 400);
        await page.waitForTimeout(900);
      },
      { clip: look, width: 720, fps: 12, area: [800, 55, 400, 588], head: 'Find an error' }
    );
  },
  async signal(look) {
    const page = await open('/lesson/8', { width: 1200, height: 760, dark: look === 'dark' });
    await page.evaluate(() => {
      const A = window.AS.app;
      A.replace(window.AS.lessons[7].solution());
      A.toggleLessons(false);
      A.editor.setCode(
        '// The knob sets the brightness.\nvoid setup() {\n  Serial.begin(9600);\n  pinMode(9, OUTPUT);\n}\n\nvoid loop() {\n  int knob = analogRead(A0);\n  analogWrite(9, knob / 4);\n  Serial.println(knob);\n  delay(20);\n}\n'
      );
      A.syncCode();
      document.getElementById('code').style.setProperty('--dockh', '330px');
    });
    await page.getByRole('tab', { name: 'Plotter' }).click();
    await film(
      page,
      `signal-${look}`,
      async h => {
        await h.button('Run', 200);
        const at = await page.evaluate(() => {
          const q = window.AS.app.project.parts.find(x => x.kind === 'pot'),
            b = window.AS.clip.box(q);
          return [b.x + b.w / 2, b.y + b.h / 2];
        });
        await h.move(await h.grid(...at), 500);
        await page.evaluate(
          () =>
            new Promise(done => {
              const A = window.AS.app,
                id = A.project.parts.find(x => x.kind === 'pot').id,
                t0 = performance.now();
              const turn = t => {
                const s = (t - t0) / 1000;
                A.setProp(id, 'pos', 0.5 + 0.46 * Math.sin(s * 1.5) * Math.cos(s * 0.4));
                if (s < 8.4) requestAnimationFrame(turn);
                else done();
              };
              requestAnimationFrame(turn);
            })
        );
      },
      { clip: look }
    );
  },
  // Films for the home page, in the two themes.
  async clips() {
    fs.mkdirSync('public/clips', { recursive: true });
    // Two films at the same time. With more, the computer is too slow for a smooth film.
    for (const k of ['debug', 'explain', 'signal']) await Promise.all(['light', 'dark'].map(look => jobs[k](look)));
  },
  // The panel "Send to my Uno" with a pretend board. This computer must have arduino-cli.
  async uno() {
    const page = await open('/build/reaction', {
      width: 1440,
      height: 860,
      scale: 1.5,
      init: 'scripts/pretend-uno.js'
    });
    await page.evaluate(
      async code => {
        const A = window.AS.app,
          U = A.uno;
        A.learn.begin();
        A.replace({ ...A.learn.lesson.steps[0].sol(), code });
        window.UNO.text = Array.from({ length: 500 }, (_, i) => 'Step ' + i);
        await U.ready;
        await U.choose();
        U.okWires = U.wires;
        U.asked = true;
        U.open();
        await U.send();
      },
      `// The light changes at each step.
const int LIGHT = 8;
int number = 0;

void setup() {
  Serial.begin(9600);
  pinMode(LIGHT, OUTPUT);
}

void loop() {
  digitalWrite(LIGHT, number % 2 == 0);
  Serial.print("Step ");
  Serial.println(number);
  number++;
  delay(200);
}
`
    );
    await page.getByRole('button', { name: 'Compare with the simulator' }).click();
    await page.getByRole('button', { name: 'Run', exact: true }).click();
    await page.waitForTimeout(1300);
    await page.screenshot({ path: `${OUT}/real-uno.png` });
    await page.context().close();
  },
  cards: () => cards(open),
  drawings: () => drawings(open),
  async robot() {
    const page = await open('/lesson/26', { width: 1200, height: 760, scale: 2 });
    await page.evaluate(() => {
      const A = window.AS.app;
      A.replace(window.AS.lessons[25].solution());
      A.toggleLessons(false);
      document.querySelector('.arena').classList.add('big');
    });
    await film(
      page,
      'robot',
      async h => {
        await page.waitForTimeout(400);
        await h.button('Run');
        await h.move([420, 420], 500);
        await page.waitForTimeout(8500);
      },
      { width: 720, fps: 12, area: [205, 215, 590, 450], head: 'Program a robot' }
    );
  },
  async challenge() {
    const page = await open('/challenge/maze', { width: 1200, height: 760, scale: 2 });
    await page.evaluate(() => {
      const A = window.AS.app;
      A.replace(A.learn.game.c.solution());
      A.sim.speed = 2.5;
    });
    await film(
      page,
      'challenge',
      async h => {
        await page.waitForTimeout(400);
        await h.button('Run');
        await h.move([700, 60], 400);
        await page.waitForTimeout(11200);
      },
      { width: 720, fps: 10, area: [306, 230, 548, 419], head: 'Win a challenge' }
    );
  },
  // The moving picture at the top of the README, in the two themes. The circuit is a real run of the simulator.
  async hero() {
    const fps = 12,
      drive = 60, // pictures while the robot moves
      count = 84;
    const one = async look => {
      const page = await open('/project/new', { width: 1200, height: 480 });
      await page.evaluate(
        async ([fps, count, look]) => {
          const AS = window.AS,
            A = AS.app,
            p = AS.examples.find(x => x.id === 'weather').make(),
            led = AS.mk().led('LED1', '8', 17, 'red').done('');
          for (const q of led.parts) if (!p.parts.some(r => r.id === q.id)) p.parts.push(q);
          led.wires.forEach((v, i) => p.wires.push({ ...v, id: 'x' + i }));
          p.code = `#include <LiquidCrystal_I2C.h>
LiquidCrystal_I2C lcd(0x27, 16, 2);
void setup() {
  pinMode(8, OUTPUT);
  lcd.init();
  lcd.backlight();
  lcd.print("Hello, robot!");
  lcd.setCursor(0, 1);
  lcd.print("Follow my cable.");
}
void loop() {
  digitalWrite(8, millis() / 500 % 2 == 0);
  if (millis() > 6000) {
    lcd.setCursor(0, 1);
    lcd.print("You found me!   ");
  }
  delay(20);
}
`;
          A.replace(p);
          A.run();
          // The display has its text in the first picture. Some visitors stop the animation and see only this picture.
          await new Promise(r => setTimeout(r, 1000));
          const shots = [],
            t0 = performance.now();
          for (let i = 0; i < count; i++) {
            await new Promise(r => setTimeout(r, Math.max(0, t0 + (i * 1000) / fps - performance.now())));
            const src = A.ws.svg.cloneNode(true),
              world = src.querySelector('g[transform]');
            world.setAttribute('transform', 'translate(600 69) scale(.87)');
            for (const e of [...src.children]) if (e !== world && e.tagName !== 'defs') e.remove();
            shots.push(src.innerHTML);
          }
          const dark = look === 'dark',
            C = dark
              ? { bg: '#12171a', grid: '#1d2529', text: '#f1f4f3', soft: '#a9b5b9', cable: '#5b6a71', beam: '#4a4122' }
              : { bg: '#f2f0e8', grid: '#dfdccf', text: '#1c2326', soft: '#3d484d', cable: '#1b2023', beam: '#f4e3b0' },
            y = 69 + 275 * 0.87,
            x = 596,
            path = `M-90 405H248C390 405 420 345 480 ${y + 12}S540 ${y} ${x} ${y}`,
            grid = [];
          for (let i = 60; i < 1200; i += 60) grid.push(`M${i} 0V480`);
          for (let i = 60; i < 480; i += 60) grid.push(`M0 ${i}H1200`);
          document.body.innerHTML = `<style>
            html,body{margin:0;overflow:hidden;background:${C.bg}}
            #b{position:relative;width:1200px;height:480px;overflow:hidden;font-family:system-ui,-apple-system,sans-serif}
            #b>svg{position:absolute;inset:0;width:1200px;height:480px;overflow:visible;--wo:rgb(15 22 25/.38)}
            #b h1{position:absolute;margin:0;left:54px;top:52px;font:800 68px/1 var(--display);letter-spacing:-.03em;color:${C.text}}
            #b p{position:absolute;margin:0;left:57px;top:212px;width:430px;font-size:24px;line-height:1.36;color:${C.soft}}
          </style><div id="b"><svg viewBox="0 0 1200 480"><path d="${grid.join('')}" stroke="${C.grid}" fill="none"/>
            <path id="beam" d="M9 0L34-9.500A36 36 0 0 1 34 9.500z" fill="${C.beam}"/>
            <path id="way" d="${path}" fill="none" stroke="${C.cable}" stroke-width="13"/>
            <g transform="translate(${x} ${y})"><rect x="-56" y="-16" width="47" height="32" rx="5" fill="${C.cable}"/><rect x="-11" y="-11" width="16" height="22" rx="2" fill="#aeb6b9"/></g></svg>
            <svg id="circuit" viewBox="0 0 1200 480"></svg><svg viewBox="0 0 1200 480"><g id="car">${dark ? AS.world.car.replaceAll('class="wheel"', 'fill="#46535a"') : AS.world.car}</g></svg>
            <h1>Learn robotics.<br>No robot needed.</h1><p>A free Arduino lab in your browser. Build circuits, write real code and race a robot.</p></div>`;
          const $ = id => document.getElementById(id),
            way = $('way'),
            end = way.getTotalLength() - 200;
          window.frame = (i, part) => {
            const at = (0.32 + 0.68 * part) * end,
              a = way.getPointAtLength(Math.max(0, at - 4)),
              b = way.getPointAtLength(at + 4),
              turn = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI,
              place = `translate(${(a.x + b.x) / 2} ${(a.y + b.y) / 2}) rotate(${turn}) scale(6.6)`;
            $('car').setAttribute('transform', place);
            $('beam').setAttribute('transform', place);
            $('circuit').innerHTML = shots[i];
          };
          await document.fonts.ready;
        },
        [fps, count, look]
      );
      const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hero-'));
      for (let i = 0; i < count; i++) {
        const t = Math.min(1, i / drive);
        await page.evaluate(([i, t]) => window.frame(i, t), [i, t * (2 - t)]);
        await page.screenshot({ path: path.join(dir, String(i).padStart(3, '0') + '.png') });
      }
      const file = `${OUT}/hero-${look}.gif`;
      execFileSync('ffmpeg', [
        ...['-y', '-v', 'error', '-framerate', String(fps), '-i', path.join(dir, '%03d.png'), '-vf'],
        'split[a][b];[a]palettegen=max_colors=128[p];[b][p]paletteuse=dither=none:diff_mode=rectangle',
        file
      ]);
      fs.rmSync(dir, { recursive: true });
      await page.context().close();
      console.log(file, Math.round(fs.statSync(file).size / 1024) + ' kB');
    };
    // The two themes at the same time
    await Promise.all(['light', 'dark'].map(one));
  },
  // One small picture for each part. The README shows them as a gallery.
  async parts() {
    const page = await open('/project/new', { scale: 3 });
    fs.mkdirSync(OUT + '/parts', { recursive: true });
    const list = await page.evaluate(() =>
      window.AS.parts
        .all()
        .filter(d => d.kind !== 'note')
        .map(d => ({ kind: d.kind, name: d.name, category: d.category }))
    );
    for (const { kind } of list) {
      await page.evaluate(kind => {
        document.body.innerHTML = `<style>html,body{margin:0;background:none!important}
          #tile{box-sizing:border-box;width:120px;height:120px;padding:8px 6px 5px;display:flex;flex-direction:column;align-items:center;
            background:#f6f4ec;border:1px solid #d5d1c3;border-radius:12px;color:#1c2326;font:650 12.5px/1.12 system-ui,-apple-system,sans-serif;text-align:center}
          #tile .box{flex:1;min-height:0;width:100%;display:grid;place-items:center}
          #tile svg{width:100px;height:68px}
          #tile span{height:28px;display:grid;place-items:center}</style>
          <svg width="0" height="0" style="position:absolute"><defs>${window.AS.viewDefs()}</defs></svg>
          <div id="tile"><div class="box"></div><span></span></div>`;
        document.querySelector('.box').append(window.AS.thumb(kind));
        document.querySelector('#tile span').textContent = window.AS.parts.get(kind).name;
      }, kind);
      await page.locator('#tile').screenshot({ path: `${OUT}/parts/${kind}.png`, omitBackground: true });
    }
    await page.context().close();
    for (const d of list) console.log([d.category, d.kind, d.name].join(' | '));
  },
  // The picture that other sites show for a link to the website.
  async banner() {
    for (const [file, w, h] of [['public/og/home.png', 1200, 630]]) {
      const page = await open('/project/new', { width: w, height: h });
      await page.evaluate(() => {
        const AS = window.AS,
          p = AS.examples.find(x => x.id === 'weather').make(),
          led = AS.mk().led('LED1', '8', 17, 'red').done('');
        for (const q of led.parts) if (!p.parts.some(r => r.id === q.id)) p.parts.push(q);
        led.wires.forEach((v, i) => p.wires.push({ ...v, id: 'x' + i }));
        p.code =
          '#include <LiquidCrystal_I2C.h>\nLiquidCrystal_I2C lcd(0x27, 16, 2);\nvoid setup() {\n  pinMode(8, OUTPUT);\n  digitalWrite(8, HIGH);\n  lcd.init();\n  lcd.backlight();\n  lcd.print("Hello, robot!");\n  lcd.setCursor(0, 1);\n  lcd.print("Follow my cable.");\n}\nvoid loop() {}\n';
        AS.app.replace(p);
        AS.app.run();
      });
      await page.waitForTimeout(900);
      await page.evaluate(
        ([w, h]) => {
          const AS = window.AS,
            src = AS.app.ws.svg.cloneNode(true),
            k = 0.86, // pixels for each unit of the drawing
            bx = 562,
            by = 226,
            usb = [bx + (20 - 24) * k, by + (220 + 55) * k];
          src.removeAttribute('class');
          src.removeAttribute('style');
          const world = src.querySelector('g[transform]');
          world.setAttribute('transform', `translate(${bx} ${by}) scale(${k})`);
          for (const e of [...src.children]) if (e !== world && e.tagName !== 'defs') e.remove();
          const s = 7,
            path = `M-40 545H210C350 545 370 ${usb[1]} ${usb[0]} ${usb[1]}`,
            at = [165, 545, 0],
            place = `translate(${at[0]} ${at[1]}) rotate(${at[2]}) scale(${s})`,
            grid = [];
          for (let x = 80; x < w; x += 80) grid.push(`M${x} 0V${h}`);
          for (let y = 80; y < h; y += 80) grid.push(`M0 ${y}H${w}`);
          const car =
            '<rect x="-6" y="-8.6" width="9" height="3.6" rx="1" fill="#1b2023"/><rect x="-6" y="5" width="9" height="3.6" rx="1" fill="#1b2023"/><rect x="-8.5" y="-5" width="16.5" height="10" rx="3" fill="#f2b705" stroke="#8a6500" stroke-width=".4"/><rect x="-5" y="-3" width="7" height="6" rx=".6" fill="#0b7a83"/><path d="M-3.500-1.500h4M-3.500 0h2.500M-3.500 1.500h4" stroke="#fff" stroke-width=".4"/><rect x="5.600" y="-4" width="2.600" height="8" rx=".8" fill="#1f5fa8"/><circle cx="7" cy="-2.200" r="1.100" fill="#e8ecef"/><circle cx="7" cy="2.200" r="1.100" fill="#e8ecef"/>';
          document.body.innerHTML = `<style>
            html,body{margin:0;overflow:hidden;background:#f2f0e8}
            #b{position:relative;width:${w}px;height:${h}px;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;color:#1c2326}
            #b>svg{position:absolute;inset:0;width:${w}px;height:${h}px;overflow:visible}
            #b h1{position:absolute;margin:0;left:60px;top:46px;font-size:76px;line-height:1;letter-spacing:-.03em;font-weight:800;font-family:var(--display)}
            #b p{position:absolute;margin:0;left:63px;top:212px;width:480px;font-size:28px;line-height:1.36;color:#3d484d}
          </style><div id="b"><svg viewBox="0 0 ${w} ${h}"><path d="${grid.join('')}" stroke="#dfdccf" stroke-width="1.5" fill="none"/>
            <path transform="${place}" d="M9 0L34-9.500A36 36 0 0 1 34 9.500z" fill="#f4e3b0"/>
            <path d="${path}" fill="none" stroke="#1b2023" stroke-width="${s * 2}"/>
            <g transform="translate(${usb[0]} ${usb[1]})"><rect x="-74" y="-21" width="62" height="42" rx="7" fill="#1b2023"/><rect x="-14" y="-15" width="20" height="30" rx="2" fill="#aeb6b9"/></g></svg></div>`;
          const b = document.getElementById('b');
          src.setAttribute('viewBox', `0 0 ${w} ${h}`);
          b.append(src);
          b.insertAdjacentHTML(
            'beforeend',
            `<svg viewBox="0 0 ${w} ${h}"><g transform="${place}">${car}</g></svg><h1>Learn robotics.<br>No robot needed.</h1><p>A free Arduino lab in your browser.</p>`
          );
        },
        [w, h]
      );
      await page.waitForTimeout(200);
      await page.screenshot({ path: file });
      await page.context().close();
      console.log(file, Math.round(fs.statSync(file).size / 1024) + ' kB');
    }
  },
  classes: () => classPicture(browser, URL0, `${OUT}/class-mode.png`),
  async canvas() {
    const page = await open('/example/weather', { scale: 1.5 });
    await page.evaluate(() => {
      const AS = window.AS,
        A = AS.app,
        P = A.project,
        u = P.parts.find(p => p.kind === 'uno'),
        text = 'The DHT11 sensor measures temperature and humidity. The LCD shows both values.';
      P.parts.push({ id: 'NOTE1', kind: 'note', x: u.x + 36, y: u.y + 5, rot: 0, props: { text, color: 'yellow' } });
      A.layout.set('canvas');
      A.changed();
      A.ws.group.set({ parts: ['NOTE1', P.parts.find(p => p.kind === 'lcd').id], wires: [] });
    });
    await page.waitForTimeout(500);
    await still(page, 'canvas');
  },
  async diagram() {
    const page = await open('/example/reaction', { width: 1500, height: 860, scale: 1.5 });
    await page.evaluate(() => {
      const { app } = window.AS;
      app.layout.set('canvas');
      app.ws.diagram.toggle(true);
      app.ws.diagram.pin({ part: 'R1', pin: 'A' });
    });
    await page.waitForTimeout(500);
    await still(page, 'circuit-diagram');
  },
  /** The multimeter in a wire and the circuit diagram, during a run. */
  async instruments() {
    const page = await open('/project/new', { width: 1500, height: 860, scale: 1.5 }),
      project = AS.mk()
        .power()
        .led('LED1', '8', 5, 'red')
        .led('LED2', '9', 14, 'green')
        .done(
          'void setup() {\n  pinMode(8, OUTPUT);\n  pinMode(9, OUTPUT);\n  digitalWrite(8, HIGH);\n  digitalWrite(9, HIGH);\n}\n\nvoid loop() {}\n'
        );
    await page.evaluate(p => {
      const { app } = window.AS;
      app.load(p, { type: 'free', id: 'instruments' });
      app.layout.set('canvas');
      app.ws.diagram.toggle(true);
      app.ws.meter.set(true);
      app.ws.meter.setDial('ma');
      app.ws.meter.setWire(app.project.wires.find(w => [w.a.pin, w.b.pin].includes('8')).id);
      app.run();
    }, project);
    await page.waitForFunction(() => document.querySelector('.mv').textContent === '12.50');
    await still(page, 'instruments');
  },
  /** The block view: a lesson, a sensor, a code block and a phone. */
  async blocks() {
    const shots = [
      ['blocks-blink', '/lesson/1', {}, app => app.learn.begin()],
      ['blocks-sensor', '/example/alarm', { width: 1720 }, () => document.querySelector('.blk.g-sound .bicon').click()],
      ['blocks-code', '/example/scanner', { dark: true }, () => document.querySelector('.blk.g-code .bicon').click()],
      ['blocks-phone', '/example/alarm', { width: 390, height: 844, touch: true }, () => {}]
    ];
    for (const [name, path, size, act] of shots) {
      const page = await open(path + '?view=blocks', { width: 1500, height: 860, scale: 1.5, ...size });
      await page.evaluate(lesson => lesson || window.AS.app.layout.set('build'), path.startsWith('/lesson'));
      await page.evaluate(`(${act})(window.AS.app)`);
      await page.waitForTimeout(500);
      await still(page, name);
    }
  },
  /** Four diagrams on one sheet: an LED, a motor, a display and the largest lesson. */
  async diagrams() {
    const lesson = id => AS.lessons.find(l => l.id === id).solution(),
      build = AS.projects
        .find(p => p.id === 'b-plant')
        .steps.at(-1)
        .sol(),
      list = [lesson('L10'), lesson('L14'), build, lesson('L21')].map(p =>
        AS.diagramSvg(AS.diagram(p), { props: id => p.parts.find(q => q.id === id).props })
      ),
      page = await browser.newPage({ viewport: { width: 1300, height: 900 }, deviceScaleFactor: 1.5 });
    await page.setContent(
      `<body style="margin:0"><div id="sheet" style="display:grid;grid-template-columns:auto auto;gap:14px;padding:14px;width:max-content;background:#e4e0d3">${list.join('')}</div>`
    );
    await page.locator('#sheet').screenshot({ path: `${OUT}/circuit-diagrams.png` });
  },
  async real() {
    const page = await open('/example/weather', { scale: 1.5 });
    await page.evaluate(() => {
      window.AS.app.toggleLessons(false);
      window.AS.app.run();
    });
    await page.waitForTimeout(2500);
    await page.getByRole('button', { name: 'File', exact: true }).click();
    await page.getByRole('menuitem', { name: 'Build it for real' }).click();
    await page.waitForTimeout(500);
    await still(page, 'build-for-real', { x: 318, y: 425, width: 560, height: 428 });
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'real-')),
      file = `${OUT}/build-for-real.png`;
    await title('Build it for real', path.join(dir, 'title.png'));
    fs.copyFileSync(file, path.join(dir, 'list.png'));
    const scale = '[0]scale=840:-1[a];[1]scale=840:-1[b];[a][b]vstack';
    execFileSync('ffmpeg', [
      ...['-y', '-v', 'error', '-i', path.join(dir, 'title.png'), '-i', path.join(dir, 'list.png')],
      ...['-filter_complex', scale, file]
    ]);
    fs.rmSync(dir, { recursive: true });
  }
};
fs.mkdirSync(OUT, { recursive: true });
for (const k of only ? only.split(',') : Object.keys(jobs).filter(k => k !== 'signal')) await jobs[k]();
await browser.close();
