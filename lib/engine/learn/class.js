// Class mode: the task of a teacher in a link, and the work of a student in a file. All input is untrusted.
import AS from '../../as.js';

(function () {
  const VERSION = 1,
    LIMITS = { title: 80, text: 2000, group: 60, student: 40 },
    HIDDEN =
      /[\p{Cc}\p{Cs}\u00ad\u115f\u1160\u180e\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\u2800\u3164\ufeff\uffa0]+/gu;

  const isObject = o => !!o && typeof o === 'object' && !Array.isArray(o);
  const cut = (text, max) => [...text.slice(0, max * 2)].slice(0, max).join('').trim();
  const line = (v, max) => {
    const t = typeof v === 'string' ? cut(v.replace(HIDDEN, ' ').replace(/\s+/g, ' ').trim(), max) : '';
    return /[\p{L}\p{N}\p{P}\p{S}]/u.test(t) ? t : '';
  };
  const lines = (v, max) =>
    typeof v === 'string'
      ? cut(
          v
            .split(/\r\n|\r|\n/)
            .map(t => t.replace(HIDDEN, ' ').trimEnd())
            .join('\n')
            .replace(/\n{3,}/g, '\n\n')
            .trim(),
          max
        )
      : '';
  const isId = v => typeof v === 'string' && /^[\w-]{8,40}$/.test(v);
  const copyId = v => (isId(v) ? v : '');
  const isDay = v =>
    typeof v === 'string' &&
    /^\d{4}-\d\d-\d\d$/.test(v) &&
    Number.isFinite(Date.parse(v)) &&
    new Date(v).toISOString().startsWith(v);
  const newId = () =>
    Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('');
  const isTime = v => typeof v === 'string' && v.length <= 30 && Number.isFinite(Date.parse(v));

  function clean(raw) {
    if (!isObject(raw) || !isObject(raw.start) || (raw.v ?? VERSION) !== VERSION) return null;
    if (raw.id !== undefined && !isId(raw.id)) return null;
    const free = raw.start.type === 'free',
      item = free ? null : AS.itemOf(raw.start),
      project = free ? AS.cleanProject(raw.project) : null;
    if (!item && !project) return null;
    const task = {
      v: VERSION,
      id: raw.id ?? newId(),
      title: line(raw.title, LIMITS.title) || (item ? item.title : 'Class task'),
      text: lines(raw.text, LIMITS.text),
      group: line(raw.group, LIMITS.group),
      due: isDay(raw.due) ? raw.due : '',
      start: free ? { type: 'free' } : { type: raw.start.type, id: item.id }
    };
    if (free) task.project = project;
    return task;
  }
  // A task from a link or a file must bring its own id. A new id would separate the saved work from its task.
  const received = raw => (isObject(raw) && raw.id !== undefined ? clean(raw) : null);

  // A spreadsheet runs a text cell that starts with one of these letters. The mark ' makes it a text.
  // Some spreadsheets split a line at ; or a tab, so the text after these letters is also a cell.
  function cell(v) {
    const t = String(v ?? ''),
      safe = typeof v === 'number' ? t : t.replace(/(^|[;\t\r\n])(?=[\s\p{Cc}\p{Cf}]*[=+\-@|%＝＋－＠])/gu, "$1'");
    return /[",;\r\n\t]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
  }

  AS.classTask = {
    LIMITS,
    newId,
    clean,
    // A text longer than AS.share.MAX_TEXT is too long for a link.
    pack: task => AS.share.pack(task),
    unpack: text => AS.share.unpack(text, received)
  };

  AS.handIn = {
    /** The name as the file has it, or '' for a name that nobody can see. */
    student: name => line(name, LIMITS.student),
    /**
     * @param o { task, student, copy, project, cur, progress, stops }. The last four are the same as in AS.file.write.
     * copy: a random id from AS.classTask.newId. It separates two students with the same name.
     */
    write(o) {
      const file = JSON.parse(AS.file.write(o)),
        handIn = {
          v: VERSION,
          student: AS.handIn.student(o.student),
          copy: copyId(o.copy),
          at: new Date().toISOString(),
          task: o.task
        };
      return JSON.stringify({ ...file, handIn }, null, 1);
    },
    // Returns { task, student, copy, project, place, at }, or null if this is not a hand-in file.
    // copy is '' if the file has no correct id.
    read(text) {
      const file = AS.file.read(text);
      if (!file) return null;
      const h = JSON.parse(text).handIn;
      if (!isObject(h) || h.v !== VERSION) return null;
      const task = received(h.task);
      if (!task) return null;
      return {
        task,
        student: AS.handIn.student(h.student),
        copy: copyId(h.copy),
        ...file,
        at: isTime(h.at) ? h.at : ''
      };
    },
    name(task, student) {
      const who = AS.handIn.student(student).replace(/^[\s.]+/, '') || 'Student';
      return AS.file.safeName(`${who} - ${task.title}`);
    },
    // Runs the checks of the task again. It does not use the result in the file.
    check: (work, options) => AS.recheck(work.task.start, work.project, options),
    // rows: arrays of cells. The first row has the titles.
    csv: rows => '\ufeff' + rows.map(r => r.map(cell).join(',') + '\r\n').join('')
  };
})();
