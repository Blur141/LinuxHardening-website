import type { Check } from '@/data/types';
import { Code, hasSample } from './Code';
import { DoneButton, DoneMark } from './Done';

export function CheckItem({ check: c, system }: { check: Check; system: string }) {
  const sample = c.steps.some((s) => s.code && hasSample(s.code)) || hasSample(c.verify.code);
  return (
    <details className="check" id={c.id}>
      <summary>
        <DoneMark system={system} id={c.id} />
        <span className="check-head">
          <h3>{c.title}</h3>
          <span className="why">{c.why}</span>
        </span>
      </summary>
      <div className="check-body">
        {c.risk && <p className="risk"><strong>Before you start</strong>{c.risk}</p>}
        <h4>Do it</h4>
        {sample && <p className="hint">Replace the <mark>highlighted</mark> values with your own.</p>}
        <ol className={c.steps.length > 1 ? 'steps' : 'steps one'}>
          {c.steps.map((s, i) => (
            <li key={i}>{s.text && <p>{s.text}</p>}{s.code && <Code>{s.code}</Code>}</li>
          ))}
        </ol>
        <h4>Check that it worked</h4>
        <Code>{c.verify.code}</Code>
        <p>You should see: {c.verify.expect}</p>
        {c.undo && <><h4>Undo it</h4><Code>{c.undo}</Code></>}
        <div className="check-foot">
          <DoneButton system={system} id={c.id} />
          {c.source && <a href={c.source.url} target="_blank" rel="noreferrer">{c.source.label}</a>}
        </div>
      </div>
    </details>
  );
}
