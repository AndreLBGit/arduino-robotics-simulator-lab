// Builds a sketch for a real Uno with the official Arduino compiler (arduino-cli). This computer must have it.
import { spawn } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { badInclude, type Diagnostic } from './cppCheck';

const CLI = process.env.ARDUINO_CLI || 'arduino-cli',
  BOARD = 'arduino:avr:uno';
// The name of the library in the Arduino library manager, for each header that needs an installation.
const LIBS: Record<string, string> = {
  'Servo.h': 'Servo',
  'LiquidCrystal_I2C.h': 'LiquidCrystal I2C',
  'Keypad.h': 'Keypad',
  'Stepper.h': 'Stepper',
  'RTClib.h': 'RTClib',
  'IRremote.hpp': 'IRremote',
  'IRremote.h': 'IRremote',
  'DHT.h': 'DHT sensor library',
  'Adafruit_NeoPixel.h': 'Adafruit NeoPixel',
  'Adafruit_GFX.h': 'Adafruit GFX Library',
  'Adafruit_SSD1306.h': 'Adafruit SSD1306'
};
export type BuildResult =
  | { status: 'ok'; hex: string; size: number; max: number }
  | { status: 'errors'; diagnostics: Diagnostic[] }
  | { status: 'library'; library: string; command: string }
  | { status: 'unavailable' };

type Out = { code: number | null; out: string; missing?: boolean };
function cli(args: string[], timeout: number): Promise<Out> {
  return new Promise(done => {
    const p = spawn(/* turbopackIgnore: true */ CLI, args, { stdio: ['ignore', 'pipe', 'pipe'], timeout });
    let out = '';
    p.on('error', () => done({ code: null, out: '', missing: true }));
    p.stdout.on('data', d => {
      if (out.length < 4e6) out += d;
    });
    p.stderr.resume();
    p.on('close', code => done({ code, out }));
  });
}

let ready: Promise<boolean> | undefined;
/** True if this computer has arduino-cli and the files for the Uno. */
export function canBuild(): Promise<boolean> {
  ready ??= cli(['core', 'list', '--json'], 10_000).then(r => r.code === 0 && r.out.includes('"arduino:avr"'));
  return ready.then(ok => {
    if (!ok) ready = undefined; // The person can install it while the app runs.
    return ok;
  });
}

type Report = {
  compiler_err?: string;
  builder_result?: {
    executable_sections_size?: { name: string; size: number; max_size: number }[];
    diagnostics?: { severity: string; message: string; file?: string; line?: number; column?: number }[];
  };
};
/** Reads the JSON report of arduino-cli. */
export function readReport(text: string): Diagnostic[] | { size: number; max: number } | { header: string } {
  let r: Report;
  try {
    r = JSON.parse(text) as Report;
  } catch {
    return [{ line: 1, col: 1, severity: 'error', message: 'The compiler stopped with an error.' }];
  }
  const header = /([\w.]+\.h(?:pp)?): No such file or directory/.exec(r.compiler_err ?? '')?.[1];
  if (header && LIBS[header]) return { header };
  const list = (r.builder_result?.diagnostics ?? [])
    .filter(d => /error/i.test(d.severity))
    .map(d => ({
      line: d.line ?? 1,
      col: d.column ?? 1,
      severity: 'error' as const,
      message: d.message.split('\n')[0]
    }));
  const flash = r.builder_result?.executable_sections_size?.find(s => s.name === 'text');
  if (!list.length && flash) return { size: flash.size, max: flash.max_size };
  return list.length
    ? list.slice(0, 20)
    : [
        {
          line: 1,
          col: 1,
          severity: 'error',
          message: (r.compiler_err ?? '').split('\n')[0].slice(0, 200) || 'The compiler stopped with an error.'
        }
      ];
}

let line: Promise<unknown> = Promise.resolve(); // One build at a time.
export function build(code: string): Promise<BuildResult> {
  const job = line.then(() => make(code));
  line = job.catch(() => {});
  return job;
}
async function make(code: string): Promise<BuildResult> {
  const bad = badInclude(code);
  if (bad) return { status: 'errors', diagnostics: [bad] };
  if (!(await canBuild())) return { status: 'unavailable' };
  const dir = await mkdtemp(path.join(os.tmpdir(), 'arduino-lab-')),
    sketch = path.join(dir, 'sketch'),
    out = path.join(dir, 'out');
  try {
    await mkdir(sketch);
    await writeFile(path.join(sketch, 'sketch.ino'), code);
    const r = await cli(['compile', '--json', '--fqbn', BOARD, '--output-dir', out, sketch], 120_000);
    if (r.missing) return { status: 'unavailable' };
    const report = readReport(r.out);
    if (Array.isArray(report)) return { status: 'errors', diagnostics: report };
    if ('header' in report)
      return {
        status: 'library',
        library: LIBS[report.header],
        command: `arduino-cli lib install "${LIBS[report.header]}"`
      };
    return { status: 'ok', hex: await readFile(path.join(out, 'sketch.ino.hex'), 'utf8'), ...report };
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
}
