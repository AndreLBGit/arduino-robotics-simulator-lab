// The own projects that the workbench saved in this browser.
const read = key => {
  try {
    return JSON.parse(localStorage.getItem('as.' + key));
  } catch {
    return null;
  }
};

/** The newest project is the first. @returns {{ id: string, title: string }[]} */
export const savedProjects = () => {
  const list = read('mine');
  return (Array.isArray(list) ? list : [])
    .filter(p => p && /^free(-\w+)?$/.test(p.id) && read('p.' + p.id))
    .sort((a, b) => b.t - a.t)
    .map(({ id, name }) => ({ id, title: String(name || 'My project') }));
};
export const savedProject = id => read('p.' + id);
