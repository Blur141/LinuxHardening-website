'use client';

import { useEffect } from 'react';

/** Opens the check named in the address, so links and search results land on it. */
export function OpenTarget({ fallback }: { fallback?: string }) {
  useEffect(() => {
    const open = (first: boolean) => {
      const id = decodeURIComponent(location.hash.slice(1));
      const el = document.getElementById(id) ?? (first && fallback ? document.getElementById(fallback) : null);
      if (!(el instanceof HTMLDetailsElement)) return;
      el.open = true;
      if (el.id === id) el.scrollIntoView();
    };
    open(true);
    const again = () => open(false);
    window.addEventListener('hashchange', again);
    return () => window.removeEventListener('hashchange', again);
  }, [fallback]);
  return null;
}
