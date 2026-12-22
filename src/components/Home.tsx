'use client';

import Link from 'next/link';
import { useStored, save } from '@/lib/store';
import { Footer, Header } from './Header';
import { SystemSelect } from './SystemSelect';
import { Topics } from './Topics';

export interface Start { name: string; support: string; mac: string; first: { url: string; title: string; area: string }[] }

export function Home({ starts }: { starts: Record<string, Start> }) {
  const stored = useStored('lhg-system');
  const path = starts[stored] ? stored : 'ubuntu/24-04';
  const s = starts[path];
  return (
    <>
      <Header />
      <main>
        <section className="hero">
          <h1>Harden your Linux server without locking yourself out</h1>
          <div className="hero-side">
            <p>Every check says what it protects, what it can break, how to see that it worked and how to undo it. The commands change to match your system.</p>
            <div className="pick">
              <label htmlFor="pick">Your system</label>
              <div><SystemSelect id="pick" value={path} onChange={(v) => save('lhg-system', v)} /><Link className="btn main" href={`/${path}`}>Open the guide</Link></div>
            </div>
          </div>
        </section>
        <Topics base={`/${path}`} mac={s.mac} />
        <section className="start">
          <div>
            <h2>Start here on {s.name}</h2>
            <p>These matter most on almost any server. If you only have an hour, do these.</p>
          </div>
          <ol>{s.first.map((f) => <li key={f.url}><Link href={f.url}><strong>{f.title}</strong><span>{f.area}</span></Link></li>)}</ol>
        </section>
        <section className="habits">
          <h2>Three habits that prevent lockouts</h2>
          <ul>
            <li><h3>Keep a second session open</h3><p>Before you change SSH, the firewall or logins, open another connection. Close it only after a new login works.</p></li>
            <li><h3>Know your way back in</h3><p>Find your provider’s web console or rescue mode now, while you do not need it.</p></li>
            <li><h3>Change one thing at a time</h3><p>Run the check after each change. If something breaks, you will know what to undo.</p></li>
          </ul>
        </section>
      </main>
      <Footer />
    </>
  );
}
