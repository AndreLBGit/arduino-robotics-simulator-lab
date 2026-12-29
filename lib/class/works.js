// The list of handed-in works. A work is one file of one student for one task.
import { scoreText } from '../score.js';

/**
 * @typedef {{ state: 'complete' | 'part' | 'look', done: number, total: number, score?: number, stars?: number, problems: string[] }} Result
 * @typedef {{ id: string, title: string, group: string, due: string, start: { type: string, id?: string } }} Task
 * @typedef {{ id: string, file: string, text: string, at: number, student: string, copy: string, task: Task, terms: string, result: Result | null, mark: string, note: string }} Work
 * @typedef {Record<string, { name: string, unit?: string }>} Starts
 * @typedef {Work & { older: Work[], notices: string[] }} Row
 */
export const RESULTS = { complete: 'Checks passed', part: 'Not complete', look: 'Look at it' };
const ORDER = ['look', 'part', 'complete'];

export const filesText = n => (n === 1 ? '1 file' : `${n} files`);
export const nameOf = ({ student }) => student || 'No name';
const nameKey = name => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
// The copy id separates two students with the same name. A work without it can be from each student.
const rowKey = work => JSON.stringify([work.task.id, work.copy ? nameKey(work.student) : '', work.copy || work.id]);
const twinKey = work => (work.student ? JSON.stringify([work.task.id, nameKey(work.student)]) : work.id);
const groupBy = (items, key) => {
  const groups = new Map();
  for (const item of items) groups.set(key(item), [...(groups.get(key(item)) ?? []), item]);
  return groups;
};
const day = time => {
  const d = new Date(time);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
export const isLate = ({ at, task }) => !!task.due && !!at && day(at) > task.due;

/** The task as most files of a task id have it. A student can change the task in a file. No entry: there is no such task. */
function usualTerms(works) {
  const usual = new Map();
  for (const [id, group] of groupBy(works, w => w.task.id)) {
    const [first, second] = [...groupBy(group, w => w.terms)].sort((a, b) => b[1].length - a[1].length);
    if (first[1].length !== second?.[1].length) usual.set(id, first[0]);
  }
  return usual;
}

/** One row for each copy of a task. The newest work is the row, and the other works are in older. @returns {Row[]} */
export function rowsOf(works) {
  const usual = usualTerms(works),
    rows = [...groupBy(works, rowKey).values()].map(group => {
      const [newest, ...older] = group.toSorted((a, b) => b.at - a.at);
      return { ...newest, older };
    }),
    twins = groupBy(rows, twinKey);
  return rows.map(row => {
    const names = twins.get(twinKey(row)).length,
      notices = [];
    if (names > 1) notices.push(`${names} rows have this name. Are they from different students?`);
    if (row.terms !== usual.get(row.task.id)) notices.push('The task in this file is different from the other files.');
    return { ...row, notices };
  });
}
/** The newest older work that has a mark or a note. */
export const markedBefore = ({ older }) => older.find(w => w.mark || w.note);

const byName = (a, b) =>
  nameOf(a).localeCompare(nameOf(b), undefined, { numeric: true }) || a.task.title.localeCompare(b.task.title);
const byResult = (a, b) => ORDER.indexOf(a.result?.state) - ORDER.indexOf(b.result?.state) || byName(a, b);
const byTime = (a, b) => b.at - a.at || byName(a, b);
const SORTS = { name: byName, result: byResult, time: byTime };
/** @param {Row[]} rows @param {'name' | 'result' | 'time'} by */
export const sorted = (rows, by) => rows.toSorted(SORTS[by]);

/** The different tasks of the works. @returns {Task[]} */
export const tasksOf = works => {
  const usual = usualTerms(works);
  return [...groupBy(works, w => w.task.id)].map(
    ([id, group]) => (group.find(w => w.terms === usual.get(id)) ?? group[0]).task
  );
};

export const scoreOf = ({ result, task }, starts) =>
  result?.score === undefined ? '' : scoreText(starts[task.start.id].unit, result.score);
/** A student can change the title in the file. The start shows which checks the page did. */
export const startOf = ({ task }, starts) => starts[task.start.id]?.name ?? 'Own circuit';

const HEADER =
  'Student,Task,Start,Class,Last day,Handed in,Late,Result,Steps,All steps,Score,Stars,Problems,Mark,Note,Older mark,Older note,Files,Notice,File';
/** The cells of the CSV file. @param {Row[]} rows @param {Starts} starts */
export const cellsOf = (rows, starts) => [
  HEADER.split(','),
  ...rows.map(row => {
    const { task, result, at } = row,
      before = markedBefore(row);
    return [
      nameOf(row),
      task.title,
      startOf(row, starts),
      task.group,
      task.due,
      at ? `${day(at)} ${new Date(at).toTimeString().slice(0, 5)}` : '',
      isLate(row) ? 'Late' : '',
      result ? RESULTS[result.state] : 'Not checked yet',
      result?.done ?? '',
      result?.total ?? '',
      scoreOf(row, starts),
      result?.stars ?? '',
      (result?.problems ?? []).join('\n'),
      row.mark,
      row.note,
      before?.mark ?? '',
      before?.note ?? '',
      row.older.length + 1,
      row.notices.join('\n'),
      row.file
    ];
  })
];

/** Reads one file. Returns { work } or { error }. */
export async function readWork(file, AS) {
  if (/\.(zip|rar|7z)$/i.test(file.name)) return { error: 'Open this archive first. Then select the files in it.' };
  if (file.size > AS.file.MAX) return { error: 'This file is too large.' };
  let text;
  try {
    text = await file.text();
  } catch {
    return { error: 'The browser cannot read this file.' };
  }
  const read = AS.handIn.read(text);
  if (read) {
    const { student, at, copy } = read,
      { id, title, text: say, group, due, start } = read.task,
      task = { id, title, group, due, start },
      terms = JSON.stringify([title, say, group, due, start]);
    return {
      work: {
        file: file.name,
        text,
        at: Date.parse(at) || 0,
        student,
        copy,
        task,
        terms,
        result: null,
        mark: '',
        note: ''
      }
    };
  }
  if (!AS.file.read(text)) return { error: 'This is not a file of a class task.' };
  return {
    error: JSON.parse(text).handIn
      ? 'The class task in this file is damaged. Ask the student to hand in again.'
      : 'This is a project file without a class task. The student must use the button Hand in.'
  };
}

const same = (a, b) => JSON.stringify([a.parts, a.wires, a.code]) === JSON.stringify([b.parts, b.wires, b.code]);
/** A separate project with the work of the student. Its name goes to a server of the app, so it has no student name. An earlier copy that the teacher changed stays. */
export function copyOf(work, AS, saved) {
  const { project, task } = AS.handIn.read(work.text),
    id = `free-class_${work.id}`,
    earlier = AS.cleanProject(saved(id));
  return {
    id: earlier && !same(earlier, project) ? `${id}_${Date.now().toString(36)}` : id,
    project: { ...project, name: `Class work: ${task.title}` }
  };
}
