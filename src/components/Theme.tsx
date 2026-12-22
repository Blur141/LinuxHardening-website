'use client';

export function Theme() {
  const flip = () => {
    const root = document.documentElement;
    const dark = root.dataset.theme ? root.dataset.theme === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches;
    root.dataset.theme = dark ? 'light' : 'dark';
    try { localStorage.setItem('lhg-theme', root.dataset.theme); } catch { /* storage blocked */ }
  };
  return (
    <button type="button" className="icon" onClick={flip} aria-label="Switch between light and dark">
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><circle cx="12" cy="12" r="8" fill="none" stroke="currentColor" strokeWidth="2" /><path d="M12 4a8 8 0 0 1 0 16z" fill="currentColor" /></svg>
    </button>
  );
}
