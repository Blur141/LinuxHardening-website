'use client';

import { useDone } from '@/lib/store';

type P = { system: string; id: string };

export function DoneMark({ system, id }: P) {
  const on = useDone(system).done.has(id);
  return <span className={on ? 'tick on' : 'tick'}>{on && <span className="sr">Done: </span>}</span>;
}
export function DoneButton({ system, id }: P) {
  const { done, toggle } = useDone(system);
  const on = done.has(id);
  return <button type="button" className="btn" aria-pressed={on} onClick={() => toggle(id)}>{on ? 'Mark as not done' : 'Mark as done'}</button>;
}
export function Progress({ system, ids }: { system: string; ids: string[] }) {
  const { done } = useDone(system);
  const n = ids.filter((i) => done.has(i)).length;
  return (
    <p className="progress">
      <progress value={n} max={ids.length} aria-label="Checks done" />
      <span>{n} of {ids.length} done. Saved in this browser only.</span>
    </p>
  );
}
export function AreaCount({ system, ids }: { system: string; ids: string[] }) {
  const { done } = useDone(system);
  return <span className="count">{ids.filter((i) => done.has(i)).length}/{ids.length}</span>;
}
