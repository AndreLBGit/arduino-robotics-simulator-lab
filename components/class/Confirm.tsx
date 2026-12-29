'use client';

import { useEffect, useRef } from 'react';
import styles from './class.module.css';

export type Question = { title: string; text: string; yes: string; act: () => void };

/** A question before an action that has no way back. */
export default function Confirm({ question, onClose }: { question: Question; onClose: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => dialog.current?.showModal(), []);
  return (
    <dialog ref={dialog} className="small" aria-labelledby="question" onClose={onClose}>
      <h2 id="question">{question.title}</h2>
      <p>{question.text}</p>
      <div className="row end">
        <button type="button" className="btn" autoFocus onClick={() => dialog.current?.close()}>
          Cancel
        </button>
        <button
          type="button"
          className={`btn ${styles.danger}`}
          onClick={() => {
            question.act();
            dialog.current?.close();
          }}
        >
          {question.yes}
        </button>
      </div>
    </dialog>
  );
}
