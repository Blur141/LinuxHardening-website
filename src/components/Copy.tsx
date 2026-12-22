'use client';

import { useState } from 'react';

export function Copy({ text }: { text: string }) {
  const [state, setState] = useState<'idle' | 'ok' | 'no'>('idle');
  const copy = async () => {
    try { await navigator.clipboard.writeText(text); setState('ok'); } catch { setState('no'); }
    setTimeout(() => setState('idle'), 2000);
  };
  return (
    <button type="button" className="copy" onClick={copy} aria-live="polite">
      {state === 'ok' ? 'Copied' : state === 'no' ? 'Select and copy' : 'Copy'}
    </button>
  );
}
