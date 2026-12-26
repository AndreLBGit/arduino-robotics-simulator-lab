// The addresses of the workbench. Each lesson, example and project has its own address.
export type Cur = { type: 'lesson' | 'example' | 'free'; id: string };

export const pathOf = (c: Cur) =>
  c.type === 'lesson' ? `/lesson/${+c.id.slice(1)}` : c.type === 'example' ? `/example/${c.id}` : `/project/${c.id}`;

export function curOf(path: string): Cur | null {
  const m = /^\/(lesson|example|project)\/([\w-]+)\/?$/.exec(path);
  if (!m) return null;
  if (m[1] === 'lesson') return /^\d{1,2}$/.test(m[2]) ? { type: 'lesson', id: 'L' + m[2].padStart(2, '0') } : null;
  return { type: m[1] === 'example' ? 'example' : 'free', id: m[2] };
}
export const PROJECT_ID = /^(new|free(-\w{1,40})?)$/;
