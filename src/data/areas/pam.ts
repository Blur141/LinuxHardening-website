import type { Check, Sys } from '../types.ts';
import { arch, deb, sh, write } from '../shell.ts';

const conf = 'deny = 5\nfail_interval = 900\nunlock_time = 900';

export function pam(s: Sys): Check[] {
  const group = deb(s) ? ' group=sudo' : '';
  const files = arch(s) ? '/etc/pam.d/su /etc/pam.d/su-l' : '/etc/pam.d/su';
  return [
    {
      id: 'pam-lockout', title: 'Lock an account after repeated failures', priority: 'important',
      why: `After five wrong passwords, the account is locked for 15 minutes. ${arch(s) ? 'Arch already does this after three failures for ten minutes, so you are only choosing the numbers.' : 'Editing faillock.conf alone does nothing. PAM has to be told to use it, which is the step most guides miss.'}`,
      risk: 'Anyone who can reach a login prompt can lock out a user on purpose. Root is not included here, so you keep a way in. Keep a root shell open while you test, because a PAM mistake can block every login.',
      steps: [
        { code: `sudo cp -n /etc/security/faillock.conf /etc/security/faillock.conf.orig\n${write('/etc/security/faillock.conf', conf)}` },
        ...(deb(s) ? [
          { text: 'Create two PAM profiles, one for before the password check and one for after.', code: `${write('/usr/share/pam-configs/faillock', sh`Name: Lock account after failed logins
Default: yes
Priority: 0
Auth-Type: Primary
Auth:
	[default=die] pam_faillock.so authfail`)}\n${write('/usr/share/pam-configs/faillock_notify', sh`Name: Check for locked accounts and reset on success
Default: yes
Priority: 1024
Auth-Type: Primary
Auth:
	requisite pam_faillock.so preauth
Account-Type: Primary
Account:
	required pam_faillock.so`)}` },
          { text: 'Turn both on.', code: 'sudo pam-auth-update --enable faillock faillock_notify' },
        ] : arch(s) ? [] : [
          { text: 'Turn it on through authselect. Do not edit system-auth by hand, because authselect overwrites it.', code: 'sudo authselect current\nsudo authselect enable-feature with-faillock' },
        ]),
      ],
      verify: { code: `grep -h faillock ${deb(s) ? '/etc/pam.d/common-auth /etc/pam.d/common-account' : '/etc/pam.d/system-auth'}\nsudo faillock --user username`, expect: 'Lines with preauth and authfail. The second command shows failures, and adding --reset unlocks the user.' },
      undo: deb(s)
        ? 'sudo pam-auth-update --disable faillock faillock_notify\nsudo rm /usr/share/pam-configs/faillock /usr/share/pam-configs/faillock_notify\nsudo cp /etc/security/faillock.conf.orig /etc/security/faillock.conf'
        : arch(s) ? 'sudo cp /etc/security/faillock.conf.orig /etc/security/faillock.conf'
        : 'sudo authselect disable-feature with-faillock\nsudo cp /etc/security/faillock.conf.orig /etc/security/faillock.conf',
      source: { label: 'faillock.conf manual', url: 'https://man7.org/linux/man-pages/man5/faillock.conf.5.html' },
    },
    {
      id: 'pam-su', title: 'Let only admins use su', priority: 'important',
      why: 'Without this, any account, including one an attacker got into, can keep trying the root password with su.',
      risk: `Make sure your account is in the ${deb(s) ? 'sudo' : 'wheel'} group first.`,
      steps: [
        { text: 'This must print the group name. Stop if it prints nothing.', code: `id -nG | grep -ow ${deb(s) ? 'sudo' : 'wheel'}` },
        { code: files.split(' ').map((f) => sh`sudo cp -n ${f} ${f}.orig
grep -q '^auth.*pam_wheel' ${f} || sudo sed -i '/^auth.*pam_rootok\.so/a auth required pam_wheel.so use_uid${group}' ${f}`).join('\n') },
      ],
      verify: { code: "grep -n '^auth.*pam_wheel' /etc/pam.d/su", expect: 'One line, just below pam_rootok. An account outside the group now gets "Permission denied".' },
      undo: files.split(' ').map((f) => `sudo cp ${f}.orig ${f}`).join('\n'),
      source: { label: 'pam_wheel manual', url: 'https://man7.org/linux/man-pages/man8/pam_wheel.8.html' },
    },
    {
      id: 'pam-core', title: 'Stop saving crash dumps', priority: 'extra',
      why: 'When a program crashes, a copy of its memory can be saved to disk, with any passwords or keys it was holding.',
      risk: 'Developers use these files to find bugs. Leave this out on development machines.',
      steps: [{ code: `${write('/etc/security/limits.d/90-no-core.conf', '* hard core 0')}\nsudo mkdir -p /etc/systemd/coredump.conf.d\n${write('/etc/systemd/coredump.conf.d/90-none.conf', '[Coredump]\nStorage=none\nProcessSizeMax=0')}` }],
      verify: { code: 'ulimit -Hc', expect: '0, after you log in again.' },
      undo: 'sudo rm /etc/security/limits.d/90-no-core.conf /etc/systemd/coredump.conf.d/90-none.conf',
    },
  ];
}
