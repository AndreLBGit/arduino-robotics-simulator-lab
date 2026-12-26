// Checks each sketch of the lessons and examples with a real C++ compiler (clang), so that it also compiles in the Arduino IDE.
import os from 'node:os';
import AS from '../lib/engine/index.js';
import { check, compiler } from '../lib/server/cppCheck.ts';

const jobs = [];
const add = (name, p) => jobs.push({ name, code: p.code });
for (const l of AS.lessons) {
  add(l.id + ' start', l.start());
  if (l.solution) add(l.id + ' solution', l.solution());
  for (const s of l.steps) if (s.sol) add(l.id + ' ' + s.id, s.sol());
  if (l.challenge && l.challenge.sol) add(l.id + ' challenge', l.challenge.sol());
}
for (const e of AS.examples) add('example ' + e.id, e.make());
for (const c of AS.challenges) {
  add(c.id + ' start', c.start());
  add(c.id + ' answer', c.solution());
}

if (!(await compiler())) {
  console.log('No C++ compiler here. The check did not run.');
  process.exit(0);
}
const next = jobs.values();
let bad = 0;
async function worker() {
  for (const j of next) {
    const r = await check(j.code);
    if (r.status !== 'ok' || r.diagnostics.length) {
      bad++;
      console.log(j.name, r.status, r.diagnostics.slice(0, 4));
    }
  }
}
await Promise.all(Array.from({ length: os.cpus().length }, worker));
console.log(`${jobs.length} sketches, ${bad} with messages`);
process.exit(bad ? 1 : 0);
