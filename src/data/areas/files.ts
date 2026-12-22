import type { Check, Sys } from '../types.ts';
import { arch, deb, el, install, sh } from '../shell.ts';

export function files(s: Sys): Check[] {
  const shadow = deb(s) ? { m: '640', g: 'shadow' } : el(s) ? { m: '000', g: 'root' } : { m: '600', g: 'root' };
  const list: Check[] = [
    {
      id: 'files-secret', title: 'Check permissions on password and key files', priority: 'first',
      why: `These files must never be readable by ordinary users. The right values differ between systems. The ones here are the defaults for ${s.distroName}.`,
      steps: [
        { code: sh`sudo stat -c '%a %U:%G %n' /etc/shadow /etc/gshadow /etc/passwd /etc/group /etc/ssh/ssh_host_*_key` },
        { text: 'Put them back if they differ.', code: sh`sudo chown root:${shadow.g} /etc/shadow /etc/gshadow
sudo chmod ${shadow.m} /etc/shadow /etc/gshadow
sudo chmod 644 /etc/passwd /etc/group` },
      ],
      verify: { code: "sudo stat -c '%a %U:%G %n' /etc/shadow", expect: `${shadow.m === '000' ? '0' : shadow.m} root:${shadow.g} /etc/shadow` },
    },
    {
      id: 'files-writable', title: 'Find files anyone can change', priority: 'important',
      why: 'If any user can edit a script that root runs, any user can become root.',
      steps: [
        { text: 'Files that everyone can write to. Expect no output.', code: "sudo find / -xdev -type f -perm -0002 -not -path '/proc/*' -ls" },
        { text: 'Shared folders that are missing the sticky bit, which stops users deleting each other’s files.', code: 'sudo find / -xdev -type d -perm -0002 ! -perm -1000 -ls' },
        { text: 'Fix one.', code: 'sudo chmod o-w /path/to/file\nsudo chmod +t /path/to/folder' },
      ],
      verify: { code: 'sudo find / -xdev -type f -perm -0002', expect: 'No output. -xdev checks one disk at a time, so repeat it for other mounted disks.' },
    },
    {
      id: 'files-suid', title: 'Review programs that run as root', priority: 'important',
      why: 'A setuid program runs with its owner’s rights, no matter who starts it. One that does not belong to a package is a classic sign of a break-in.',
      risk: 'Do not remove the bit from sudo, su, passwd or mount. Those need it.',
      steps: [
        { text: `List every one and the package it belongs to. Look into any that belong to none.${deb(s) ? ' If dpkg finds no match for /usr/bin/name, try dpkg -S /bin/name before you worry. Older packages are recorded that way.' : ''}`, code: `sudo find / -xdev -type f -perm /6000 -print0 | xargs -0 -n1 ${deb(s) ? 'dpkg -S' : el(s) ? 'rpm -qf' : 'pacman -Qo'}` },
        deb(s)
          ? { text: 'Remove the bit in a way that survives updates. chfn is a safe example.', code: 'sudo dpkg-statoverride --update --add root root 0755 /usr/bin/chfn' }
          : { text: 'Remove the bit. A package update can bring it back, so check again later. chfn is a safe example.', code: 'sudo chmod u-s /usr/bin/chfn' },
      ],
      verify: { code: 'stat -c %A /usr/bin/chfn', expect: '-rwxr-xr-x, with no s.' },
      undo: deb(s) ? 'sudo dpkg-statoverride --remove /usr/bin/chfn\nsudo chmod 4755 /usr/bin/chfn' : 'sudo chmod u+s /usr/bin/chfn',
    },
    {
      id: 'files-tmp', title: 'Stop programs running from shared memory', priority: 'extra',
      why: 'Attack scripts often drop a program in /dev/shm or /tmp, because any user can write there. This stops programs from being started there.',
      risk: 'Some installers and databases run files from /tmp, so this changes only /dev/shm. Test /tmp on your own software before you restrict it.',
      steps: [{ code: sh`sudo cp -n /etc/fstab /etc/fstab.orig
grep -q ' /dev/shm ' /etc/fstab || echo 'tmpfs /dev/shm tmpfs defaults,nosuid,nodev,noexec 0 0' | sudo tee -a /etc/fstab
sudo mount -o remount,nosuid,nodev,noexec /dev/shm` }],
      verify: { code: 'findmnt -no OPTIONS /dev/shm', expect: 'The list includes nosuid, nodev and noexec.' },
      undo: 'sudo cp /etc/fstab.orig /etc/fstab\nsudo mount -o remount,exec /dev/shm',
      source: { label: 'mount manual', url: 'https://man7.org/linux/man-pages/man8/mount.8.html' },
    },
  ];
  if (!arch(s)) list.push({
    id: 'files-aide', title: 'Get told when system files change', priority: 'extra',
    why: 'AIDE takes a fingerprint of system files. Later it shows which ones changed, so a replaced program stands out.',
    risk: 'Take the first fingerprint on a system you trust, and store a copy somewhere else. An attacker with root could replace it. Updates also show up as changes, so refresh it afterwards.',
    steps: deb(s)
      ? [{ code: `${install(s, 'aide')}\nsudo aideinit` }]
      : [{ code: `${install(s, 'aide')}\nsudo aide --init\nsudo mv /var/lib/aide/aide.db.new.gz /var/lib/aide/aide.db.gz` }],
    verify: { code: deb(s) ? 'sudo aide --config /etc/aide/aide.conf --check' : 'sudo aide --check', expect: 'A report with few or no differences.' },
    undo: deb(s) ? 'sudo apt remove aide' : 'sudo dnf remove aide',
    source: { label: 'AIDE project', url: 'https://aide.github.io/' },
  });
  return list;
}
