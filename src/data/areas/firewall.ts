import type { Check, Sys } from '../types.ts';
import { arch, deb, fedora, install, sh, write } from '../shell.ts';

export function firewall(s: Sys): Check[] {
  if (arch(s)) return [{
    id: 'fw-on', title: 'Turn on a firewall that blocks by default', priority: 'first',
    why: 'Arch starts with no firewall. This one drops every new incoming connection except SSH and the network messages that IPv4 and IPv6 need to work.',
    risk: 'This replaces your current rules. Docker and libvirt add their own, so restart them afterwards. If SSH is on another port, change 22 first.',
    steps: [
      { code: install(s, 'nftables') + '\nsudo cp -n /etc/nftables.conf /etc/nftables.conf.orig' },
      { code: write('/etc/nftables.conf', sh`#!/usr/bin/nft -f
flush ruleset

table inet filter {
  chain input {
    type filter hook input priority filter; policy drop;
    ct state invalid drop
    ct state established,related accept
    iif lo accept
    meta l4proto { icmp, ipv6-icmp } accept
    udp dport 546 ip6 saddr fe80::/10 accept
    tcp dport 22 accept
    # tcp dport { 80, 443 } accept
  }
  chain forward {
    type filter hook forward priority filter; policy drop;
  }
}`) },
      { text: 'Check the file, then load it now and at every start.', code: 'sudo nft -c -f /etc/nftables.conf && sudo systemctl enable --now nftables && sudo systemctl restart nftables' },
    ],
    verify: { code: 'sudo nft list chain inet filter input', expect: '"policy drop" and your SSH rule.' },
    undo: 'sudo cp /etc/nftables.conf.orig /etc/nftables.conf\nsudo systemctl restart nftables',
    source: { label: 'ArchWiki: nftables', url: 'https://wiki.archlinux.org/title/Nftables' },
  }];

  if (deb(s)) return [
    {
      id: 'fw-on', title: 'Turn on a firewall that blocks by default', priority: 'first',
      why: 'A program can open a port without you noticing. With this on, nothing is reachable from outside until you allow it.',
      risk: 'The SSH rule must come before enable, as shown, or you will be locked out. If SSH is on another port, allow that one too.',
      steps: [
        { code: install(s, 'ufw') },
        { code: 'sudo ufw allow 22/tcp\nsudo ufw default deny incoming\nsudo ufw default allow outgoing\nsudo ufw enable' },
        { text: 'Open only what you run. For a web server:', code: 'sudo ufw allow 80,443/tcp' },
      ],
      verify: { code: 'sudo ufw status verbose', expect: '"Status: active" and "deny (incoming)".' },
      undo: 'sudo ufw disable', source: { label: 'Ubuntu Server: Firewall', url: 'https://documentation.ubuntu.com/server/how-to/security/firewalls/' },
    },
    {
      id: 'fw-ssh-limit', title: 'Slow down repeated SSH connections', priority: 'important',
      why: 'The limit rule blocks an address that opens six or more connections within 30 seconds. Normal use rarely reaches that.',
      risk: 'Tools that open many SSH connections, such as Ansible or some backup scripts, can hit this limit.',
      steps: [{ code: 'sudo ufw limit 22/tcp' }],
      verify: { code: 'sudo ufw status | grep 22/tcp', expect: 'LIMIT instead of ALLOW.' },
      undo: 'sudo ufw allow 22/tcp', source: { label: 'ufw manual', url: 'https://manpages.ubuntu.com/manpages/noble/en/man8/ufw.8.html' },
    },
    {
      id: 'fw-ssh-source', title: 'Accept SSH only from your own network', priority: 'extra',
      why: 'If you always connect from an office or a VPN, nobody else needs to reach SSH at all. This is stronger than any login limit.',
      risk: 'If your address changes, you lose access. Use this only with a fixed address or VPN range, and know how to reach the server console.',
      steps: [{ text: 'Replace the example range with yours.', code: "sudo ufw insert 1 allow from 203.0.113.0/24 to any port 22 proto tcp" }, { text: 'Connect again from that network, then remove the open rule.', code: 'sudo ufw delete allow 22/tcp\nsudo ufw delete limit 22/tcp' }],
      verify: { code: 'sudo ufw status numbered', expect: 'The only rule for port 22 names your range.' },
      undo: 'sudo ufw allow 22/tcp\nsudo ufw delete allow from 203.0.113.0/24 to any port 22 proto tcp',
    },
    {
      id: 'fw-docker', title: 'Check that Docker is not bypassing it', priority: 'important',
      why: 'Ports published by Docker skip ufw. A database started with -p 5432:5432 is open to the internet even when ufw says it is blocked.',
      steps: [{ text: 'List published ports. 0.0.0.0 or [::] means everyone can reach it.', code: "sudo docker ps --format '{{.Names}}: {{.Ports}}'" }, { text: 'Publish private services on this machine only.', code: 'docker run -p 127.0.0.1:5432:5432 postgres' }],
      verify: { code: "sudo docker ps --format '{{.Ports}}' | grep -E '0\\.0\\.0\\.0|\\[::\\]'", expect: 'Only services you meant to make public.' },
      source: { label: 'Docker: Packet filtering and firewalls', url: 'https://docs.docker.com/engine/network/packet-filtering-firewalls/' },
    },
  ];

  return [
    {
      id: 'fw-on', title: 'Turn on the firewall', priority: 'first',
      why: 'A program can open a port without you noticing. With firewalld on, only the services in your zone can be reached from outside.',
      risk: fedora(s)
        ? 'Fedora Workstation’s default zone leaves ports 1025 to 65535 open. On a server or a laptop you travel with, use the public zone as shown.'
        : 'The default public zone allows SSH on port 22. If you moved SSH, add that port before you continue.',
      steps: [
        { code: 'sudo dnf install -y firewalld\nsudo systemctl enable --now firewalld' },
        ...(fedora(s) ? [{ text: 'Use the stricter public zone.', code: 'sudo firewall-cmd --permanent --zone=public --add-service=ssh\nsudo firewall-cmd --reload\nsudo firewall-cmd --set-default-zone=public' }] : []),
        { text: 'Open only what you run. For a web server:', code: 'sudo firewall-cmd --permanent --add-service=http --add-service=https\nsudo firewall-cmd --reload' },
      ],
      verify: { code: 'sudo firewall-cmd --state\nsudo firewall-cmd --list-all', expect: '"running", and a list of services you recognise.' },
      undo: 'sudo systemctl disable --now firewalld',
      source: { label: 'firewalld documentation', url: 'https://firewalld.org/documentation/' },
    },
    {
      id: 'fw-close', title: 'Close services you do not use', priority: 'important',
      why: 'The default zone can also allow Cockpit, a web admin page on port 9090. If you do not use it, close it.',
      steps: [{ text: 'See what is open, then remove what you do not need.', code: 'sudo firewall-cmd --list-services\nsudo firewall-cmd --permanent --remove-service=cockpit\nsudo firewall-cmd --reload' }],
      risk: 'Leave dhcpv6-client in place unless you know your network does not use it. Some servers get their IPv6 address through it.',
      verify: { code: 'sudo firewall-cmd --list-services', expect: 'cockpit is gone and ssh is still there.' },
      undo: 'sudo firewall-cmd --permanent --add-service=cockpit\nsudo firewall-cmd --reload',
    },
    {
      id: 'fw-ssh-source', title: 'Accept SSH only from your own network', priority: 'extra',
      why: 'If you always connect from an office or a VPN, nobody else needs to reach SSH at all. This is stronger than any login limit.',
      risk: 'If your address changes, you lose access. Use this only with a fixed address or VPN range, and know how to reach the server console.',
      steps: [
        { text: 'Replace the example range with yours.', code: `sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="203.0.113.0/24" service name="ssh" accept'\nsudo firewall-cmd --reload` },
        { text: 'Connect again from that network, then remove the open rule.', code: 'sudo firewall-cmd --permanent --remove-service=ssh\nsudo firewall-cmd --reload' },
      ],
      verify: { code: 'sudo firewall-cmd --list-all', expect: 'ssh is missing from "services" and your rule is under "rich rules".' },
      undo: `sudo firewall-cmd --permanent --add-service=ssh\nsudo firewall-cmd --permanent --remove-rich-rule='rule family="ipv4" source address="203.0.113.0/24" service name="ssh" accept'\nsudo firewall-cmd --reload`,
    },
  ];
}
