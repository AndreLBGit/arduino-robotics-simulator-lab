// A project file. It keeps the circuit, the code and the place of the learner: the lesson, its finished steps and the stop lines.
import AS from '../../as.js';

AS.file = (function () {
  const MAX = 5e6;
  const lists = { lesson: 'lessons', challenge: 'challenges', example: 'examples', build: 'projects' };
  const known = (type, id) => (lists[type] ? AS[lists[type]].find(q => q.id === id) : null);

  return {
    MAX,
    /** @param o { project, cur: { type, id }, progress: the saved progress of this lesson or challenge, stops: line numbers } */
    write(o) {
      const p = o.progress || {},
        place = { type: o.cur.type, id: o.cur.id };
      if (Array.isArray(p.done) && p.done.length) place.done = [...p.done];
      if (p.help) place.help = true;
      if (typeof p.best === 'number') Object.assign(place, { best: p.best, stars: p.stars });
      if (o.stops && o.stops.length) place.stops = [...o.stops].sort((a, b) => a - b);
      return JSON.stringify({ app: 'arduino-uno-simulator', ...o.project, format: 2, place }, null, 1);
    },
    // Returns { project, place }, or null if this is not a project file. An old file has no place.
    read(text) {
      let o;
      try {
        if (typeof text !== 'string' || text.length > MAX) return null;
        o = JSON.parse(text);
      } catch {
        return null;
      }
      const project = AS.cleanProject(o);
      if (!project) return null;
      const f = o.place && typeof o.place === 'object' ? o.place : {},
        item = known(f.type, f.id),
        place = item ? { type: f.type, id: f.id } : { type: 'free', id: /^free(-\w{1,40})?$/.test(f.id) ? f.id : null };
      const lines = project.code.split('\n').length;
      place.stops = (Array.isArray(f.stops) ? f.stops : []).filter(n => Number.isInteger(n) && n > 0 && n <= lines);
      if (place.type === 'lesson' || place.type === 'build') {
        // The steps count in order. A step after a gap does not count.
        const ids = item.steps.map(s => s.id).concat(item.challenge ? 'challenge' : []),
          has = new Set(Array.isArray(f.done) ? f.done : []),
          gap = ids.findIndex(id => !has.has(id));
        place.done = gap < 0 ? ids : ids.slice(0, gap);
        place.help = f.help === true;
      }
      if (place.type === 'challenge' && Number.isFinite(f.best) && f.best >= 0 && [1, 2, 3].includes(f.stars))
        Object.assign(place, { best: f.best, stars: f.stars });
      return { project, place };
    },
    // A safe name for the file, for example "Lesson 5 - Read a push button.json".
    name(cur, title) {
      const i = cur.type === 'lesson' ? AS.lessons.findIndex(l => l.id === cur.id) : -1,
        t = i < 0 ? title || 'My project' : `Lesson ${i + 1} - ${AS.lessons[i].title}`;
      return (
        (t
          .replace(/[^\p{L}\p{N} ._-]+/gu, ' ')
          .replace(/\s+/g, ' ')
          .trim()
          .slice(0, 80) || 'My project') + '.json'
      );
    }
  };
})();
