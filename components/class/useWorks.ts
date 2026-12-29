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
    checker = useRef<Checker | null>(null),
    ready = useRef<Promise<void>>(Promise.resolve()),
    [works, setWorks] = useState<Work[] | null>(null),
    [faults, setFaults] = useState<Fault[]>([]),
    [reading, setReading] = useState(false),
    [saves, setSaves] = useState(true);

  const show = useCallback((next: Work[]) => {
    list.current = next;
    setWorks(next);
  }, []);
  const save = useCallback((change: Promise<void>) => change.catch(() => setSaves(false)), []);
  const change = useCallback(
    (id: string, part: Partial<Work>) => {
      const work = list.current.find(w => w.id === id);
      if (!work) return;
      const next = { ...work, ...part };
      show(list.current.map(w => (w === work ? next : w)));
      save(store.put(next));
    },
    [show, save]
  );

  useEffect(() => {
    let live = true;
    const checks = createChecker((id, result) => change(id, { result }));
    checker.current = checks;
    ready.current = store
      .all()
      .catch(() => {
        setSaves(false);
        return [];
      })
      .then(saved => {
        if (!live) return;
        show(saved);
        checks.add(saved.filter(w => !w.result));
      });
    return () => {
      live = false;
      checks.stop();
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
    checker.current?.remove(list.current.map(w => w.id));
    show(list.current.map(w => ({ ...w, result: null })));
    checker.current?.add(list.current);
  };
  return { works, faults, reading, saves, add, change, remove, checkAgain, clearFaults: () => setFaults([]) };
}
