import type { Check, Sys } from '../types.ts';
import { arch, el8, install, sh, sshUnit, write } from '../shell.ts';

export function logging(s: Sys): Check[] {
  const list: Check[] = [
    {
      id: 'log-keep', title: 'Keep logs after a restart', priority: 'important',
      why: 'Some systems keep the journal only in memory, so a restart erases it. After a break-in, that is the evidence you need.',
      steps: [{ code: `sudo mkdir -p /etc/systemd/journald.conf.d /var/log/journal\n${write('/etc/systemd/journald.conf.d/50-keep.conf', '[Journal]\nStorage=persistent\nSystemMaxUse=1G\nMaxRetentionSec=3month')}\nsudo systemctl restart systemd-journald\nsudo journalctl --flush` }],
      verify: { code: 'journalctl --list-boots\nls /var/log/journal', expect: 'One folder with a long name. After the next restart, more than one boot in the list.' },
      undo: 'sudo rm /etc/systemd/journald.conf.d/50-keep.conf\nsudo systemctl restart systemd-journald',
      source: { label: 'journald.conf manual', url: 'https://www.freedesktop.org/software/systemd/man/latest/journald.conf.html' },
    },
    {
      id: 'log-read', title: 'Know how to read login activity', priority: 'important',
      why: 'Logs only help if someone looks at them. These commands work whether or not your system still writes text files in /var/log.',
      steps: [
        { text: 'Failed SSH logins today.', code: `sudo journalctl -u ${sshUnit(s)} -g 'Failed|Invalid user' --since today` },
        { text: 'Successful SSH logins this week.', code: `sudo journalctl -u ${sshUnit(s)} -g Accepted --since '7 days ago'` },
        { text: 'Commands run with sudo.', code: "sudo journalctl _COMM=sudo -g COMMAND --since '7 days ago'" },
      ],
      verify: { code: `sudo journalctl -u ${sshUnit(s)} -g Accepted -n 5`, expect: 'Your own recent logins. Look closely at any you do not recognise.' },
    },
  ];
  if (!arch(s)) {
    const old = el8(s);
    list.push({
      id: 'log-remote', title: 'Send a copy to another server', priority: 'extra',
      why: 'An attacker with root can delete local logs. A copy that has already left the server is safe from them.',
      risk: 'Logs can hold private details, so this example encrypts them on the way. You need a log server that accepts syslog over TLS, and the certificate that signed its identity.',
      steps: [
        { code: install(s, old ? 'rsyslog rsyslog-gnutls' : 'rsyslog rsyslog-openssl') },
        { text: 'Copy the log server’s CA certificate to /etc/rsyslog-ca.pem, then replace logs.example.com.', code: write('/etc/rsyslog.d/90-remote.conf', sh`global(DefaultNetstreamDriverCAFile="/etc/rsyslog-ca.pem")
action(type="omfwd" target="logs.example.com" port="6514" protocol="tcp"
       StreamDriver="${old ? 'gtls' : 'ossl'}" StreamDriverMode="1"
       StreamDriverAuthMode="x509/name" StreamDriverPermittedPeers="logs.example.com"
       queue.type="LinkedList" queue.filename="remote" queue.maxDiskSpace="1g"
       queue.saveOnShutdown="on" action.resumeRetryCount="-1")`) },
        { code: 'sudo rsyslogd -N1 && sudo systemctl restart rsyslog' },
      ],
      verify: { code: 'logger "test from $(hostname)"', expect: 'The message appears on your log server.' },
      undo: 'sudo rm /etc/rsyslog.d/90-remote.conf\nsudo systemctl restart rsyslog',
      source: { label: 'rsyslog: TLS documentation', url: 'https://www.rsyslog.com/doc/' },
    });
  }
  return list;
}
