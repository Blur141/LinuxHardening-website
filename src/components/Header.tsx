'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { save } from '@/lib/store';
import { Search, type Hit } from './Search';
import { SystemSelect } from './SystemSelect';
import { Theme } from './Theme';

export function Header({ system, area, hits, name }: { system?: string; area?: string; hits?: Hit[]; name?: string }) {
  const router = useRouter();
  const go = (path: string) => {
    save('lhg-system', path);
    router.push(`/${path}${area ? `/${area}` : ''}`);
  };
  return (
    <header className="top">
      <Link href="/" className="brand"><span className="logo" aria-hidden="true">#</span>Linux Hardening Guide</Link>
      <div className="top-tools">
        {system && <><label className="sr" htmlFor="system">Your system</label><SystemSelect id="system" value={system} onChange={go} /></>}
        {hits && name && <Search hits={hits} name={name} />}
        <Theme />
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="foot">
      <p>This site only shows instructions. It never connects to your server. Try changes on a test machine first.</p>
      <p>Content checked December 2026. <a href="https://github.com/Blur141/LinuxHardening-website" target="_blank" rel="noreferrer">Source on GitHub</a></p>
    </footer>
  );
}
