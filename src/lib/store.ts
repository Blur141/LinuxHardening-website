'use client';

import { useSyncExternalStore } from 'react';

/** Small per-browser memory: finished checks and the last system. Works without it if storage is blocked. */
const listeners = new Set<() => void>();
const memory = new Map<string, string>();

function read(key: string) {
  try { return localStorage.getItem(key) ?? memory.get(key) ?? ''; } catch { return memory.get(key) ?? ''; }
}
export function save(key: string, value: string) {
  memory.set(key, value);
  try { localStorage.setItem(key, value); } catch { /* storage blocked: keep it in memory */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  window.addEventListener('storage', l);
  return () => { listeners.delete(l); window.removeEventListener('storage', l); };
}
export const useStored = (key: string) => useSyncExternalStore(subscribe, () => read(key), () => '');

export function useDone(system: string) {
  const key = `lhg-done-${system}`;
  const done = new Set(useStored(key).split(' ').filter(Boolean));
  const toggle = (id: string) => {
    const next = new Set(done);
    if (!next.delete(id)) next.add(id);
    save(key, [...next].join(' '));
  };
  return { done, toggle };
}
