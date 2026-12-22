import type { Family, Sys } from './types.ts';

interface Distro {
  id: string;
  name: string;
  family: Family;
  versions: { v: string; label?: string; support: string; notes: string[] }[];
}

const el10 = [
  'SSH reads /etc/ssh/sshd_config.d before the rest of its config, so small files there win.',
  'Encryption settings come from the system-wide crypto policy, not from sshd_config.',
];
const el9 = el10;
const el8 = [
  'SSH here is older (OpenSSH 8.0) and does not read /etc/ssh/sshd_config.d. Settings go at the top of sshd_config instead.',
  'Encryption settings come from the system-wide crypto policy, not from sshd_config.',
];

/** Support dates last checked in December 2026. */
export const distros: Distro[] = [
  {
    id: 'ubuntu', name: 'Ubuntu', family: 'debian',
    versions: [
      { v: '26.04', label: '26.04 LTS', support: 'Standard support until May 2031', notes: [
        'sudo is now sudo-rs, a rewrite that does not support every old option. Its logfile setting is one that is missing.',
        'Time sync already uses chrony with authenticated servers.',
        'SSH is started by ssh.socket, so changing its port needs an extra step.',
      ] },
      { v: '24.04', label: '24.04 LTS', support: 'Standard support until May 2029', notes: [
        'SSH is started by ssh.socket, so changing its port needs an extra step.',
        'The SSH service is called ssh, not sshd.',
        'Cloud images can turn SSH passwords back on in /etc/ssh/sshd_config.d. Files here start with 00 so they win.',
      ] },
      { v: '22.04', label: '22.04 LTS', support: 'Standard support ends in 2027', notes: [
        'Standard support ends in 2027, so plan the move to a newer LTS.',
        'The SSH service is called ssh, not sshd.',
        'Cloud images can turn SSH passwords back on in /etc/ssh/sshd_config.d. Files here start with 00 so they win.',
      ] },
    ],
  },
  {
    id: 'debian', name: 'Debian', family: 'debian',
    versions: [
      { v: '13', support: 'Security support until August 2028, then LTS until June 2030', notes: [
        '/etc/sysctl.conf is no longer read. Kernel settings must go in /etc/sysctl.d.',
        '/tmp is now kept in memory by default.',
        'The last and lastlog commands are gone. This guide uses the journal instead.',
      ] },
      { v: '12', support: 'LTS support until June 2028', notes: [
        'Regular security support ended in July 2026. The LTS team now provides updates.',
        'rsyslog is not installed by default, so /var/log/auth.log may not exist. Logs are in the journal.',
      ] },
    ],
  },
  { id: 'rhel', name: 'RHEL', family: 'rhel', versions: [
    { v: '10', support: 'Maintenance support until May 2035', notes: el10 },
    { v: '9', support: 'Maintenance support until May 2032', notes: el9 },
    { v: '8', support: 'Maintenance support until May 2029', notes: el8 },
  ] },
  { id: 'rocky', name: 'Rocky Linux', family: 'rhel', versions: [
    { v: '10', support: 'Security support until May 2035', notes: el10 },
    { v: '9', support: 'Security support until May 2032', notes: el9 },
    { v: '8', support: 'Security support until 2029', notes: el8 },
  ] },
  { id: 'alma', name: 'AlmaLinux', family: 'rhel', versions: [
    { v: '10', support: 'Security support until 2035', notes: el10 },
    { v: '9', support: 'Security support until 2032', notes: el9 },
    { v: '8', support: 'Security support until 2029', notes: el8 },
  ] },
  { id: 'oracle', name: 'Oracle Linux', family: 'rhel', versions: [
    { v: '10', support: 'Premier support until June 2035', notes: el10 },
    { v: '9', support: 'Premier support until June 2032', notes: el9 },
    { v: '8', support: 'Premier support until July 2029', notes: el8 },
  ] },
  { id: 'fedora', name: 'Fedora', family: 'rhel', versions: [
    { v: '45', support: 'Supported until about December 2027', notes: [
      'Each Fedora release is supported for about 13 months, so plan to upgrade every year.',
      'Fedora Workstation opens ports 1025 to 65535 in its default firewall zone. Fedora Server does not.',
    ] },
    { v: '44', support: 'Supported until about June 2027', notes: [
      'Each Fedora release is supported for about 13 months, so plan to upgrade every year.',
      'Fedora Workstation opens ports 1025 to 65535 in its default firewall zone. Fedora Server does not.',
    ] },
  ] },
  { id: 'arch', name: 'Arch Linux', family: 'arch', versions: [
    { v: 'rolling', support: 'Rolling release, always current', notes: [
      'Nothing is protected by default: no firewall, no AppArmor and no automatic updates.',
      'Some tools, such as AIDE and rsyslog, are not in the official repositories, so those checks are left out.',
    ] },
  ] },
];

export const systems: Sys[] = distros.flatMap((d) =>
  d.versions.map((x) => ({
    distro: d.id,
    distroName: d.name,
    family: d.family,
    version: x.v,
    slug: x.v.replace('.', '-'),
    major: parseInt(x.v, 10) || 0,
    name: d.id === 'arch' ? 'Arch Linux' : `${d.name} ${x.label ?? x.v}`,
    support: x.support,
    notes: x.notes,
  })),
);

export const findSystem = (distro: string, slug: string) =>
  systems.find((s) => s.distro === distro && s.slug === slug);
export const href = (s: Sys, area?: string, check?: string) =>
  `/${s.distro}/${s.slug}${area ? `/${area}` : ''}${check ? `#${check}` : ''}`;
