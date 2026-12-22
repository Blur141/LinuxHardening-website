import type { Check, Sys } from '../types.ts';
import { arch, deb, sh, ubuntu } from '../shell.ts';

export function mac(s: Sys): Check[] {
  if (deb(s) || arch(s)) {
    const wiki = arch(s) ? { label: 'ArchWiki: AppArmor', url: 'https://wiki.archlinux.org/title/AppArmor' } : { label: 'AppArmor documentation', url: 'https://gitlab.com/apparmor/apparmor/-/wikis/Documentation' };
    const list: Check[] = [
      arch(s) ? {
        id: 'mac-on', title: 'Turn on AppArmor', priority: 'important',
        why: 'AppArmor limits what each program can touch, so a hacked service cannot roam the whole system. Arch supports it but leaves it off.',
        risk: 'This changes how the system starts. Have a live USB at hand. The commands are for GRUB. With systemd-boot, add the same option to the options line in /boot/loader/entries.',
        steps: [
          { code: 'sudo pacman -Syu --needed apparmor\nsudo systemctl enable apparmor' },
          { code: sh`sudo cp -n /etc/default/grub /etc/default/grub.orig
sudo sed -i 's/^GRUB_CMDLINE_LINUX_DEFAULT="/&lsm=landlock,lockdown,yama,integrity,apparmor,bpf /' /etc/default/grub
sudo grub-mkconfig -o /boot/grub/grub.cfg
sudo systemctl reboot` },
        ],
        verify: { code: 'aa-enabled\nsudo aa-status', expect: '"Yes", then a list of loaded profiles.' },
        undo: 'sudo cp /etc/default/grub.orig /etc/default/grub\nsudo grub-mkconfig -o /boot/grub/grub.cfg', source: wiki,
      } : {
        id: 'mac-on', title: 'Confirm AppArmor is running', priority: 'first',
        why: `AppArmor limits what each program can touch, so a hacked service cannot roam the whole system. ${s.distroName} turns it on by default. Check that nobody turned it off.`,
        steps: [{ code: 'sudo apt install -y apparmor apparmor-utils\nsudo systemctl enable --now apparmor' }],
        verify: { code: 'aa-enabled\nsudo aa-status', expect: '"Yes", then a number of profiles in enforce mode.' }, source: wiki,
      },
      {
        id: 'mac-enforce', title: 'Move one profile at a time to enforce', priority: 'important',
        why: 'A profile in complain mode only writes to the log. It protects you once it is in enforce mode.',
        risk: 'Do not run aa-enforce on every profile at once. Untested profiles can stop services. Watch one in complain mode for a few days first.',
        steps: [
          { text: 'See which profiles only complain, and what they would have blocked.', code: "sudo aa-status\nsudo journalctl -k -g 'apparmor=\"ALLOWED\"' --since '7 days ago'" },
          { text: 'When a profile is quiet, enforce it. Use a file name from /etc/apparmor.d.', code: 'sudo aa-enforce /etc/apparmor.d/PROFILE_NAME' },
        ],
        verify: { code: 'sudo aa-status', expect: 'The profile is listed under enforce mode.' },
        undo: 'sudo aa-complain /etc/apparmor.d/PROFILE_NAME', source: wiki,
      },
      {
        id: 'mac-denied', title: 'Look at what AppArmor blocked', priority: 'extra',
        why: 'A blocked action is either a profile that needs adjusting or a program doing something it should not.',
        steps: [{ code: `sudo journalctl -k -g 'apparmor="DENIED"' --since today` }, { text: 'If auditd is installed, blocked actions go to the audit log instead.', code: 'sudo ausearch -m AVC -ts today' }],
        verify: { code: `sudo journalctl -k -g 'apparmor="DENIED"' --since today`, expect: 'Nothing, or only entries you can explain.' }, source: wiki,
      },
    ];
    if (ubuntu(s) && s.major >= 24) list.push({
      id: 'mac-userns', title: 'Keep user namespaces restricted', priority: 'important',
      why: 'Many kernel attacks start by creating a user namespace. Ubuntu limits this through AppArmor. Some install guides tell you to turn it off to fix an app. Do not leave it off.',
      steps: [{ code: 'sysctl kernel.apparmor_restrict_unprivileged_userns' }, { text: 'If it shows 0, look for the file that changed it.', code: 'grep -rn apparmor_restrict_unprivileged_userns /etc/sysctl.conf /etc/sysctl.d/' }],
      verify: { code: 'sysctl kernel.apparmor_restrict_unprivileged_userns', expect: 'The value is 1.' },
    });
    return list;
  }
  const rh = { label: 'Red Hat: Using SELinux', url: 'https://docs.redhat.com/en/documentation/red_hat_enterprise_linux/9/html/using_selinux/index' };
  return [
    {
      id: 'mac-on', title: 'Keep SELinux enforcing', priority: 'first',
      why: 'SELinux limits what each service can touch, so a hacked web server cannot read your SSH keys. It is on by default. Turning it off is a common but poor fix for permission problems.',
      risk: 'If it was fully disabled, files have no labels and the server may not start if you go straight to enforcing. Follow the disabled steps below.',
      steps: [
        { text: 'See the current mode.', code: 'getenforce' },
        { text: 'If it says Permissive, switch it on now and for the next start.', code: "sudo setenforce 1\nsudo sed -i 's/^SELINUX=.*/SELINUX=enforcing/' /etc/selinux/config" },
        { text: 'If it says Disabled, start in permissive mode and relabel every file. The restart can take a while.', code: "sudo sed -i 's/^SELINUX=.*/SELINUX=permissive/' /etc/selinux/config\nsudo grubby --update-kernel ALL --remove-args selinux\nsudo fixfiles -F onboot\nsudo systemctl reboot" },
        { text: 'After that restart, check for problems, then use the Permissive step above.', code: 'sudo ausearch -m AVC,USER_AVC -ts recent' },
      ],
      verify: { code: 'getenforce', expect: 'Enforcing' }, source: rh,
    },
    {
      id: 'mac-denied', title: 'Fix a blocked action properly', priority: 'important',
      why: 'When SELinux stops something, its log says what and why. That usually leads to a one-line fix, with no need to turn it off.',
      risk: 'Read what audit2allow suggests before using it. It will happily allow the attack you are looking at.',
      steps: [
        { text: 'Read what was blocked, with a plain explanation.', code: 'sudo dnf install -y policycoreutils-python-utils\nsudo ausearch -m AVC -ts recent | audit2why' },
        { text: 'Often the answer is a switch. For example, to let a web server connect to a database or an API:', code: 'sudo setsebool -P httpd_can_network_connect on' },
      ],
      verify: { code: 'sudo ausearch -m AVC -ts recent', expect: 'No new entries when you repeat the action.' },
      undo: 'sudo setsebool -P httpd_can_network_connect off', source: rh,
    },
    {
      id: 'mac-labels', title: 'Fix file labels after moving files', priority: 'extra',
      why: 'A moved file keeps the label of the folder it came from, so a site moved from your home folder may be blocked. A copied file gets the right label from its new folder.',
      steps: [
        { code: 'sudo restorecon -Rv /var/www/html' },
        { text: 'For a custom folder, record the label first so it survives a relabel.', code: `sudo semanage fcontext -a -t httpd_sys_content_t '/srv/site(/.*)?'\nsudo restorecon -Rv /srv/site` },
      ],
      verify: { code: 'ls -Zd /var/www/html', expect: 'The label contains httpd_sys_content_t.' },
      undo: `sudo semanage fcontext -d '/srv/site(/.*)?'`, source: rh,
    },
  ];
}
