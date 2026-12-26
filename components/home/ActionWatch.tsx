'use client';

// Shows the small main button (at the top, or at the bottom of a phone) only while no large main button is on the screen.
import { useEffect } from 'react';

export default function ActionWatch() {
  useEffect(() => {
    const page = document.querySelector<HTMLElement>('[data-page]')!,
      seen = new Set<Element>();
    const eye = new IntersectionObserver(list => {
      for (const e of list)
        if (e.isIntersecting) seen.add(e.target);
        else seen.delete(e.target);
      page.dataset.action = seen.size ? 'here' : 'away';
    });
    page.querySelectorAll('[data-main-action]').forEach(e => eye.observe(e));
    return () => eye.disconnect();
  }, []);
  return null;
}
