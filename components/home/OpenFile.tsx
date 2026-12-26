'use client';

// "Continue from a file" on the home page. The workbench opens the text of the file after it starts.
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState } from 'react';
import styles from '@/app/home.module.css';

const MAX = 5_000_000;

export default function OpenFile() {
  const router = useRouter(),
    input = useRef<HTMLInputElement>(null),
    [error, setError] = useState('');
  const open = useCallback(
    async (f?: File | null) => {
      if (!f) return;
      if (f.size > MAX || !/\.(json|ino|txt)$/i.test(f.name)) {
        setError('This is not a project file. Its name ends with .json or .ino.');
        return;
      }
      try {
        sessionStorage.setItem('as.openfile', JSON.stringify({ name: f.name, text: await f.text() }));
        router.push('/project/new');
      } catch {
        setError('The browser cannot open this file.');
      }
    },
    [router]
  );
  // A person can also drop the file on the page.
  useEffect(() => {
    const over = (e: DragEvent) => {
        if (e.dataTransfer?.types.includes('Files')) e.preventDefault();
      },
      drop = (e: DragEvent) => {
        if (!e.dataTransfer?.files.length) return;
        e.preventDefault();
        void open(e.dataTransfer.files[0]);
      };
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, [open]);
  return (
    <>
      <button type="button" className={styles.textLink} onClick={() => input.current?.click()}>
        Continue from a file
      </button>
      <input
        ref={input}
        type="file"
        accept=".json,.ino,.txt"
        hidden
        aria-label="Project file"
        onChange={e => {
          void open(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
      {error && <span role="alert">{error}</span>}
    </>
  );
}
