import type { Check, Sys } from '../types.ts';
import { deb, el, fedora, install, sh, write } from '../shell.ts';

function setup(s: Sys) {
  if (!el(s)) return install(s, deb(s) ? 'fail2ban python3-systemd' : 'fail2ban python-systemd');
  if (fedora(s)) return 'sudo dnf install -y fail2ban';
  const epel = s.distro === 'rhel'
    ? sh`sudo subscription-manager repos --enable codeready-builder-for-rhel-${s.major}-$(arch)-rpms
sudo dnf install -y https://dl.fedoraproject.org/pub/epel/epel-release-latest-${s.major}.noarch.rpm`
    : s.distro === 'oracle' ? `sudo dnf install -y oracle-epel-release-el${s.major}`
    : 'sudo dnf install -y epel-release';
  return `${epel}\nsudo dnf install -y fail2ban`;
}

export function fail2ban(s: Sys): Check[] {
  return [
    {
      id: 'f2b-ssh', title: 'Ban addresses that keep failing to log in', priority: 'important',
      why: 'Fail2Ban watches the logs and blocks an address after repeated failures. Repeat offenders are blocked for longer each time. It matters most if you must keep SSH passwords on.',
      risk: 'You can ban yourself. Put your own fixed address or VPN range in ignoreip.',
      steps: [
        { text: el(s) && !fedora(s) ? 'Fail2Ban comes from the EPEL repository.' : undefined, code: setup(s) },
        { code: write('/etc/fail2ban/jail.d/sshd.local', sh`[sshd]
enabled = true
backend = systemd
maxretry = 5
findtime = 10m
bantime = 1h
bantime.increment = true
ignoreip = 127.0.0.1/8 ::1 203.0.113.0/24`) },
        { code: 'sudo fail2ban-client -t && sudo systemctl enable fail2ban && sudo systemctl restart fail2ban' },
      ],
      verify: { code: 'sudo fail2ban-client status sshd', expect: 'A status report that lists failed and banned addresses.' },
      undo: 'sudo systemctl disable --now fail2ban\nsudo rm /etc/fail2ban/jail.d/sshd.local',
      source: { label: 'Fail2Ban project', url: 'https://github.com/fail2ban/fail2ban' },
    },
    {
      id: 'f2b-unban', title: 'Know how to unban someone', priority: 'extra',
      why: 'Sooner or later a colleague will be blocked. Keep this command at hand before that happens.',
      steps: [{ text: 'Replace the example with the blocked address.', code: 'sudo fail2ban-client set sshd unbanip 203.0.113.7' }],
      verify: { code: 'sudo fail2ban-client status sshd', expect: 'The address is no longer in the banned list.' },
    },
    {
      id: 'f2b-nginx', title: 'Protect password pages in nginx', priority: 'extra',
      why: 'Pages behind nginx basic authentication can be guessed at too. This bans addresses that keep failing there. Skip it if you do not run nginx.',
      risk: 'Behind a proxy or CDN, nginx may log the proxy’s address, and you would ban all your visitors. Set up real client addresses in nginx first.',
      steps: [{ code: write('/etc/fail2ban/jail.d/nginx.local', sh`[nginx-http-auth]
enabled = true
backend = auto
logpath = /var/log/nginx/error.log
maxretry = 5`) }, { code: 'sudo fail2ban-client -t && sudo systemctl restart fail2ban' }],
      verify: { code: 'sudo fail2ban-client status nginx-http-auth', expect: 'A status report for the jail.' },
      undo: 'sudo rm /etc/fail2ban/jail.d/nginx.local\nsudo systemctl restart fail2ban',
    },
  ];
}
