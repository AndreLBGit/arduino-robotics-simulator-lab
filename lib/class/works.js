// The list of handed-in works. A work is one file of one student for one task.
import { scoreText } from '../score.js';

/**
 * @typedef {{ state: 'complete' | 'part' | 'look', done: number, total: number, score?: number, stars?: number, problems: string[] }} Result
 * @typedef {{ id: string, title: string, group: string, due: string, start: { type: string, id?: string } }} Task
 * @typedef {{ id: string, file: string, text: string, at: number, student: string, task: Task, result: Result | null, mark: string, note: string }} Work
 * @typedef {Work & { older: Work[] }} Row
 */
export const RESULTS = { complete: 'Complete', part: 'Not complete', look: 'Look at it' };
const ORDER = ['look', 'part', 'complete'];

export const nameOf = ({ student }) => student || 'No name';
const nameKey = name => name.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
// Two works without a name are not from the same student.
const rowKey = work => JSON.stringify([work.task.id, nameKey(work.student) || [work.id]]);
const day = time => {
  const d = new Date(time);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-');
};
export const isLate = ({ at, task }) => !!task.due && !!at && day(at) > task.due;

/** One row for each student and task. The newest work is the row, and the other works are in older. @returns {Row[]} */
export function rowsOf(works) {
  const groups = new Map();
  for (const work of works) groups.set(rowKey(work), [...(groups.get(rowKey(work)) ?? []), work]);
  return [...groups.values()].map(group => {
    const [newest, ...older] = group.toSorted((a, b) => b.at - a.at);
    return { ...newest, older };
  });
}

const byName = (a, b) => nameOf(a).localeCompare(nameOf(b)) || a.task.title.localeCompare(b.task.title);
const byResult = (a, b) => ORDER.indexOf(a.result?.state) - ORDER.indexOf(b.result?.state) || byName(a, b);
const byTime = (a, b) => b.at - a.at || byName(a, b);
const SORTS = { name: byName, result: byResult, time: byTime };
/** @param {Row[]} rows @param {'name' | 'result' | 'time'} by */
export const sorted = (rows, by) => rows.toSorted(SORTS[by]);

/** The different tasks of the works. @returns {Task[]} */
export const tasksOf = works => [...new Map(works.map(({ task }) => [task.id, task])).values()];

export const scoreOf = ({ result, task }, units) =>
  result?.score === undefined ? '' : scoreText(units[task.start.id], result.score);

const HEADER = 'Student,Task,Class,Last day,Handed in,Late,Result,Steps,All steps,Score,Stars,Problems,Mark,Note,File';
/** The cells of the CSV file. @param {Row[]} rows @param {Record<string, string>} units */
export const cellsOf = (rows, units) => [
  HEADER.split(','),
  ...rows.map(row => {
    const { task, result, at } = row;
    return [
      nameOf(row),
      task.title,
      task.group,
      task.due,
      at ? `${day(at)} ${new Date(at).toTimeString().slice(0, 5)}` : '',
      isLate(row) ? 'Late' : '',
      result ? RESULTS[result.state] : 'Not checked yet',
      result?.done ?? '',
      result?.total ?? '',
      scoreOf(row, units),
      result?.stars ?? '',
      (result?.problems ?? []).join('\n'),
      row.mark,
      row.note,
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
    const { student, at } = read,
      { id, title, group, due, start } = read.task,
      task = { id, title, group, due, start };
    return {
      work: { file: file.name, text, at: Date.parse(at) || 0, student, task, result: null, mark: '', note: '' }
    };
  }
  return {
    error: AS.file.read(text)
      ? 'This is a project file without a class task. The student must use the button Hand in.'
      : 'This is not a file of a class task.'
  };
}

/** The text of a separate project with the work of the student. */
export function copyOf(work, AS) {
  const { project, place, student, task } = AS.handIn.read(work.text);
  return AS.file.write({
    project: { ...project, name: `${nameOf({ student })} - ${task.title}` },
    cur: { type: 'free', id: `free-class_${work.id}` },
    stops: place.stops
  });
}
