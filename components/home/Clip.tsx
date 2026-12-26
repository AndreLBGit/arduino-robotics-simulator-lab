'use client';

// A short film of the app, without sound. It plays only while it is on the screen.
import Image from 'next/image';
import { useEffect, useRef, useState } from 'react';
import styles from '@/app/home.module.css';

export default function Clip({ name, alt }: { name: string; alt: string }) {
  const box = useRef<HTMLElement>(null),
    video = useRef<HTMLVideoElement>(null),
    [src, setSrc] = useState(''),
    [play, setPlay] = useState(false);

  useEffect(() => {
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
      set = document.documentElement.dataset.theme,
      dark = set ? set === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    const eye = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setSrc(`/clips/${name}-${dark ? 'dark' : 'light'}.mp4`);
        if (!calm || !e.isIntersecting) setPlay(e.isIntersecting);
      },
      { threshold: 0.35 }
    );
    eye.observe(box.current!);
    return () => eye.disconnect();
  }, [name]);
  useEffect(() => {
    if (play) video.current?.play().catch(() => setPlay(false));
    else video.current?.pause();
  }, [play, src]);

  const size = { width: 1200, height: 760, loading: 'lazy' as const, sizes: '(max-width: 860px) 100vw, 720px' };
  return (
    <figure className={styles.clip} ref={box}>
      <Image className={styles.light} src={`/clips/${name}-light.png`} alt={alt} {...size} />
      <Image className={styles.dark} src={`/clips/${name}-dark.png`} alt="" {...size} />
      {src ? <video ref={video} src={src} muted loop playsInline preload="auto" aria-hidden="true" /> : null}
      {src ? (
        <button type="button" onClick={() => setPlay(!play)} aria-label={play ? 'Pause the film' : 'Play the film'}>
          <svg viewBox="0 0 20 20" aria-hidden="true">
            <path d={play ? 'M6 4h3v12H6zM11 4h3v12h-3z' : 'M6 3.500v13l10-6.500z'} />
          </svg>
        </button>
      ) : null}
    </figure>
  );
}
