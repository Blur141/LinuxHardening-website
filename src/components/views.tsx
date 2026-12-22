import Link from 'next/link';
import { allChecks, areaName, areas, priorities } from '@/data/areas';
import { href, systems } from '@/data/systems';
import type { Area, Sys } from '@/data/types';
import { CheckItem } from './CheckItem';
import { AreaCount, Progress } from './Done';
import { Footer, Header } from './Header';
import { Home, type Start } from './Home';
import { OpenTarget } from './OpenTarget';

const key = (s: Sys) => `${s.distro}/${s.slug}`;
const macName = (s: Sys) => (s.family === 'rhel' ? 'SELinux' : 'AppArmor');

const hits = (s: Sys) => allChecks(s).map(({ area, check: c }) => ({
  url: href(s, area.id, c.id), title: c.title, area: areaName(area, s),
  words: [c.title, areaName(area, s), c.why, c.risk, ...c.steps.flatMap((x) => [x.text, x.code])].join(' ').toLowerCase(),
}));

export function HomeView() {
  const starts: Record<string, Start> = Object.fromEntries(systems.map((s) => [key(s), {
    name: s.name, support: s.support, mac: macName(s),
    first: allChecks(s).filter((x) => x.check.priority === 'first').map(({ area, check }) => ({ url: href(s, area.id, check.id), title: check.title, area: areaName(area, s) })),
  }]));
  return <Home starts={starts} />;
}

export function SystemView({ s }: { s: Sys }) {
  return (
    <>
      <Header system={key(s)} hits={hits(s)} name={s.name} />
      <main>
        <section className="over">
          <div>
            <h1>{s.name}</h1>
            <p className="support">{s.support}</p>
            <Progress system={key(s)} ids={allChecks(s).map((x) => x.check.id)} />
          </div>
          <div>
            <h2>Good to know on this system</h2>
            <ul>{s.notes.map((n) => <li key={n}>{n}</li>)}</ul>
          </div>
        </section>
        <ul className="topics">
          {areas.map((a) => (
            <li key={a.id}><Link href={href(s, a.id)}>
              <strong>{areaName(a, s)}</strong><span>{a.summary}</span><AreaCount system={key(s)} ids={a.checks(s).map((c) => c.id)} />
            </Link></li>
          ))}
        </ul>
      </main>
      <Footer />
    </>
  );
}

export function AreaView({ s, a }: { s: Sys; a: Area }) {
  const list = a.checks(s);
  const i = areas.indexOf(a);
  const next = areas[i + 1];
  return (
    <>
      <Header system={key(s)} area={a.id} hits={hits(s)} name={s.name} />
      <div className="area">
        <nav className="side" aria-label="Topics">
          <Link href={href(s)}>All topics</Link>
          {areas.map((x) => (
            <Link key={x.id} href={href(s, x.id)} aria-current={x === a ? 'page' : undefined}>
              {areaName(x, s)}
            </Link>
          ))}
        </nav>
        <main>
          <div className="area-head">
            <h1>{areaName(a, s)}</h1>
            <p>{a.summary} For {s.name}.</p>
          </div>
          {priorities.map((p) => {
            const part = list.filter((c) => c.priority === p.id);
            return part.length > 0 && (
              <section key={p.id} className="group">
                <h2>{p.name}</h2>
                {part.map((c) => <CheckItem key={c.id} check={c} system={key(s)} />)}
              </section>
            );
          })}
          {next && <Link className="next" href={href(s, next.id)}>Next topic: <strong>{areaName(next, s)}</strong></Link>}
          <OpenTarget key={`${key(s)}/${a.id}`} fallback={priorities.map((p) => list.find((c) => c.priority === p.id)).find(Boolean)?.id} />
        </main>
      </div>
      <Footer />
    </>
  );
}
