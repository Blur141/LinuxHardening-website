import type { Check, Sys } from '../types.ts';
import { deb, sh } from '../shell.ts';

export function cron(s: Sys): Check[] {
  const own = deb(s) ? { cron: 'crontab', at: 'daemon', m: '640' } : { cron: 'root', at: 'root', m: '600' };
  const spool = deb(s) ? '/var/spool/cron/crontabs' : '/var/spool/cron';
  return [
    {
      id: 'cron-review', title: 'Review every scheduled job', priority: 'important',
      why: 'A scheduled job is a favourite way to get back in after being removed. Look at timers too, not only cron.',
      steps: [
        { text: 'Jobs that belong to the system.', code: 'sudo ls -la /etc/cron.d /etc/cron.hourly /etc/cron.daily /etc/cron.weekly /etc/cron.monthly\nsudo cat /etc/crontab' },
        { text: 'Jobs that belong to users.', code: `sudo grep -rn . ${spool}` },
        { text: 'systemd timers.', code: 'systemctl list-timers --all' },
      ],
      verify: { code: `sudo ls -la ${spool}`, expect: 'Only users you expect to have jobs. An error means cron is not installed.' },
    },
    {
      id: 'cron-allow', title: 'Choose who can schedule jobs', priority: 'extra',
      why: 'Once this list exists, only the people on it can use crontab. Root always can.',
      risk: `Jobs that already exist keep running, so review them first. ${deb(s) ? 'The group must be crontab here, or listed users will be refused too.' : 'Add every person who needs their own jobs.'}`,
      steps: [{ code: sh`printf 'root\nyou\n' | sudo tee /etc/cron.allow
sudo chown root:${own.cron} /etc/cron.allow
sudo chmod ${own.m} /etc/cron.allow` },
        { text: 'If the at command is installed, do the same for it.', code: sh`echo root | sudo tee /etc/at.allow
sudo chown root:${own.at} /etc/at.allow
sudo chmod ${own.m} /etc/at.allow` }],
      verify: { code: 'crontab -l', expect: 'As a listed user, your jobs or "no crontab". As anyone else, "not allowed".' },
      undo: 'sudo rm /etc/cron.allow /etc/at.allow',
      source: { label: 'crontab manual', url: 'https://man7.org/linux/man-pages/man1/crontab.1.html' },
    },
    {
      id: 'cron-perms', title: 'Keep scheduled jobs private', priority: 'extra',
      why: 'Job files sometimes hold passwords or show attackers which scripts run as root. Only root needs to read them.',
      steps: [{ code: 'sudo chmod 600 /etc/crontab\nsudo chmod 700 /etc/cron.d /etc/cron.hourly /etc/cron.daily /etc/cron.weekly /etc/cron.monthly' }],
      verify: { code: "sudo stat -c '%a %n' /etc/crontab /etc/cron.d", expect: '600 and 700.' },
      undo: 'sudo chmod 644 /etc/crontab\nsudo chmod 755 /etc/cron.d /etc/cron.hourly /etc/cron.daily /etc/cron.weekly /etc/cron.monthly',
    },
  ];
}
