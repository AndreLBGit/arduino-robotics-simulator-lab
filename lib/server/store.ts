// Saves the projects and the lesson progress as JSON files in the data folder.
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import AS from '../engine/index.js';

export type Item = { t: number; v: unknown };
export const MAX_BYTES = 2_000_000;
const KEY = /^(progress|mine|(p|real)\.[A-Za-z0-9_-]{1,80})$/;
const dir = () => path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || 'data');
const file = (key: string) => path.join(dir(), key + '.json');

export const goodKey = (key: string) => KEY.test(key);

/** Returns a clean value, or undefined if the value is not good for this key. */
export function cleanValue(key: string, v: unknown): unknown {
  if (key.startsWith('p.')) {
    try {
      return AS.cleanProject(v) ?? undefined;
    } catch {
      return undefined;
    }
  }
  if (key === 'progress') return v && typeof v === 'object' && !Array.isArray(v) ? v : undefined;
  return Array.isArray(v) ? v : undefined;
}

export async function list(): Promise<Record<string, Item>> {
  let names: string[] = [];
  try {
    names = await fs.readdir(dir());
  } catch {
    return {};
  }
  const out: Record<string, Item> = {};
  await Promise.all(
    names
      .filter(n => n.endsWith('.json') && goodKey(n.slice(0, -5)))
      .map(async n => {
        const key = n.slice(0, -5);
        try {
          const o = JSON.parse(await fs.readFile(path.join(dir(), n), 'utf8')),
            v = cleanValue(key, o.v);
          if (Number.isFinite(o.t) && v !== undefined) out[key] = { t: o.t, v };
        } catch (e) {
          console.warn(`The file ${n} is damaged. The server ignores it.`, (e as Error).message);
        }
      })
  );
  return out;
}

/** Writes to a temporary file first, so that a crash cannot damage the old file. */
export async function save(key: string, item: Item): Promise<void> {
  await fs.mkdir(dir(), { recursive: true });
  const tmp = path.join(dir(), `.${randomUUID()}.tmp`);
  try {
    await fs.writeFile(tmp, JSON.stringify(item));
    await fs.rename(tmp, file(key));
  } catch (e) {
    await fs.rm(tmp, { force: true });
    throw e;
  }
}

export const remove = (key: string) => fs.rm(file(key), { force: true });
