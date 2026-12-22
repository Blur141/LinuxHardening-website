import type { Check, Sys } from '../types.ts';
import { deb, sh, ubuntu, write } from '../shell.ts';

export function users(s: Sys): Check[] {
  const admin = deb(s) ? 'sudo' : 'wheel';
  const rs = ubuntu(s) && s.major >= 26;
  return [
    {
      id: 'users-sudo', title: 'Review who has admin rights', priority: 'first',
      why: 'Old admin accounts are an easy way in. The list should hold only people who still need it.',
      steps: [
        { text: 'List members of the admin group and any account with root’s ID.', code: sh`getent group ${admin}
awk -F: '$3 == 0 {print $1}' /etc/passwd` },
        { text: 'Remove someone who should not be there.', code: `sudo gpasswd -d olduser ${admin}` },
      ],
      verify: { code: "awk -F: '$3 == 0 {print $1}' /etc/passwd", expect: 'Only root.' },
      undo: `sudo usermod -aG ${admin} olduser`,
    },
    {
      id: 'users-nopasswd', title: 'Find sudo rules that skip the password', priority: 'important',
      why: 'NOPASSWD means anyone who gets into that account is root straight away.',
      risk: 'Cloud servers often use NOPASSWD because the default user has no password. Set one with passwd and test sudo in a second session before you remove the rule.',
      steps: [
        { code: 'sudo grep -rn NOPASSWD /etc/sudoers /etc/sudoers.d/' },
        { text: 'Edit the file it names with visudo, which refuses to save a broken file.', code: 'sudo visudo -f /etc/sudoers.d/FILE_NAME' },
      ],
      verify: { code: 'sudo -k; sudo -v', expect: 'sudo asks for your password.' },
      source: { label: 'sudoers manual', url: 'https://www.sudo.ws/docs/man/sudoers.man/' },
    },
    {
      id: 'users-sudo-time', title: 'Make sudo forget your password sooner', priority: 'extra',
      why: 'After you type your password, sudo stays unlocked in that terminal for a while. Five minutes is enough for most work.',
      risk: `A broken sudoers file can lock everyone out of sudo, so check it before installing it.${rs ? ' This release uses sudo-rs. It logs to the journal and does not support the logfile option.' : ''}`,
      steps: [{ code: sh`echo 'Defaults timestamp_timeout=5' > /tmp/sudo-timeout
sudo visudo -cf /tmp/sudo-timeout && sudo install -m 0440 -o root -g root /tmp/sudo-timeout /etc/sudoers.d/90-timeout
rm /tmp/sudo-timeout` }],
      verify: { code: 'sudo visudo -c', expect: 'Every file is reported as OK.' },
      undo: 'sudo rm /etc/sudoers.d/90-timeout',
      source: rs ? { label: 'Ubuntu: sudo-rs differences', url: 'https://documentation.ubuntu.com/server/reference/other-tools/sudo-rs' } : { label: 'sudoers manual', url: 'https://www.sudo.ws/docs/man/sudoers.man/' },
    },
    {
      id: 'users-root-lock', title: 'Lock the root password', priority: 'important',
      why: 'With no usable root password, all admin work goes through named accounts and sudo.',
      risk: 'Some recovery modes ask for the root password. Make sure sudo works, and that you can start the server from rescue media, before you do this.',
      steps: [{ code: 'sudo -v && sudo passwd -l root' }],
      verify: { code: 'sudo passwd -S root', expect: 'The second word is L or LK, which means locked.' },
      undo: 'sudo passwd root',
    },
    {
      id: 'users-unused', title: 'Disable accounts nobody uses', priority: 'important',
      why: 'Locking a password alone is not enough, because SSH keys keep working. Setting an expiry date closes every way in.',
      steps: [
        { text: 'List accounts that can open a shell.', code: sh`getent passwd | grep -vE '(nologin|false|sync|shutdown|halt)$'` },
        { text: 'Turn one off without deleting its files.', code: 'sudo usermod --lock --expiredate 1 olduser' },
      ],
      verify: { code: 'sudo chage -l olduser', expect: '"Account expires" shows a date in 1970.' },
      undo: "sudo usermod --unlock --expiredate '' olduser",
    },
    {
      id: 'users-umask', title: 'Keep new files private by default', priority: 'extra',
      why: 'New files are often readable by everyone on the system. A umask of 027 keeps them to you and your group.',
      risk: 'Files that a web server or another user must read may need their permissions set by hand. This affects login shells, not system services.',
      steps: [{ code: write('/etc/profile.d/90-umask.sh', 'umask 027') }],
      verify: { code: 'bash -lc umask', expect: '0027' },
      undo: 'sudo rm /etc/profile.d/90-umask.sh',
    },
    {
      id: 'users-idle', title: 'Log out idle shells', priority: 'extra',
      why: 'A forgotten terminal is an open door. This closes a shell after 15 minutes at an empty prompt.',
      risk: 'It does not interrupt a running command, but it will close a prompt left waiting. Use tmux for long work.',
      steps: [{ code: write('/etc/profile.d/90-idle.sh', sh`case $- in
  *i*) [ -z "$TMOUT" ] && TMOUT=900 && readonly TMOUT && export TMOUT ;;
esac`) }],
      verify: { code: "bash -lic 'echo $TMOUT'", expect: '900' },
      undo: 'sudo rm /etc/profile.d/90-idle.sh',
    },
  ];
}
