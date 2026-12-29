// The own projects of this browser. The workbench reads and saves the same places.
const read = key => {
  try {
    return JSON.parse(localStorage.getItem('as.' + key));
  } catch {
    return null;
  }
};

const write = (key, value) => localStorage.setItem('as.' + key, JSON.stringify(value));
const list = () => {
  const mine = read('mine');
  return Array.isArray(mine) ? mine.filter(p => p && /^free(-\w+)?$/.test(p.id)) : [];
};

/** The newest project is the first. @returns {{ id: string, title: string }[]} */
export const savedProjects = () =>
  list()
    .filter(p => read('p.' + p.id))
    .sort((a, b) => b.t - a.t)
    .map(({ id, name }) => ({ id, title: String(name || 'My project') }));
export const savedProject = id => read('p.' + id);
/** Throws an error if the browser has no space. */
export function saveProject(id, project) {
  write('p.' + id, project);
  write('mine', [...list().filter(p => p.id !== id), { id, name: project.name, t: Date.now() }]);
}
