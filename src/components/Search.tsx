'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';

export interface Hit { url: string; title: string; area: string; words: string }

export function Search({ hits, name }: { hits: Hit[]; name: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [q, setQ] = useState('');
  const open = () => { setQ(''); box.current?.showModal(); };
  const close = () => box.current?.close();

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== '/' || e.ctrlKey || e.metaKey || /INPUT|SELECT|TEXTAREA/.test(t.tagName)) return;
      e.preventDefault();
      open();
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, []);

  const terms = q.toLowerCase().split(/\s+/).filter(Boolean);
  const found = terms.length
    ? hits.filter((h) => terms.every((t) => h.words.includes(t)))
        .sort((a, b) => Number(b.title.toLowerCase().includes(terms[0])) - Number(a.title.toLowerCase().includes(terms[0])))
    : [];

  return (
    <>
      <button type="button" className="btn search-open" onClick={open}>Search <kbd>/</kbd></button>
      <dialog ref={box} className="search" aria-label={`Search checks for ${name}`} onClick={(e) => { if (e.target === box.current) close(); }}>
        <div className="search-in">
          <div className="search-bar">
            <label className="sr" htmlFor="q">Search all checks</label>
            <input id="q" autoFocus autoComplete="off" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Try root, docker or sudo" />
            <button type="button" className="btn" onClick={close}>Close</button>
          </div>
          <p className="hint" aria-live="polite">
            {!terms.length ? `Searches every check for ${name}, including the commands.`
              : found.length ? `${found.length} found`
              : 'No checks match. Try one shorter word, or a command name such as chmod.'}
          </p>
          <ul>
            {found.slice(0, 30).map((h) => (
              <li key={h.url}><Link href={h.url} onClick={close}><strong>{h.title}</strong><span>{h.area}</span></Link></li>
            ))}
          </ul>
        </div>
      </dialog>
    </>
  );
}
