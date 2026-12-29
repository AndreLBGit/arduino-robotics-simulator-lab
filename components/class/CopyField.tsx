'use client';

import { useRef, useState } from 'react';
import home from '@/app/home.module.css';
import styles from './class.module.css';

export default function CopyField({ label, text }: { label: string; text: string }) {
  const field = useRef<HTMLInputElement>(null),
    [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
    } catch {
      field.current?.focus(); // The browser does not permit it. The person can copy the selected text.
    }
  };
  return (
    <div className={styles.copy}>
      <input ref={field} readOnly aria-label={label} value={text} onFocus={e => e.target.select()} />
      <button type="button" autoFocus className={home.primary} onClick={copy}>
        {copied ? 'Copied' : 'Copy the link'}
      </button>
    </div>
  );
}
