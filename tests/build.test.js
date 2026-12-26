// The build for a real Uno. A small script takes the place of arduino-cli, so the test needs no toolchain.
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import os from 'node:os';
import path from 'node:path';

export default async ({ test, ok, eq }) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lab-build-')),
    cli = path.join(dir, 'arduino-cli'),
    reply = path.join(dir, 'reply.json'),
    HEX = ':00000001FF\n';
  process.on('exit', () => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(
    cli,
    `#!${process.execPath}
const fs = require('node:fs'), a = process.argv.slice(2);
if (a[0] === 'core') { console.log('{"platforms":[{"id":"arduino:avr"}]}'); process.exit(0); }
const out = a[a.indexOf('--output-dir') + 1], sketch = fs.readFileSync(a.at(-1) + '/sketch.ino', 'utf8');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(out + '/sketch.ino.hex', ${JSON.stringify(HEX)});
if (!sketch.includes('void loop')) process.exit(3);
console.log(fs.readFileSync(${JSON.stringify(reply)}, 'utf8'));
`,
    { mode: 0o755 }
  );
  process.env.ARDUINO_CLI = cli;
  process.env.TMPDIR = dir; // The temporary folders of the builds go here.
  // Next.js finds the file with no extension. Node needs the extension.
  registerHooks({ resolve: (s, c, next) => next(s === './cppCheck' ? './cppCheck.ts' : s, c) });
  const B = await import('../lib/server/build.ts'),
    CODE = 'void setup() {}\nvoid loop() {}\n',
    say = r => fs.writeFileSync(reply, JSON.stringify(r));

  test('Real build: the size and the errors come from the report', () => {
    const size = [{ name: 'text', size: 924, max_size: 32256 }];
    eq(
      JSON.stringify(B.readReport(JSON.stringify({ builder_result: { executable_sections_size: size } }))),
      '{"size":924,"max":32256}'
    );
    const [d] = B.readReport(
      JSON.stringify({
        builder_result: {
          diagnostics: [
            { severity: 'WARNING', message: 'small', line: 1 },
            { severity: 'ERROR', message: "expected ';'\nmore text", line: 4, column: 3 }
          ]
        }
      })
    );
    eq(JSON.stringify([d.line, d.col, d.message]), '[4,3,"expected \';\'"]');
    ok(B.readReport('not json')[0].message, 'a text that is not JSON gives a message');
  });
  test('Real build: a library that is not installed has its name', () => {
    const r = B.readReport('{"compiler_err":"sketch.ino:1:10: fatal error: Servo.h: No such file or directory"}');
    eq(r.header, 'Servo.h');
    ok(Array.isArray(B.readReport('{"compiler_err":"x.h: No such file or directory"}')), 'a header with no library');
  });
  test('Real build: a good sketch gives the program', async () => {
    say({ builder_result: { executable_sections_size: [{ name: 'text', size: 444, max_size: 32256 }] } });
    const r = await B.build(CODE);
    eq(JSON.stringify(r), JSON.stringify({ status: 'ok', hex: HEX, size: 444, max: 32256 }));
  });
  test('Real build: a missing library gives the command to install it', async () => {
    say({ compiler_err: 'fatal error: LiquidCrystal_I2C.h: No such file or directory' });
    const r = await B.build('#include <LiquidCrystal_I2C.h>\n' + CODE);
    eq(r.status, 'library');
    eq(r.command, 'arduino-cli lib install "LiquidCrystal I2C"');
  });
  test('Real build: a sketch cannot read a file of the computer', async () => {
    const r = await B.build('#include "/etc/passwd"\n' + CODE);
    eq(r.status, 'errors');
  });
  test('Real build: the temporary folder goes away', () => {
    eq(fs.readdirSync(dir).filter(f => f.startsWith('arduino-lab-')).length, 0);
  });
};
