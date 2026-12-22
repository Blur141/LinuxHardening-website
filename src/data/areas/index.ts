import type { Area, Check, Priority, Sys } from '../types.ts';
import { audit } from './audit.ts';
import { cron } from './cron.ts';
import { fail2ban } from './fail2ban.ts';
import { files } from './files.ts';
import { firewall } from './firewall.ts';
import { kernel } from './kernel.ts';
import { logging } from './logging.ts';
import { mac } from './mac.ts';
import { network } from './network.ts';
import { pam } from './pam.ts';
import { password } from './password.ts';
import { ssh } from './ssh.ts';
import { time } from './time.ts';
import { updates } from './updates.ts';
import { users } from './users.ts';

/** In the order we suggest working through them. */
export const areas: Area[] = [
  { id: 'updates', name: 'Updates', short: 'Updates', summary: 'Close known holes without having to remember.', checks: updates },
  { id: 'ssh', name: 'SSH', short: 'SSH', summary: 'Remote login: keys, root access and limits.', checks: ssh },
  { id: 'firewall', name: 'Firewall', short: 'Firewall', summary: 'Decide what the outside world can reach.', checks: firewall },
  { id: 'network', name: 'Network services', short: 'Network', summary: 'Turn off what you do not use.', checks: network },
  { id: 'users', name: 'Users and sudo', short: 'Users', summary: 'Who can log in, and who can become root.', checks: users },
  { id: 'password', name: 'Passwords', short: 'Passwords', summary: 'Rules that follow current advice, not old habits.', checks: password },
  { id: 'pam', name: 'Login rules (PAM)', short: 'PAM', summary: 'Lock out guessing, and limit su.', checks: pam },
  { id: 'fail2ban', name: 'Fail2Ban', short: 'Fail2Ban', summary: 'Block addresses that keep failing.', checks: fail2ban },
  { id: 'mac', name: 'SELinux and AppArmor', short: 'SELinux', summary: 'Limit what a hacked program can touch.', checks: mac },
  { id: 'kernel', name: 'Kernel settings', short: 'Kernel', summary: 'Safer network and memory defaults.', checks: kernel },
  { id: 'files', name: 'Files and permissions', short: 'Files', summary: 'Find files that too many people can read or change.', checks: files },
  { id: 'cron', name: 'Scheduled jobs', short: 'Jobs', summary: 'Know what runs when you are not looking.', checks: cron },
  { id: 'logging', name: 'Logs', short: 'Logs', summary: 'Keep evidence, and know how to read it.', checks: logging },
  { id: 'audit', name: 'Audit records', short: 'Audit', summary: 'Record who changed what.', checks: audit },
  { id: 'time', name: 'Time sync', short: 'Time', summary: 'Correct, authenticated clocks.', checks: time },
];

export const findArea = (id: string) => areas.find((a) => a.id === id);
/** "SELinux and AppArmor" is only one of the two on any real system. */
export const areaName = (a: Area, s: Sys) => (a.id === 'mac' ? (s.family === 'rhel' ? 'SELinux' : 'AppArmor') : a.name);

export const priorities: { id: Priority; name: string }[] = [
  { id: 'first', name: 'Do first' },
  { id: 'important', name: 'Important' },
  { id: 'extra', name: 'Extra' },
];

export const allChecks = (s: Sys): { area: Area; check: Check }[] =>
  areas.flatMap((area) => area.checks(s).map((check) => ({ area, check })));
