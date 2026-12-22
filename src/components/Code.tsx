import { Copy } from './Copy';

/** Sample values the reader has to replace with their own. */
const SAMPLE = /(you@server|olduser|username|FILE_NAME|PROFILE_NAME|\/path\/to\/(?:file|folder)|203\.0\.113\.\d+(?:\/24)?|logs\.example\.com|\/srv\/site|2027-06-30|(?<=ssh-users |^)you$)/gm;

export function Code({ children }: { children: string }) {
  return (
    <div className="code">
      <Copy text={children} />
      <pre tabIndex={0}><code>
        {children.split('\n').map((line, i) => (
          <span key={i} className={/^\s*#(?!!)/.test(line) ? 'note' : undefined}>
            {line.split(SAMPLE).map((part, j) => (j % 2 ? <mark key={j}>{part}</mark> : part))}
            {'\n'}
          </span>
        ))}
      </code></pre>
    </div>
  );
}
export const hasSample = (s: string) => s.search(SAMPLE) >= 0;
