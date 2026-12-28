// Checks a sketch with a real C++ compiler. It only checks the text and never runs the sketch.
import { spawn } from 'node:child_process';
import path from 'node:path';

export type Diagnostic = { line: number; col: number; severity: 'error' | 'warning'; message: string };
export type CheckResult = { status: 'ok' | 'errors' | 'unavailable'; compiler?: string; diagnostics: Diagnostic[] };
export const MAX_CODE = 200_000;
const HEADERS = path.join(process.cwd(), 'lib/server/arduino'),
  TRY = process.env.CXX_PATH ? [process.env.CXX_PATH] : ['clang++', 'g++'],
  LIBS = new Set([
    'Arduino.h',
    'Servo.h',
    'Wire.h',
    'SPI.h',
    'LiquidCrystal_I2C.h',
    'Adafruit_NeoPixel.h',
    'Adafruit_GFX.h',
    'Adafruit_SSD1306.h',
    'DHT.h',
    'EEPROM.h',
    'Keypad.h',
    'Stepper.h',
    'RTClib.h',
    'IRremote.hpp',
    'IRremote.h'
  ]);

/** Makes a C++ file from a sketch. The Arduino IDE also adds the include and a prototype for each function. */
export function toCpp(code: string): string {
  const lines = code.split('\n'),
    heads: [number, string][] = [];
  let depth = 0;
  lines.forEach((l, i) => {
    const t = l.replace(/\/\/.*/, ''),
      m = depth === 0 ? /^([A-Za-z_][\w ]*[ *&]+)(\w+)\s*\(([^)]*)\)\s*\{/.exec(t) : null;
    if (m && !/^(class|struct|enum)\b/.test(m[1])) heads.push([i, `${m[1]}${m[2]}(${m[3]});`]);
    for (const c of t)
      if (c === '{') depth++;
      else if (c === '}') depth--;
  });
  const at = heads.length ? heads[0][0] : 0;
  return [
    '#include <Arduino.h>',
    '#line 1',
    ...lines.slice(0, at),
    ...heads.map(h => h[1]),
    `#line ${at + 1}`,
    ...lines.slice(at)
  ].join('\n');
}

/** A sketch must not read other files of this computer. Returns the first line with a bad include. */
export function badInclude(code: string): Diagnostic | null {
  const flat = code
    .replace(/\?\?=/g, '#')
    .replace(/\\[ \t]*\r?\n/g, ' \u0001')
    .replace(/\/\*[\s\S]*?\*\//g, c => ' ' + c.replace(/[^\n]/g, ''));
  let line = 1;
  for (const l of flat.split('\n')) {
    const m = /^[^\S\n]*\u0001*[^\S\n]*(?:#|%:)[\s\u0001]*(include\w*|import|embed)[\s\u0001]*(.*)$/.exec(l);
    if (m) {
      const f = /^[<"]([\w.]+)[>"]/.exec(m[2]);
      if (m[1] !== 'include' || !f || !LIBS.has(f[1]))
        return {
          line,
          col: 1,
          severity: 'error',
          message: `The simulator does not have the library ${f ? f[1] : m[2].slice(0, 40)}.`
        };
    }
    line += 1 + (l.match(/\u0001/g)?.length ?? 0);
  }
  return null;
}

let live = 0;
const queue: (() => void)[] = [];
async function slot<T>(fn: () => Promise<T>): Promise<T> {
  // four compilers at the same time, not more
  if (live >= 4) await new Promise<void>(r => queue.push(r));
  live++;
  try {
    return await fn();
  } finally {
    live--;
    queue.shift()?.();
  }
}

function run(cxx: string, args: string[], input: string): Promise<{ code: number | null; err: string; out: string }> {
  return new Promise((done, bad) => {
    const p = spawn(/* turbopackIgnore: true */ cxx, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      timeout: 8000,
      env: { PATH: process.env.PATH ?? '', LC_ALL: 'C' } as unknown as NodeJS.ProcessEnv
    });
    let err = '',
      out = '';
    p.on('error', bad);
    p.stdin.on('error', () => {});
    p.stdout.on('data', d => {
      out += d;
    });
    p.stderr.on('data', d => {
      if (err.length < 60_000) err += d;
    });
    p.on('close', code => done({ code, err, out }));
    p.stdin.end(input);
  });
}

type Compiler = { cxx: string; name: string; flags: string[] };
let found: Promise<Compiler | null> | undefined;
async function find(): Promise<Compiler | null> {
  for (const cxx of TRY) {
    const r = await run(cxx, ['--version'], '').catch(() => null);
    if (!r || r.code !== 0) continue;
    // On macOS, g++ is a second name for clang.
    const flags = /clang/i.test(r.out)
      ? ['-ferror-limit=20', '-fno-caret-diagnostics']
      : ['-fmax-errors=20', '-fno-diagnostics-show-caret'];
    return { cxx, name: r.out.split('\n')[0].trim(), flags };
  }
  return null;
}
/** The name of the compiler, or null if this computer has none. */
export const compiler = async () => (await (found ??= find()))?.name ?? null;

export function parse(err: string): Diagnostic[] {
  const out: Diagnostic[] = [];
  for (const m of err.matchAll(/^<stdin>:(\d+):(\d+): (?:fatal )?(error|warning): (.+)$/gm))
    out.push({
      line: +m[1],
      col: +m[2],
      severity: m[3] as 'error' | 'warning',
      message: m[4].replace(/ \[-W[^\]]+\]$/, '')
    });
  return out.slice(0, 20);
}

export async function check(code: string): Promise<CheckResult> {
  const bad = badInclude(code);
  if (bad) return { status: 'errors', diagnostics: [bad] };
  const c = await (found ??= find());
  if (!c) return { status: 'unavailable', diagnostics: [] };
  const r = await slot(() =>
    run(
      c.cxx,
      ['-x', 'c++', '-std=gnu++11', '-fsyntax-only', '-Wall', '-Wno-unused', ...c.flags, '-I', HEADERS, '-'],
      toCpp(code)
    )
  );
  if (r.code === null) return { status: 'unavailable', compiler: c.name, diagnostics: [] };
  const diagnostics = parse(r.err);
  if (r.code !== 0 && !diagnostics.some(d => d.severity === 'error'))
    diagnostics.push({ line: 1, col: 1, severity: 'error', message: 'The compiler stopped with an error.' });
  return { status: r.code === 0 ? 'ok' : 'errors', compiler: c.name, diagnostics };
}
