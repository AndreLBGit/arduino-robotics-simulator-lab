// All sketches of the app, without doubles, for the tests of the blocks.
export function sketches(AS) {
  const all = [],
    seen = new Set();
  const add = (group, name, project) => {
    if (typeof project?.code !== 'string' || seen.has(group + project.code)) return;
    seen.add(group + project.code);
    all.push({ group, name, code: project.code });
  };
  for (const [group, items] of [
    ['lessons', AS.lessons],
    ['projects', AS.projects],
    ['challenges', AS.challenges]
  ])
    for (const x of items) {
      add(group, x.id + ' start', x.start?.());
      add(group, x.id + ' solution', x.solution?.());
      for (const s of x.steps ?? []) add(group, `${x.id} ${s.id}`, s.sol?.());
      add(group, x.id + ' challenge', x.challenge?.sol?.());
    }
  for (const x of AS.examples) add('examples', x.id, x.make());
  return all;
}

export const walk = (blocks, visit) => {
  for (const block of blocks) {
    visit(block);
    for (const slot of block.slots) if (slot.block) walk([slot.block], visit);
    for (const body of block.bodies) walk(body.blocks, visit);
  }
};

/** Finds a letter that has no block or two blocks. Gives '' when all letters are correct. */
export function lost(code, tops) {
  const isEmpty = text => !/[^ \t\r\n\u00a0]/.test(text);
  let bad = '';
  const list = (blocks, from, to, where) => {
    let at = from;
    for (const b of blocks) {
      if (b.from < at || b.to > to || b.to <= b.from) bad ||= `${where}: ${b.key} is outside its place`;
      if (!isEmpty(code.slice(at, b.from))) bad ||= `${where}: "${code.slice(at, b.from).trim()}" has no block`;
      inside(b);
      at = b.to;
    }
    if (!isEmpty(code.slice(at, to))) bad ||= `${where}: "${code.slice(at, to).trim()}" has no block`;
  };
  const inside = b => {
    const parts = [...b.slots, ...b.bodies, ...(b.note ? [b.note] : [])].sort((x, y) => x.from - y.from || x.to - y.to);
    let at = b.from;
    for (const p of parts) {
      if (p.from < at || p.to < p.from || p.to > b.to) bad ||= `${b.key}: ${p.key} is outside its block`;
      at = p.to;
      if (p.blocks) list(p.blocks, p.from, p.to, p.key);
      if (p.block) {
        if (p.block.from !== p.from || p.block.to !== p.to) bad ||= `${p.key}: the value is not equal to its slot`;
        inside(p.block);
      }
    }
  };
  list(tops, 0, code.length, 'top');
  return bad;
}
