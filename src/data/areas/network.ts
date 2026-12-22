import type { Check, Sys } from '../types.ts';
import { arch, fedora, ubuntu, sh, write } from '../shell.ts';

export function network(s: Sys): Check[] {
  const list: Check[] = [
    {
      id: 'net-listen', title: 'See what is listening, and turn off the rest', priority: 'first',
      why: 'A service that is not running cannot be attacked. Most servers run at least one that nobody asked for.',
      steps: [
        { text: 'List open ports and the program behind each. 127.0.0.1 and [::1] can only be reached from this machine.', code: 'sudo ss -tulpn' },
        { text: 'Turn off what you do not need. These two are common on servers that never print or browse the local network.', code: 'sudo systemctl disable --now cups.socket cups.service\nsudo systemctl disable --now avahi-daemon.socket avahi-daemon.service' },
      ],
      risk: 'An error that a unit does not exist only means it is not installed. Look up any name you do not know before turning it off.',
      verify: { code: 'sudo ss -tulpn', expect: 'Every line is something you can name.' },
      undo: 'sudo systemctl enable --now avahi-daemon.service',
    },
    {
      id: 'net-local', title: 'Keep databases off the public network', priority: 'first',
      why: 'Databases and caches open to the internet are found by scanners within hours. Most only need to talk to programs on the same machine.',
      steps: [
        { text: 'Look for database ports that listen on every address.', code: sh`sudo ss -tlnp | grep -E '(0\.0\.0\.0|\*|\[::\]):(3306|5432|6379|27017|9200|11211)'` },
        { text: 'If one appears, set its address to 127.0.0.1 in its own config, then restart it. The setting is bind-address in MySQL, listen_addresses in PostgreSQL and bind in Redis.' },
      ],
      verify: { code: sh`sudo ss -tlnp | grep -E ':(3306|5432|6379|27017|9200|11211)'`, expect: 'No output, or only 127.0.0.1 and [::1].' },
    },
  ];
  if (ubuntu(s) || fedora(s) || arch(s)) list.push({
    id: 'net-dns', title: 'Encrypt DNS lookups', priority: 'extra',
    why: 'Plain DNS shows every name you look up to the networks in between, and lets them change the answer. DNS over TLS stops both.',
    risk: 'Names that exist only on your office, VPN or cloud network may stop resolving, because lookups now go to public servers. Skip this if you rely on internal names.',
    steps: [{ code: `${arch(s) ? 'sudo systemctl enable --now systemd-resolved\nsudo ln -sf ../run/systemd/resolve/stub-resolv.conf /etc/resolv.conf\n' : ''}sudo mkdir -p /etc/systemd/resolved.conf.d\n${write('/etc/systemd/resolved.conf.d/50-dot.conf', '[Resolve]\nDNS=1.1.1.1#cloudflare-dns.com 9.9.9.9#dns.quad9.net\nDNSOverTLS=yes\nDomains=~.')}\nsudo systemctl restart systemd-resolved` }],
    verify: { code: 'resolvectl query example.com', expect: 'An answer, with a line saying the data came through an encrypted transport.' },
    undo: 'sudo rm /etc/systemd/resolved.conf.d/50-dot.conf\nsudo systemctl restart systemd-resolved',
    source: { label: 'resolved.conf manual', url: 'https://www.freedesktop.org/software/systemd/man/latest/resolved.conf.html' },
  });
  return list;
}
