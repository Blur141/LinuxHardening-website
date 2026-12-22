import type { Check, Sys } from '../types.ts';
import { arch, deb, el, fedora, install, sh, write } from '../shell.ts';

const nist = { label: 'NIST SP 800-63B-4', url: 'https://pages.nist.gov/800-63-4/sp800-63b.html' };

export function password(s: Sys): Check[] {
  const list: Check[] = [];
  if (!arch(s)) list.push({
    id: 'pw-length', title: 'Require long passwords', priority: 'important',
    why: 'Length protects better than forced symbols. NIST now asks for at least 15 characters when a password is the only thing protecting an account, and says not to demand mixed character types. This also rejects dictionary words.',
    risk: 'It applies the next time someone changes a password. Existing passwords are not checked.',
    steps: [
      { code: deb(s) ? install(s, 'libpam-pwquality') : 'sudo mkdir -p /etc/security/pwquality.conf.d' },
      ...(deb(s) ? [{ code: 'sudo mkdir -p /etc/security/pwquality.conf.d' }] : []),
      { code: write('/etc/security/pwquality.conf.d/50-length.conf', 'minlen = 15\ndictcheck = 1') },
    ],
    verify: { code: `${el(s) ? 'sudo dnf install -y libpwquality' : 'sudo apt install -y libpwquality-tools'}\necho 'Summer2026!' | pwscore`, expect: 'A message that the password is too short.' },
    undo: 'sudo rm /etc/security/pwquality.conf.d/50-length.conf', source: nist,
  });
  list.push(
    {
      id: 'pw-empty', title: 'Find accounts with no password', priority: 'first',
      why: 'An account with an empty password can be used by anyone who reaches a login prompt.',
      steps: [{ code: `sudo awk -F: '$2 == "" {print $1}' /etc/shadow` }, { text: 'If a name appears, lock it or set a password.', code: 'sudo passwd -l username' }],
      verify: { code: `sudo awk -F: '$2 == "" {print $1}' /etc/shadow`, expect: 'No output.' },
    },
    {
      id: 'pw-hash', title: 'Check how passwords are stored', priority: 'important',
      why: `If someone steals the password file, the storage method decides how fast they can crack it. ${el(s) && !fedora(s) && s.major < 10 ? 'This release uses SHA-512, shown as 6.' : 'Current systems use yescrypt, shown as y.'} Do not switch a yescrypt system to SHA-512. That is a step backwards.`,
      steps: [
        { text: 'Show the method for each account.', code: sh`sudo awk -F: '$2 ~ /^!*\$/ {split($2, a, "$"); print $1, a[2]}' /etc/shadow` },
        { text: 'If you see 1 or 5, that password is stored in an old format. Make the user pick a new one at next login.', code: 'sudo chage -d 0 username' },
      ],
      verify: { code: sh`sudo awk -F: '$2 ~ /^!*\$[15]\$/ {print $1}' /etc/shadow`, expect: 'No output.' },
      source: { label: 'crypt(5) manual', url: 'https://manpages.debian.org/stable/libcrypt-dev/crypt.5.en.html' },
    },
    {
      id: 'pw-expiry', title: 'Change passwords when there is a reason', priority: 'extra',
      why: 'Forced changes every few months lead people to weaker, predictable passwords, and NIST now says not to require them. Change a password when it may have leaked, and give temporary accounts an end date.',
      steps: [
        { text: 'Force one change after a suspected leak.', code: 'sudo chage -d 0 username' },
        { text: 'End a contractor’s account on a set date.', code: 'sudo chage -E 2027-06-30 username' },
        { text: 'Only if a rule you must follow, such as an audit, still demands 90 days:', code: 'sudo chage -M 90 -W 14 username' },
      ],
      verify: { code: 'sudo chage -l username', expect: 'The dates you set.' },
      undo: 'sudo chage -M -1 -E -1 username', source: nist,
    },
  );
  return list;
}
