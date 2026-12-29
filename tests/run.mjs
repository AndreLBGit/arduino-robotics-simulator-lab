// Runs all unit tests: npm test, or node tests/run.mjs [name]
// Each test file runs in its own process. The number of processes at the same time is the number of processor cores.
import fs from 'node:fs';
import os from 'node:os';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('.', import.meta.url)),
  self = fileURLToPath(import.meta.url),
  only = process.argv[2];
if (!only || only !== '--one') {
  const files = fs
    .readdirSync(dir)
    .filter(f => f.endsWith('.test.js') && (!only || f.includes(only)))
    .sort();
  // These files take the most time, so some processes share each of them.
  const { LESSON, PROJECT, ITEM } = process.env,
    shares = {
      'lessons.test.js': LESSON ? 1 : 8,
      'projects.test.js': PROJECT ? 1 : 3,
      'blocks-edit.test.js': 6,
      'blocks-places.test.js': 4,
      'blocks-safe.test.js': 6,
      'recheck.test.js': ITEM ? 1 : 8,
      'other-work.test.js': ITEM ? 1 : 3,
      'wrong-work.test.js': ITEM ? 1 : 10
    };
  const jobs = files.flatMap(f => {
    const n = shares[f] || 1;
    return n === 1 ? [[f, '']] : Array.from({ length: n }, (_, i) => [f, `${i}/${n}`]);
  });
  let bad = 0,
    left = jobs.length;
  jobs.sort((a, b) => (shares[b[0]] || 1) - (shares[a[0]] || 1));
  const next = () => {
    if (!jobs.length) return;
    const [f, part] = jobs.shift(),
      c = spawn(process.execPath, [self, '--one', f], { env: { ...process.env, PART: part } });
    let out = '';
    c.stdout.on('data', d => {
      out += d;
    });
    c.stderr.on('data', d => {
      out += d;
    });
    c.on('close', code => {
      process.stdout.write(out);
      if (code) bad++;
      if (!--left) {
        console.log(bad ? `\n${bad} test process(es) failed` : '\nAll tests passed');
        process.exit(bad ? 1 : 0);
      }
      next();
    });
  };
  for (let i = os.availableParallelism(); i > 0; i--) next();
} else await one(process.argv[3]);

async function one(f) {
  const near = (a, b, tol, m) => {
    if (!(Math.abs(a - b) <= tol)) throw new Error(`${m || 'value'}: got ${a}, expected ${b} ± ${tol}`);
  };
  const eq = (a, b, m) => {
    const x = JSON.stringify(a),
      y = JSON.stringify(b);
    if (x !== y) throw new Error(`${m || 'value'}: got ${x}, expected ${y}`);
  };
  const ok = (v, m) => {
    if (!v) throw new Error(m || 'not true');
  };
  const t0 = Date.now(),
    jobs = [];
  let p = 0,
    x = 0;
  const { default: AS } = await import('../lib/engine/index.js');
  const test = (name, fn) => jobs.push([name, fn]);
  const go = async ([name, fn]) => {
    try {
      await fn();
      p++;
    } catch (e) {
      x++;
      console.log(`  FAIL ${f} > ${name}\n       ${e.stack.split('\n').slice(0, 3).join('\n       ')}`);
    }
  };
  // Runs a sketch and returns the simulation.
  const run = (code, ms = 200, project) => {
    const s = new AS.Sim(project || AS.mk().done(code));
    if (project && code) project.code = code;
    if (!s.start())
      throw new Error(
        'did not start: ' +
          s
            .problems()
            .map(q => q.message)
            .join(' | ')
      );
    s.runFor(ms);
    return s;
  };
  const live = (project, ms = 50) => run('', ms, project);
  // Compiles statements, runs them in setup() and returns the printed lines.
  const print = (body, top = '') => {
    const s = run(`${top}\nvoid setup() { Serial.begin(115200);\n${body}\n}\nvoid loop() {}`, 0);
    for (let i = 0; i < 100 && s.state === 'running' && s.sched.phase < 2; i++) s.runFor(5);
    const err = s.problems().find(q => q.severity === 'error');
    if (err) throw new Error(err.message);
    return s.serial.split('\r\n').slice(0, -1);
  };
  const { default: suite } = await import('./' + f);
  await suite({ AS, test, near, eq, ok, run, live, print });
  for (const j of jobs) await go(j);
  console.log(`${x ? 'FAIL' : 'ok  '} ${f}  ${p} passed${x ? ', ' + x + ' failed' : ''}  (${Date.now() - t0} ms)`);
  process.exit(x ? 1 : 0);
}
