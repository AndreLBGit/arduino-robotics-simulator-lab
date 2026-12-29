'use client';

import { useEffect, useRef, useState } from 'react';
import home from '@/app/home.module.css';
import styles from './class.module.css';

/** Takes many files at the same time. The person can drop them at each place of the page. */
export default function FilePicker({ onFiles, busy }: { onFiles: (files: File[]) => void; busy: boolean }) {
  const input = useRef<HTMLInputElement>(null),
    take = useRef(onFiles),
    [over, setOver] = useState(false);
  useEffect(() => {
    take.current = onFiles;
  });
  useEffect(() => {
    const control = new AbortController(),
      on = (type: 'dragover' | 'dragleave' | 'drop', act: (e: DragEvent) => void) =>
        window.addEventListener(
          type,
          e => {
            if (!e.dataTransfer?.types.includes('Files')) return;
            e.preventDefault();
            act(e);
          },
          { signal: control.signal }
        );
    on('dragover', () => setOver(true));
    on('dragleave', e => !e.relatedTarget && setOver(false));
    on('drop', e => {
      setOver(false);
      take.current([...e.dataTransfer!.files]);
    });
    return () => control.abort();
  }, []);
  return (
    <div className={styles.drop} data-over={over || undefined}>
      <button type="button" className={home.primary} disabled={busy} onClick={() => input.current?.click()}>
        {busy ? 'The files open…' : 'Select files'}
      </button>
      <p>
        {over ? 'Release the files here.' : 'You can select many files at the same time, or drop them on this page.'}
      </p>
      <input
        ref={input}
        type="file"
        multiple
        accept=".json"
        hidden
        aria-label="Files of your students"
        onChange={e => {
          onFiles([...(e.target.files ?? [])]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
