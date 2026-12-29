import type { Result, Row, Starts, Work } from '@/lib/class/works.js';
import { isLate, markedBefore, nameOf, RESULTS, scoreOf, startOf } from '@/lib/class/works.js';
import styles from './class.module.css';

const SHOWN = 2;
const time = (at: number) =>
  at ? new Date(at).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' }) : 'No time in the file';

const date = (due: string) => new Date(`${due}T12:00`).toLocaleDateString(undefined, { dateStyle: 'medium' });

function Problems({ items }: { items: string[] }) {
  const list = (part: string[]) => (
    <ul>
      {part.map((text, i) => (
        <li key={i}>{text}</li>
      ))}
    </ul>
  );
  if (!items.length) return <span className={styles.none}>None</span>;
  return (
    <>
      {list(items.slice(0, SHOWN))}
      {items.length > SHOWN && (
        <details>
          <summary>{items.length - SHOWN} more</summary>
          {list(items.slice(SHOWN))}
        </details>
      )}
    </>
  );
}
const Badge = ({ result }: { result: Result | null }) => (
  <span className={styles.badge} data-state={result?.state ?? 'wait'}>
    {result ? RESULTS[result.state] : 'Not checked yet'}
  </span>
);

type Props = {
  row: Row;
  starts: Starts;
  onOpen: (work: Work) => void;
  onChange: (ids: string[], part: Partial<Work>) => void;
  onDelete: (row: Row) => void;
};
export default function WorkRow({ row, starts, onOpen, onChange, onDelete }: Props) {
  const { id, task, result, older } = row,
    student = nameOf(row),
    before = markedBefore(row),
    who = `${student}, ${task.title}`;
  return (
    <tr id={`work-${id}`}>
      <th scope="row" data-label="Student">
        <button type="button" className={styles.open} aria-label={`Open the work: ${who}`} onClick={() => onOpen(row)}>
          {student}
        </button>
        <small>
          {time(row.at)}
          {isLate(row) && <b className={styles.late}>Late</b>}
        </small>
        {row.notices.map(text => (
          <p key={text} className={styles.notice}>
            {text}
          </p>
        ))}
        {older.length > 0 && (
          <details>
            <summary>{older.length === 1 ? '1 older file' : `${older.length} older files`}</summary>
            <ul>
              {older.map(work => (
                <li key={work.id}>
                  <button type="button" className={styles.open} onClick={() => onOpen(work)}>
                    {time(work.at)}
                  </button>
                  <Badge result={work.result} />
                  {work.mark && <span>Mark: {work.mark}</span>}
                  {work.note && <span>Note: {work.note}</span>}
                </li>
              ))}
            </ul>
          </details>
        )}
      </th>
      <td data-label="Task">
        {task.title}
        <small>{startOf(row, starts)}</small>
        {task.group && <small>{task.group}</small>}
        {task.due && <small>Last day: {date(task.due)}</small>}
      </td>
      <td data-label="Result">
        <Badge result={result} />
        {result?.score !== undefined && (
          <small>
            {scoreOf(row, starts)}
            {result.stars !== undefined && `, ${result.stars} of 3 stars`}
          </small>
        )}
      </td>
      <td data-label="Steps">{result?.total ? `${result.done} of ${result.total}` : '–'}</td>
      <td data-label="Problems">{result ? <Problems items={result.problems} /> : '–'}</td>
      <td data-label="Mark">
        <input
          aria-label={`Mark: ${who}`}
          maxLength={20}
          value={row.mark}
          onChange={e => onChange([id], { mark: e.target.value })}
        />
        {before?.mark && <small>Older file: {before.mark}</small>}
      </td>
      <td data-label="Note">
        <textarea
          aria-label={`Note: ${who}`}
          rows={1}
          maxLength={1000}
          value={row.note}
          onChange={e => onChange([id], { note: e.target.value })}
        />
        {before?.note && <small>Older file: {before.note}</small>}
      </td>
      <td>
        <button type="button" className="btn" aria-label={`Delete the work: ${who}`} onClick={() => onDelete(row)}>
          Delete
        </button>
      </td>
    </tr>
  );
}
