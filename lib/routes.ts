// The addresses of the workbench. Each lesson, example and project has its own address.
export type Cur = { type: 'lesson' | 'example' | 'challenge' | 'build' | 'free'; id: string; task?: string };
export const CLASS_TASK = '/class/task';

export const pathOf = (c: Cur) =>
  c.type === 'lesson'
    ? `/lesson/${+c.id.slice(1)}`
    : c.type === 'example'
      ? `/example/${c.id}`
      : c.type === 'challenge'
        ? `/challenge/${c.id.slice(2)}`
        : c.type === 'build'
          ? `/build/${c.id.slice(2)}`
          : `/project/${c.id}`;

export function curOf(path: string): Cur | null {
  const m = /^\/(lesson|example|challenge|build|project)\/([\w-]+)\/?$/.exec(path);
  if (!m) return null;
  if (m[1] === 'lesson') return /^\d{1,2}$/.test(m[2]) ? { type: 'lesson', id: 'L' + m[2].padStart(2, '0') } : null;
  if (m[1] === 'build') return { type: 'build', id: 'b-' + m[2] };
  if (m[1] === 'challenge') return { type: 'challenge', id: 'c-' + m[2] };
  return { type: m[1] === 'example' ? 'example' : 'free', id: m[2] };
}
export const PROJECT_ID = /^(new|free(-\w{1,40})?)$/;
