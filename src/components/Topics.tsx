import Link from 'next/link';
import { areas } from '@/data/areas';

/** Every topic as one ruled grid, in the order we suggest doing them. */
export function Topics({ base, mac }: { base: string; mac: string }) {
  return (
    <nav className="grid" aria-label="Topics">
      {areas.map((a) => (
        <Link key={a.id} href={`${base}/${a.id}`}>
          <strong>{a.id === 'mac' ? mac : a.name}</strong>
          <span>{a.summary}</span>
        </Link>
      ))}
    </nav>
  );
}
