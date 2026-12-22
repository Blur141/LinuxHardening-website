// Checks every command on the site: valid shell, unique ids, and none of the mistakes the first version had.
import { spawnSync } from 'node:child_process';
import { systems } from '../src/data/systems.ts';
import { allChecks } from '../src/data/areas/index.ts';

const banned: [RegExp, string][] = [
  [/systemctl restart auditd/, 'auditd refuses systemctl restart; use service'],
  [/nft-save/, 'nft-save does not exist'],
  [/^restrict /m, 'restrict is ntpd syntax; chrony will not start'],
  [/hosts\.(deny|allow)/, 'current OpenSSH ignores TCP wrappers'],
  [/pam_tally2/, 'pam_tally2 was removed'],
  [/logfile=/, 'sudo-rs does not support logfile'],
  [/>>? *\/etc\/ssh\/sshd_config$/m, 'appended sshd settings lose to earlier ones'],
  [/undefined|\[object/, 'broken template'],
];
const seen = new Map<string, string>();
let problems = 0;
const fail = (m: string) => { problems++; console.error(`✗ ${m}`); };

for (const s of systems) {
  const ids = new Set<string>();
  for (const { area, check } of allChecks(s)) {
    const at = `${s.name} / ${area.id} / ${check.id}`;
    if (ids.has(check.id)) fail(`${at}: duplicate id`);
    ids.add(check.id);
    if (!check.steps.length) fail(`${at}: no steps`);
    const code = [...check.steps.map((x) => x.code), check.verify.code, check.undo].filter((x): x is string => !!x);
    for (const c of code) {
      for (const [re, why] of banned) if (re.test(c)) fail(`${at}: ${why}`);
      if (!seen.has(c)) {
        const r = spawnSync('bash', ['-n'], { input: c, encoding: 'utf8' });
        seen.set(c, r.status === 0 ? '' : r.stderr.trim());
      }
      if (seen.get(c)) fail(`${at}: ${seen.get(c)}\n${c}`);
    }
  }
}
console.log(`${systems.length} systems, ${systems.reduce((n, s) => n + allChecks(s).length, 0)} checks, ${seen.size} different command blocks, ${problems} problems`);
process.exit(problems ? 1 : 0);
