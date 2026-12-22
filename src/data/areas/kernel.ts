import type { Check, Sys } from '../types.ts';
import { sh, write } from '../shell.ts';

const src = { label: 'Kernel documentation: sysctl', url: 'https://docs.kernel.org/admin-guide/sysctl/index.html' };

// eslint-disable-next-line @typescript-eslint/no-unused-vars
export function kernel(_s: Sys): Check[] {
  return [
    {
      id: 'kernel-net', title: 'Ignore network messages that change routing', priority: 'important',
      why: 'These settings refuse packets that try to redirect your traffic, choose their own route or fake their sender.',
      risk: 'Servers with several network links, or some VPNs, can lose traffic with rp_filter = 1. Use 2 on those.',
      steps: [{ code: write('/etc/sysctl.d/99-hardening-net.conf', sh`net.ipv4.conf.all.accept_redirects = 0
net.ipv4.conf.default.accept_redirects = 0
net.ipv6.conf.all.accept_redirects = 0
net.ipv6.conf.default.accept_redirects = 0
net.ipv4.conf.all.secure_redirects = 0
net.ipv4.conf.default.secure_redirects = 0
net.ipv4.conf.all.send_redirects = 0
net.ipv4.conf.default.send_redirects = 0
net.ipv4.conf.all.accept_source_route = 0
net.ipv4.conf.default.accept_source_route = 0
net.ipv6.conf.all.accept_source_route = 0
net.ipv6.conf.default.accept_source_route = 0
net.ipv4.conf.all.rp_filter = 1
net.ipv4.conf.default.rp_filter = 1
net.ipv4.tcp_syncookies = 1
net.ipv4.icmp_echo_ignore_broadcasts = 1`) + '\nsudo sysctl --system' }],
      verify: { code: 'sysctl net.ipv4.conf.all.accept_redirects net.ipv4.conf.all.rp_filter net.ipv4.tcp_syncookies', expect: '0, 1 and 1.' },
      undo: 'sudo rm /etc/sysctl.d/99-hardening-net.conf\nsudo systemctl reboot',
      source: { label: 'Kernel documentation: IP sysctl', url: 'https://docs.kernel.org/networking/ip-sysctl.html' },
    },
    {
      id: 'kernel-memory', title: 'Hide kernel details from ordinary users', priority: 'important',
      why: 'Attackers who already have an account look for kernel addresses and logs to build an attack that makes them root. These settings hide them.',
      risk: 'Debuggers can then attach only to programs they started. Some monitoring tools that load BPF programs will need root.',
      steps: [{ code: write('/etc/sysctl.d/99-hardening-kernel.conf', sh`kernel.randomize_va_space = 2
kernel.kptr_restrict = 2
kernel.dmesg_restrict = 1
kernel.yama.ptrace_scope = 1
kernel.unprivileged_bpf_disabled = 1
net.core.bpf_jit_harden = 2
fs.suid_dumpable = 0
fs.protected_symlinks = 1
fs.protected_hardlinks = 1`) + '\nsudo sysctl --system' }],
      verify: { code: 'sysctl kernel.kptr_restrict kernel.dmesg_restrict kernel.yama.ptrace_scope', expect: '2, 1 and 1.' },
      undo: 'sudo rm /etc/sysctl.d/99-hardening-kernel.conf\nsudo systemctl reboot', source: src,
    },
    {
      id: 'kernel-forward', title: 'Check that the server is not acting as a router', priority: 'extra',
      why: 'A normal server should not pass traffic between networks. If forwarding is on and you did not expect it, find out why.',
      risk: 'Do not turn this off on machines that run Docker, Podman, Kubernetes, virtual machines or a VPN server. They need it, and their networking will stop.',
      steps: [{ code: 'sysctl net.ipv4.ip_forward net.ipv6.conf.all.forwarding' }, { text: 'If nothing on the server needs it:', code: write('/etc/sysctl.d/99-no-forward.conf', 'net.ipv4.ip_forward = 0\nnet.ipv6.conf.all.forwarding = 0') + '\nsudo sysctl --system' }],
      verify: { code: 'sysctl net.ipv4.ip_forward', expect: 'net.ipv4.ip_forward = 0' },
      undo: 'sudo rm /etc/sysctl.d/99-no-forward.conf\nsudo systemctl reboot',
    },
    {
      id: 'kernel-modules', title: 'Block network protocols you will never use', priority: 'extra',
      why: 'Linux loads rare network protocols on demand, and several have had serious holes. Blocking them removes code that almost no server needs.',
      risk: 'SCTP is used by some telecom software, and TIPC and RDS by some clusters. Take a line out if you use it.',
      steps: [{ code: write('/etc/modprobe.d/90-unused-net.conf', 'install dccp /bin/false\ninstall sctp /bin/false\ninstall rds /bin/false\ninstall tipc /bin/false') }],
      verify: { code: 'sudo modprobe -n -v sctp', expect: 'install /bin/false' },
      undo: 'sudo rm /etc/modprobe.d/90-unused-net.conf',
    },
  ];
}
