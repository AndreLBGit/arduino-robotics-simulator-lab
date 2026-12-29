'use client';

// The workbench: lessons, circuit, code and tools.
// React makes the frame. The classes in lib/ui draw inside it, because the circuit changes 60 times each second.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { titleOf } from '@/lib/titles.js';
import { CLASS_TASK, curOf, pathOf, type Cur } from '@/lib/routes';

type App = {
  go(cur: Cur | null): void;
  destroy(): void;
  files: { openText(text: string, name?: string): Promise<void> };
  desk: { follow(): Promise<void>; greet(): void; damaged(): Promise<void> };
};

export default function Workbench({ children }: { children: ReactNode }) {
  const path = usePathname(),
    router = useRouter(),
    app = useRef<App | null>(null),
    [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    (async () => {
      const { default: AS } = await import('@/lib/ui/index.js');
      await AS.sync.pull();
      const shared = curOf(location.pathname)?.id === 'new' ? await AS.readShared(location.hash) : undefined;
      const task = await AS.classWork.read(location);
      if (!live) return;
      Object.assign(window, { AS }); // for the browser console and the tests
      const onOpen = (cur: Cur, title: string) => {
        const to = cur.task ? AS.classWork.path(cur) : pathOf(cur),
          { pathname, hash } = location;
        document.title = titleOf(to, title) ?? `${title} | Arduino Uno simulator`;
        if (to !== (cur.task ? pathname + hash : pathname))
          history[!app.current || curOf(pathname)?.id === 'new' ? 'replaceState' : 'pushState'](null, '', to);
      };
      app.current = AS.app = new AS.App({
        cur: task ?? curOf(location.pathname),
        shared,
        onOpen,
        home: () => router.push('/')
      });
      if (task) AS.app.desk.greet();
      else if (task === null) void AS.app.desk.damaged();
      // The home page gives the file that the person selected there.
      const file = sessionStorage.getItem('as.openfile');
      if (file) {
        sessionStorage.removeItem('as.openfile');
        const { name, text } = JSON.parse(file) as { name: string; text: string };
        await AS.app.files.openText(text, name);
      }
    })().catch(e => {
      console.error(e);
      if (live) setError('The workbench did not start. Load the page again.');
    });
    return () => {
      live = false;
      app.current?.destroy();
      app.current = null;
    };
  }, [router]);

  useEffect(() => {
    // Next.js scrolls to the text below the workbench. Only a link to #about must show it.
    if (location.hash !== '#about') scrollTo({ top: 0, behavior: 'instant' });
    // React can report an address late, after a second change. The browser has the present one.
    const { pathname } = location;
    if (pathname === CLASS_TASK) void app.current?.desk.follow();
    else app.current?.go(curOf(pathname));
  }, [path]);

  return (
    <>
      <div id="lab">
        <header id="top" />
        <main id="main">
          <aside id="learn" aria-label="Lessons" />
          <section id="work" aria-label="Circuit">
            <div id="stage" />
            <div id="tray" />
          </section>
          <div
            className="split v"
            id="splitV"
            role="separator"
            aria-orientation="vertical"
            aria-label="Width of the code panel"
            tabIndex={0}
          />
          <section id="code" aria-label="Code">
            <div id="codebar" />
            <div id="editor" />
            <div
              className="split h"
              id="splitH"
              role="separator"
              aria-orientation="horizontal"
              aria-label="Height of the tools panel"
              tabIndex={0}
            />
            <div id="dock" />
          </section>
        </main>
        <nav id="tabs" aria-label="Panels" />
        <p className="loading" role="status">
          {error || 'The workbench starts…'}
        </p>
      </div>
      {children}
    </>
  );
}
