'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import home from '@/app/home.module.css';
import {
  cellsOf,
  copyOf,
  filesText,
  nameOf,
  rowsOf,
  sorted,
  tasksOf,
  type Row,
  type Starts,
  type Work
} from '@/lib/class/works.js';
import { savedProject, saveProject } from '@/lib/class/saved.js';
import Confirm, { type Question } from './Confirm';
import FilePicker from './FilePicker';
import WorkRow from './WorkRow';
import styles from './class.module.css';
import { useWorks } from './useWorks';

const LAST = 'as.classrow'; // The row that the teacher opened. The page shows it again after Back.
type Sort = 'name' | 'result' | 'time';
const SORTS: [Sort, string][] = [
  ['name', 'Name'],
  ['result', 'Result'],
  ['time', 'Newest first']
];
const COLUMNS = ['Student', 'Task', 'Result', 'Steps', 'Problems', 'Mark', 'Note', ''];
const engine = async () => (await import('@/lib/engine/index.js')).default;

function saveFile(name: string, text: string, type: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

export default function Review({ starts }: { starts: Starts }) {
  const router = useRouter(),
    { works, faults, reading, saves, add, change, remove, checkAgain, clearFaults } = useWorks(),
    [task, setTask] = useState(''),
    [sort, setSort] = useState<Sort>('name'),
    [full, setFull] = useState(false),
    [question, setQuestion] = useState<Question | null>(null);
  const loaded = works !== null,
    all = works ?? [],
    tasks = tasksOf(all),
    only = tasks.some(t => t.id === task) ? task : '',
    rows = sorted(rowsOf(only ? all.filter(w => w.task.id === only) : all), sort),
    checked = all.filter(w => w.result).length;

  useEffect(() => {
    if (!loaded) return;
    const id = sessionStorage.getItem(LAST);
    sessionStorage.removeItem(LAST);
    if (id) document.getElementById(id)?.querySelector('button')?.focus();
  }, [loaded]);

  const open = async (work: Work, row: Row) => {
    const { id, project } = copyOf(work, await engine(), savedProject);
    try {
      saveProject(id, project);
    } catch {
      return setFull(true);
    }
    sessionStorage.setItem(LAST, `work-${row.id}`);
    router.push(`/project/${id}`);
  };
  const csv = async () =>
    saveFile('Class work.csv', (await engine()).handIn.csv(cellsOf(rows, starts)), 'text/csv;charset=utf-8');
  const askDelete = (row: Row) =>
    setQuestion({
      title: 'Delete this work?',
      text: `${nameOf(row)}, ${row.task.title}. This also deletes its mark, its note and its older files from the table.`,
      yes: 'Delete',
      act: () => remove([row, ...row.older].map(w => w.id))
    });
  const askDeleteAll = () =>
    setQuestion({
      title: `Delete ${all.length === 1 ? '' : 'all '}${filesText(all.length)} from the table?`,
      text: 'This also deletes all marks and notes. Save the table as CSV first if you need them.',
      yes: 'Delete all',
      act: () => remove(all.map(w => w.id))
    });

  return (
    <>
      <FilePicker busy={reading || !loaded} onFiles={add} />
      {!saves && (
        <p className={styles.error} role="alert">
          This browser cannot keep the table. Save it as CSV before you close the page.
        </p>
      )}
      {full && (
        <p className={styles.error} role="alert">
          The work cannot open, because this browser has no more space. Delete old projects in My work first.
        </p>
      )}
      {faults.length > 0 && (
        <section className={styles.faults} aria-labelledby="faults">
          <h2 id="faults" role="status">
            {`${filesText(faults.length)} did not open`}
          </h2>
          <ul>
            {faults.map(({ key, file, text }) => (
              <li key={key}>
                <strong>{file}</strong> {text}
              </li>
            ))}
          </ul>
          <button type="button" className="btn" onClick={clearFaults}>
            Close this list
          </button>
        </section>
      )}
      {all.length > 0 && (
        <section aria-label="Work of your class">
          <div className={styles.progress}>
            <progress aria-label="Checked files" value={checked} max={all.length} />
            <span role="status">
              {checked < all.length
                ? `Checked ${checked} of ${filesText(all.length)}`
                : all.length === 1
                  ? '1 file is checked'
                  : `All ${all.length} files are checked`}
            </span>
          </div>
          <div className={styles.tools}>
            {tasks.length > 1 && (
              <label>
                Task
                <select aria-label="Task" value={only} onChange={e => setTask(e.target.value)}>
                  <option value="">All tasks</option>
                  {tasks.map(t => (
                    <option key={t.id} value={t.id}>
                      {t.group ? `${t.title} (${t.group})` : t.title}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label>
              Order
              <select aria-label="Order" value={sort} onChange={e => setSort(e.target.value as Sort)}>
                {SORTS.map(([value, name]) => (
                  <option key={value} value={value}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <button type="button" className="btn" onClick={csv}>
              Save as CSV
            </button>
            <button type="button" className="btn" onClick={checkAgain}>
              Check all again
            </button>
            <button type="button" className={`btn ${styles.danger}`} onClick={askDeleteAll}>
              Delete all
            </button>
          </div>
          <p>The checks can miss an error. If a result is important, open the work.</p>
          <table className={styles.table}>
            <thead>
              <tr>
                {COLUMNS.map(name => (
                  <th key={name} scope="col">
                    {name || <span className={styles.hidden}>Delete</span>}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map(row => (
                <WorkRow
                  key={row.id}
                  row={row}
                  starts={starts}
                  onOpen={work => open(work, row)}
                  onChange={change}
                  onDelete={askDelete}
                />
              ))}
            </tbody>
          </table>
        </section>
      )}
      <p className={home.small}>
        Click a name to open a copy of the work. Your marks and notes stay in this browser until you delete them. Save
        the table as CSV to keep it in a different place.
      </p>
      {question && <Confirm question={question} onClose={() => setQuestion(null)} />}
    </>
  );
}
