import type { Check, Sys } from '../types.ts';
import { arch, deb, install, sh, write } from '../shell.ts';

export function audit(s: Sys): Check[] {
  const src = { label: 'auditctl manual', url: 'https://man7.org/linux/man-pages/man8/auditctl.8.html' };
  const reload = arch(s) ? 'sudo pkill -HUP -x auditd' : 'sudo service auditd reload';
  return [
    {
      id: 'audit-on', title: 'Install the audit service', priority: 'important',
      why: 'Normal logs show what programs chose to report. Audit records what happened, such as who changed a file, even if the program said nothing.',
      steps: [{ code: `${install(s, deb(s) ? 'auditd' : 'audit')}\nsudo systemctl enable --now auditd${arch(s) ? ' audit-rules' : ''}` }],
      risk: arch(s) ? undefined : 'Do not use systemctl to restart auditd. The service refuses it on many systems. Use the service command, as shown in this area.',
      verify: { code: 'sudo auditctl -s', expect: '"enabled 1" and a pid that is not 0.' },
      undo: 'sudo systemctl disable auditd', source: { label: 'Red Hat: Auditing the system', url: 'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/security_hardening/auditing-the-system_security-hardening' },
    },
    {
      id: 'audit-files', title: 'Record changes to accounts and logins', priority: 'important',
      why: 'Someone who breaks in usually adds a user, a key or a sudo rule. These rules record every change to those files, and who made it.',
      steps: [{ code: write('/etc/audit/rules.d/50-identity.rules', sh`-w /etc/passwd -p wa -k identity
-w /etc/shadow -p wa -k identity
-w /etc/group -p wa -k identity
-w /etc/gshadow -p wa -k identity
-w /etc/sudoers -p wa -k sudo-rules
-w /etc/sudoers.d/ -p wa -k sudo-rules
-w /etc/ssh/ -p wa -k ssh-config
-w /etc/pam.d/ -p wa -k pam`) + '\nsudo augenrules --load' }],
      verify: { code: 'sudo auditctl -l\nsudo ausearch -k identity -i', expect: 'Your rules, then any changes recorded so far.' },
      undo: 'sudo rm /etc/audit/rules.d/50-identity.rules\nsudo augenrules --load', source: src,
    },
    {
      id: 'audit-root', title: 'Record programs that become root', priority: 'extra',
      why: 'This records when a logged-in person’s program runs with root rights through sudo or a similar tool, and when a kernel module is loaded.',
      risk: 'Busy servers can write a lot of records. Watch the size of /var/log/audit for the first few days.',
      steps: [{ code: write('/etc/audit/rules.d/60-root.rules', sh`-a always,exit -F arch=b64 -S execve -C uid!=euid -F euid=0 -k became-root
-a always,exit -F arch=b32 -S execve -C uid!=euid -F euid=0 -k became-root
-a always,exit -F arch=b64 -S init_module,finit_module,delete_module -k modules`) + '\nsudo augenrules --load' }],
      verify: { code: 'sudo ausearch -k became-root -i | tail -20', expect: 'The sudo commands you just ran.' },
      undo: 'sudo rm /etc/audit/rules.d/60-root.rules\nsudo augenrules --load', source: src,
    },
    {
      id: 'audit-size', title: 'Stop audit logs from filling the disk', priority: 'important',
      why: 'This keeps ten files of 50 MB and removes the oldest. That is about 500 MB in total.',
      risk: 'If a rule you follow says logs must never be deleted, send them to another server instead of rotating them.',
      steps: [{ code: sh`sudo cp -n /etc/audit/auditd.conf /etc/audit/auditd.conf.orig
sudo sed -i -e 's/^max_log_file = .*/max_log_file = 50/' -e 's/^num_logs = .*/num_logs = 10/' -e 's/^max_log_file_action = .*/max_log_file_action = ROTATE/' /etc/audit/auditd.conf
${reload}` }],
      verify: { code: "sudo grep -E '^(max_log_file|num_logs|max_log_file_action) ' /etc/audit/auditd.conf", expect: '50, 10 and ROTATE.' },
      undo: `sudo cp /etc/audit/auditd.conf.orig /etc/audit/auditd.conf\n${reload}`,
    },
    {
      id: 'audit-lock', title: 'Lock the audit rules', priority: 'extra',
      why: 'Once locked, the rules cannot be changed without a restart, even by root. An attacker cannot quietly switch recording off.',
      risk: 'Do this last. After it loads, every rule change needs a restart. The file name must sort after all your other rule files.',
      steps: [{ code: "echo '-e 2' | sudo tee /etc/audit/rules.d/99-finalize.rules\nsudo augenrules --load" }],
      verify: { code: 'sudo auditctl -s | grep enabled', expect: 'enabled 2' },
      undo: 'sudo rm /etc/audit/rules.d/99-finalize.rules\nsudo systemctl reboot', source: src,
    },
  ];
}
