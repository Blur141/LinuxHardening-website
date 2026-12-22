'use client';

import { distros, systems, href } from '@/data/systems';

const key = (d: string, v: string) => `${d}/${v}`;

export function SystemSelect({ value, onChange, id }: { value: string; onChange: (path: string) => void; id: string }) {
  return (
    <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
      {distros.map((d) => (
        <optgroup key={d.id} label={d.name}>
          {systems.filter((s) => s.distro === d.id).map((s) => (
            <option key={s.slug} value={key(s.distro, s.slug)}>{s.name}</option>
          ))}
        </optgroup>
      ))}
    </select>
  );
}
export const systemKey = key;
export { href };
