import { useCallback, useEffect, useRef, useState } from 'react';
import { createChecker } from '@/lib/class/checker.js';
import { store } from '@/lib/class/store.js';
import { readWork, type Work } from '@/lib/class/works.js';

export type Fault = { key: string; file: string; text: string };
type Checker = ReturnType<typeof createChecker>;

let count = 0;
const newId = () => `${Date.now().toString(36)}_${count++}`;

/** The works of this browser, with their checks. */
export function useWorks() {
  const list = useRef<Work[]>([]),
    turn = useRef(0), // The number of changes in this tab.
    checker = useRef<Checker | null>(null),
    ready = useRef<Promise<void>>(Promise.resolve()),
    [works, setWorks] = useState<Work[] | null>(null),
    [faults, setFaults] = useState<Fault[]>([]),
    [reading, setReading] = useState(false),
    [saves, setSaves] = useState(true);

  const show = useCallback((next: Work[]) => {
    turn.current++;
    list.current = next;
    setWorks(next);
  }, []);
  const save = useCallback((change: Promise<void>) => change.catch(() => setSaves(false)), []);
  const change = useCallback(
    (ids: string[], part: Partial<Work>) => {
      if (!ids.length) return;
      show(list.current.map(w => (ids.includes(w.id) ? { ...w, ...part } : w)));
      save(store.patch(ids, part));
    },
    [show, save]
  );

  useEffect(() => {
    const control = new AbortController(),
      { signal } = control,
      checks = createChecker((id, result) => change([id], { result }));
    checker.current = checks;
    ready.current = store
      .all()
      .catch(() => {
        setSaves(false);
        return [];
      })
      .then(saved => {
        if (signal.aborted) return;
        show(saved);
        checks.add(saved.filter(w => !w.result));
      });
    const refresh = async () => {
      await ready.current;
      const start = turn.current,
        saved = await store.all();
      if (signal.aborted) return;
      if (start !== turn.current) return refresh();
      checks.remove(list.current.map(w => w.id).filter(id => !saved.some(w => w.id === id)));
      show(saved);
    };
    const follow = async (left: boolean) => {
      await refresh();
      if (left && !signal.aborted) checks.add(list.current.filter(w => !w.result));
    };
    store.watch(left => void follow(left).catch(() => setSaves(false)), signal);
    window.addEventListener('pagehide', store.leave, { signal });
    return () => {
      control.abort();
      checks.stop();
      store.leave();
    };
  }, [change, show]);

  const add = async (files: File[]) => {
    setReading(true);
    await ready.current;
    try {
      const { default: AS } = await import('@/lib/engine/index.js');
      for (const file of files) {
        const { work, error } = await readWork(file, AS),
          again = work && list.current.some(w => w.text === work.text);
        if (!work || again) {
          const text = error ?? 'This file is already in the table.';
          setFaults(old => [...old, { key: newId(), file: file.name, text }]);
          continue;
        }
        const next = { ...work, id: newId() };
        show([...list.current, next]);
        save(store.put(next));
        checker.current?.add([next]);
      }
    } catch {
      setFaults(old => [
        ...old,
        { key: newId(), file: 'All files', text: 'The page cannot open files. Load it again.' }
      ]);
    } finally {
      setReading(false);
    }
  };
  const remove = (ids: string[]) => {
    checker.current?.remove(ids);
    show(list.current.filter(w => !ids.includes(w.id)));
    save(store.remove(ids));
  };
  const checkAgain = () => {
    const ids = list.current.map(w => w.id);
    checker.current?.remove(ids);
    change(ids, { result: null });
    checker.current?.add(list.current);
  };
  return { works, faults, reading, saves, add, change, remove, checkAgain, clearFaults: () => setFaults([]) };
}
